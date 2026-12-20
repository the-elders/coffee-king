"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { getErrorMessage, type ErrorCode } from "@/shared/domain/errors";
import { StatePanel, SyncBanner } from "@/shared/ui";
import tokens from "@/shared/ui/customerTokens.module.css";
import {
  BOARD_COLUMNS,
  WAIT_MINUTE_CHOICES,
  formatDisplayNo,
  formatElapsed,
  ordersIn,
  sortConfirmingOrders,
  type AdminCancelOrderRequest,
  type AdvanceOrderRequest,
  type AdvanceTarget,
  type BoardOrder,
  type ConfirmingOrder,
} from "../domain/board";
import {
  CANCEL_REASONS,
  CANCEL_REASON_LABELS,
  formatKrw,
  type CancelReason,
} from "../domain/history";
import type { BoardState } from "./boardStore";
import styles from "./AdminBoard.module.css";

export interface AdminBoardViewProps {
  state: BoardState;
  now: number;
  logoutError: ErrorCode | null;
  loggingOut: boolean;
  onRetry: () => void;
  onAdvance: (orderId: string, request: AdvanceOrderRequest) => void;
  onRecheck?: (orderId: string) => void;
  onCancel?: (orderId: string, request: AdminCancelOrderRequest) => void;
  onLogout: () => void;
  soundEnabled: boolean;
  soundError: boolean;
  enablingSound: boolean;
  wakeStatus: "active" | "unavailable" | "inactive";
  onEnableSound: () => void;
  onRetryWakeLock: () => void;
}

function formatClock(time: number) {
  return new Date(time).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
}

interface OrderCardProps {
  order: BoardOrder;
  now: number;
  next?: { to: AdvanceTarget; label: string };
  pending: boolean;
  onAdvance: AdminBoardViewProps["onAdvance"];
  onRecheck?: (orderId: string) => void;
  onRequestCancel?: (order: BoardOrder) => void;
}

function OrderCard({
  order,
  now,
  next,
  pending,
  onAdvance,
  onRecheck,
  onRequestCancel,
}: OrderCardProps) {
  const [minutes, setMinutes] = useState<number>(WAIT_MINUTE_CHOICES[0]);
  const number = formatDisplayNo(order.displayNo);

  function advance(to: AdvanceTarget) {
    onAdvance(
      order.orderId,
      to === "PREPARING" ? { status: to, estimatedMinutes: minutes } : { status: to },
    );
  }

  return (
    <li className={styles.card} data-status={order.orderStatus}>
      <div className={styles.cardHead}>
        <strong className={styles.number}>{number}</strong>
        <span className={styles.elapsed}>{formatElapsed(order.createdAt, now)}</span>
      </div>
      <ul className={styles.items}>
        {order.items.map((item, index) => (
          <li key={index}>
            <span>
              {item.menuName} × {item.quantity}
            </span>
            {item.options.length > 0 ? <small>{item.options.join(", ")}</small> : null}
          </li>
        ))}
      </ul>
      {order.orderStatus !== "WAITING" && order.estimatedReadyAt ? (
        <p className={styles.estimate}>
          예상 완료 {formatClock(Date.parse(order.estimatedReadyAt))}
        </p>
      ) : null}
      {next?.to === "PREPARING" ? (
        <label className={styles.wait}>
          예상 대기
          <select
            value={minutes}
            disabled={pending}
            onChange={(event) => setMinutes(Number(event.target.value))}
          >
            {WAIT_MINUTE_CHOICES.map((choice) => (
              <option key={choice} value={choice}>
                {choice}분
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {next ? (
        <div className={styles.cardActions}>
          <button
            type="button"
            className={styles.action}
            disabled={pending}
            aria-label={`${number} ${next.label}`}
            onClick={() => advance(next.to)}
          >
            {pending ? "처리 중…" : next.label}
          </button>
          {onRequestCancel ? (
            <button
              type="button"
              className={styles.cancelButton}
              disabled={pending}
              aria-label={`거절·취소 ${number}`}
              onClick={() => onRequestCancel(order)}
            >
              거절·취소
            </button>
          ) : null}
        </div>
      ) : order.orderStatus === "CANCELLING" && onRecheck ? (
        <button
          type="button"
          className={styles.recheck}
          disabled={pending}
          aria-label={`취소 처리 중 ${number} 재확인`}
          onClick={() => onRecheck(order.orderId)}
        >
          {pending ? "확인 중…" : "재확인"}
        </button>
      ) : null}
    </li>
  );
}

interface ConfirmingCardProps {
  order: ConfirmingOrder;
  now: number;
  pending: boolean;
  onRecheck?: (orderId: string) => void;
}

function ConfirmingCard({ order, now, pending, onRecheck }: ConfirmingCardProps) {
  return (
    <li className={styles.card} data-status="CONFIRMING">
      <div className={styles.cardHead}>
        <strong className={styles.confirmingLabel}>번호 미발급</strong>
        <span className={styles.elapsed}>{formatElapsed(order.createdAt, now)}</span>
      </div>
      <p className={styles.estimate}>결제 승인 확인 중 · {formatKrw(order.totalAmount)}</p>
      <ul className={styles.items}>
        {order.items.map((item, index) => (
          <li key={index}>
            <span>
              {item.menuName} × {item.quantity}
            </span>
            {item.options.length > 0 ? <small>{item.options.join(", ")}</small> : null}
          </li>
        ))}
      </ul>
      {onRecheck ? (
        <button
          type="button"
          className={styles.recheck}
          disabled={pending}
          aria-label={`결제 승인 확인 중 ${order.orderId} 재확인`}
          onClick={() => onRecheck(order.orderId)}
        >
          {pending ? "확인 중…" : "재확인"}
        </button>
      ) : null}
    </li>
  );
}

export function AdminBoardView({
  state,
  now,
  logoutError,
  loggingOut,
  onRetry,
  onAdvance,
  onRecheck,
  onCancel,
  onLogout,
  soundEnabled,
  soundError,
  enablingSound,
  wakeStatus,
  onEnableSound,
  onRetryWakeLock,
}: AdminBoardViewProps) {
  const cancelDialog = useRef<HTMLDialogElement>(null);
  const [cancelTarget, setCancelTarget] = useState<BoardOrder | null>(null);
  const [cancelReason, setCancelReason] = useState<CancelReason>(CANCEL_REASONS[0]);
  const { orders, confirmingOrders, loadError, actionError, pending, retrying, lastUpdatedAt } =
    state;
  const cancelling = orders ? ordersIn(orders, "CANCELLING") : [];
  const confirming = sortConfirmingOrders(confirmingOrders);
  const waitingCount = orders ? ordersIn(orders, "WAITING").length : null;
  const liveCancelTarget =
    cancelTarget &&
    orders?.find(
      (order) => order.orderId === cancelTarget.orderId && order.orderStatus !== "CANCELLING",
    )
      ? cancelTarget
      : null;

  function openCancelDialog(order: BoardOrder) {
    setCancelTarget(order);
    setCancelReason(CANCEL_REASONS[0]);
    if (cancelDialog.current && !cancelDialog.current.open) {
      cancelDialog.current.showModal();
    }
  }

  function closeCancelDialog() {
    if (cancelDialog.current?.open) {
      cancelDialog.current.close();
    }
    setCancelTarget(null);
  }

  function confirmCancel() {
    if (!liveCancelTarget || !onCancel) return;
    const targetId = liveCancelTarget.orderId;
    closeCancelDialog();
    onCancel(targetId, { reason: cancelReason });
  }

  return (
    <main className={`${tokens.tokens} ${styles.page}`}>
      <header className={styles.header}>
        <h1>주문판</h1>
        <nav className={styles.navigation} aria-label="관리자 메뉴">
          <Link href="/admin/history">당일 목록</Link>
          <Link href="/admin/sold-out">품절 관리</Link>
          <Link href="/admin/demo-reset">시연 초기화</Link>
        </nav>
        <button type="button" className={styles.logout} onClick={onLogout} disabled={loggingOut}>
          로그아웃
        </button>
      </header>
      <div className={styles.notificationControls}>
        <button
          type="button"
          className={styles.soundButton}
          onClick={onEnableSound}
          disabled={enablingSound}
        >
          {enablingSound ? "알림 켜는 중…" : soundEnabled ? "시험음 다시 듣기" : "알림 켜기"}
        </button>
        <span role="status">{soundEnabled ? "소리 알림 켜짐" : "소리 알림 꺼짐"}</span>
      </div>
      {soundError ? (
        <p className={styles.alert} role="alert">
          소리를 재생하지 못했어요. 볼륨을 확인하고 알림을 다시 켜 주세요.
        </p>
      ) : null}
      {wakeStatus === "unavailable" ? (
        <div className={styles.wakeAlert} role="status">
          <p className={styles.alert}>
            화면 꺼짐 방지를 사용할 수 없어요. 기기의 자동 잠금 설정을 확인해 주세요.
          </p>
          <button
            type="button"
            className={styles.soundButton}
            onClick={onRetryWakeLock}
            aria-label="화면 꺼짐 방지 다시 시도"
          >
            다시 시도
          </button>
        </div>
      ) : null}
      {waitingCount !== null ? (
        <p className={styles.waitingCount} aria-live="polite">
          접수 대기 <strong>{waitingCount}건</strong>
        </p>
      ) : null}
      {logoutError ? (
        <p className={styles.alert} role="alert">
          로그아웃하지 못했어요. {getErrorMessage(logoutError)}
        </p>
      ) : null}
      {actionError ? (
        <p className={styles.alert} role="alert">
          {getErrorMessage(actionError)}
        </p>
      ) : null}

      {orders === null ? (
        loadError ? (
          <StatePanel
            variant="error"
            title="주문을 불러오지 못했어요"
            description={getErrorMessage(loadError)}
            action={
              <button type="button" onClick={onRetry} disabled={retrying}>
                다시 시도
              </button>
            }
          />
        ) : (
          <StatePanel variant="loading" title="주문 불러오는 중" />
        )
      ) : (
        <>
          {loadError ? (
            <SyncBanner
              lastUpdatedLabel={lastUpdatedAt ? formatClock(lastUpdatedAt) : undefined}
              isRefreshing={retrying}
              onRetry={onRetry}
            />
          ) : null}
          {orders.length === 0 && confirming.length === 0 ? (
            <StatePanel variant="empty" title="새 주문이 없어요" />
          ) : (
            <>
              {confirming.length > 0 ? (
                <section className={styles.confirming} aria-label="승인 확인 중">
                  <h2>
                    승인 확인 중 <span>{confirming.length}</span>
                  </h2>
                  <ul className={styles.cards}>
                    {confirming.map((order) => (
                      <ConfirmingCard
                        key={order.orderId}
                        order={order}
                        now={now}
                        pending={pending.has(order.orderId)}
                        onRecheck={onRecheck}
                      />
                    ))}
                  </ul>
                </section>
              ) : null}
              {orders.length > 0 ? (
                <div className={styles.columns}>
                  {BOARD_COLUMNS.map((column) => {
                    const columnOrders = ordersIn(orders, column.status);
                    return (
                      <section key={column.status} aria-label={column.title}>
                        <h2>
                          {column.title} <span>{columnOrders.length}</span>
                        </h2>
                        <ul className={styles.cards}>
                          {columnOrders.map((order) => (
                            <OrderCard
                              key={order.orderId}
                              order={order}
                              now={now}
                              next={column.next}
                              pending={pending.has(order.orderId)}
                              onAdvance={onAdvance}
                              onRequestCancel={onCancel ? openCancelDialog : undefined}
                            />
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              ) : null}
            </>
          )}
          {cancelling.length > 0 ? (
            <section className={styles.cancelling} aria-label="취소 처리 중">
              <h2>
                취소 처리 중 <span>{cancelling.length}</span>
              </h2>
              <ul className={styles.cards}>
                {cancelling.map((order) => (
                  <OrderCard
                    key={order.orderId}
                    order={order}
                    now={now}
                    pending={pending.has(order.orderId)}
                    onAdvance={onAdvance}
                    onRecheck={onRecheck}
                  />
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
      <dialog
        ref={cancelDialog}
        className={styles.dialog}
        aria-labelledby="cancel-dialog-title"
        aria-describedby="cancel-dialog-description"
        onClose={() => setCancelTarget(null)}
      >
        <h2 id="cancel-dialog-title">
          {cancelTarget
            ? `${formatDisplayNo(cancelTarget.displayNo)}번 주문을 거절·취소할까요?`
            : "주문을 거절·취소할까요?"}
        </h2>
        <p id="cancel-dialog-description">결제 금액 전액 환불로 취소되며 되돌릴 수 없습니다.</p>
        {cancelTarget && !liveCancelTarget ? (
          <p role="alert" className={styles.alert}>
            이미 상태가 변경돼 취소할 수 없는 주문이에요.
          </p>
        ) : null}
        <fieldset className={styles.reasonGroup}>
          <legend>거절·취소 사유</legend>
          {CANCEL_REASONS.map((reason) => (
            <label key={reason} className={styles.reasonOption}>
              <input
                type="radio"
                name="admin-cancel-reason"
                value={reason}
                checked={cancelReason === reason}
                onChange={() => setCancelReason(reason)}
              />
              <span>{CANCEL_REASON_LABELS[reason]}</span>
            </label>
          ))}
        </fieldset>
        <div className={styles.dialogActions}>
          <button type="button" className={styles.logout} onClick={closeCancelDialog}>
            닫기
          </button>
          <button
            type="button"
            className={styles.confirmCancel}
            disabled={!liveCancelTarget || pending.has(liveCancelTarget.orderId)}
            onClick={confirmCancel}
          >
            거절·취소 확정
          </button>
        </div>
      </dialog>
    </main>
  );
}
