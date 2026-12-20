"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getErrorMessage, type ErrorCode } from "@/shared/domain/errors";
import { PageHeader, StatePanel, SyncBanner } from "@/shared/ui";
import tokens from "@/shared/ui/customerTokens.module.css";
import { priceLabel } from "./cartView";
import {
  canCancelOrder,
  cancelOrder,
  getMyOrders,
  getOrderStatus,
  isOrderAccessError,
  isReadyTransition,
} from "./orderTrackingApi";
import type { OrderStatusResponse, OrderSummary } from "./orderTrackingApi";
import styles from "./OrderTrackingScreens.module.css";

const orderStatusLabel: Record<OrderStatusResponse["orderStatus"], string> = {
  WAITING: "접수 대기",
  PREPARING: "준비 중",
  READY: "준비 완료",
  COMPLETED: "수령 완료",
  CANCELLING: "취소 처리 중",
  CANCELLED: "취소 완료",
};

const summaryStatusLabel: Record<OrderSummary["orderStatus"], string> = orderStatusLabel;

function formatUpdatedAt(value: Date | null) {
  return value
    ? new Intl.DateTimeFormat("ko-KR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(value)
    : undefined;
}

function formatEta(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat("ko-KR", { hour: "numeric", minute: "2-digit" }).format(date);
}

function StatusBadge({ status }: { status: OrderSummary["orderStatus"] }) {
  return (
    <span className={styles.status} data-status={status}>
      {summaryStatusLabel[status]}
    </span>
  );
}

export function MyOrdersScreen() {
  const router = useRouter();
  const [orders, setOrders] = useState<readonly OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ErrorCode | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await getMyOrders();
    if (result.ok) {
      setOrders(result.data.orders);
    } else {
      setOrders([]);
      setError(result.error.code);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => void loadOrders(), 0);
    return () => window.clearTimeout(initialLoad);
  }, [loadOrders]);

  const accessExpired = error !== null && isOrderAccessError(error);

  return (
    <main className={`${tokens.tokens} ${styles.page}`}>
      <PageHeader title="내 주문" onBack={() => router.push("/")} backLabel="메뉴로 돌아가기" />
      {loading ? <StatePanel variant="loading" title="주문을 불러오고 있어요" /> : null}
      {!loading && error ? (
        <StatePanel
          variant="error"
          title={accessExpired ? "주문 조회 권한이 만료되었어요" : "주문을 불러오지 못했어요"}
          description={
            accessExpired
              ? "메뉴에서 주문을 다시 확인하거나 매장에 문의해 주세요."
              : getErrorMessage(error)
          }
          action={
            accessExpired ? (
              <Link className={styles.actionLink} href="/">
                메뉴로
              </Link>
            ) : (
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => void loadOrders()}
              >
                다시 시도
              </button>
            )
          }
        />
      ) : null}
      {!loading && !error && orders.length === 0 ? (
        <StatePanel
          variant="empty"
          title="확인할 주문이 없어요"
          description="메뉴에서 주문한 뒤 이 화면에서 상태를 확인할 수 있어요."
          action={
            <Link className={styles.actionLink} href="/">
              메뉴 보기
            </Link>
          }
        />
      ) : null}
      {!loading && !error && orders.length > 0 ? (
        <ul className={styles.orderList} aria-label="내 주문 목록">
          {orders.map((order) => (
            <li key={order.orderId}>
              <Link
                className={styles.orderCard}
                href={`/orders/${encodeURIComponent(order.orderId)}`}
              >
                <span className={styles.orderCardHeader}>
                  <strong>주문번호 {order.orderNumber}</strong>
                  <StatusBadge status={order.orderStatus} />
                </span>
                {order.createdAt ? <time dateTime={order.createdAt}>{order.createdAt}</time> : null}
                <span className={styles.orderAmount}>{priceLabel(order.totalAmount)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </main>
  );
}

type CancelState = "idle" | "submitting" | "processing" | "completed" | "failed" | "unavailable";

export function OrderDetailScreen({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [order, setOrder] = useState<OrderStatusResponse | null>(null);
  const orderRef = useRef<OrderStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<ErrorCode | null>(null);
  const [accessError, setAccessError] = useState<ErrorCode | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundError, setSoundError] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelState, setCancelState] = useState<CancelState>("idle");
  const [cancelMessage, setCancelMessage] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<ErrorCode | null>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const soundEnabledRef = useRef(false);
  const readyAnnounced = useRef(false);
  const requestInFlight = useRef(false);
  const cancelInFlight = useRef(false);
  const terminalError = useRef(false);
  const automaticPollingPaused = useRef(false);
  const lastResumeRefresh = useRef(0);
  const pollingTimer = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollingTimer.current !== null) {
      window.clearInterval(pollingTimer.current);
      pollingTimer.current = null;
    }
  }, []);

  const playReadyTone = useCallback(() => {
    const context = audioContext.current;
    if (!context || !soundEnabledRef.current) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(880, context.currentTime);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.45);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.46);
  }, []);

  const refresh = useCallback(
    async (source: "manual" | "poll" | "resume" = "manual") => {
      if (terminalError.current || requestInFlight.current) return;
      if (
        source === "poll" &&
        (automaticPollingPaused.current || document.visibilityState !== "visible")
      )
        return;
      if (source === "resume") {
        const now = Date.now();
        if (now - lastResumeRefresh.current < 500) return;
        lastResumeRefresh.current = now;
      }
      if (source === "manual") automaticPollingPaused.current = false;

      requestInFlight.current = true;
      if (!orderRef.current) setLoading(true);
      const result = await getOrderStatus(orderId);
      requestInFlight.current = false;
      setLoading(false);

      if (result.ok) {
        const nextOrder = result.data;
        const previousStatus = orderRef.current?.orderStatus ?? null;
        if (isReadyTransition(previousStatus, nextOrder.orderStatus, readyAnnounced.current)) {
          readyAnnounced.current = true;
          playReadyTone();
        }
        orderRef.current = nextOrder;
        setOrder(nextOrder);
        setLastUpdated(new Date());
        setSyncError(null);
        setAccessError(null);
        if (nextOrder.orderStatus === "CANCELLING") {
          setCancelState("processing");
          setCancelMessage("취소 처리 중이에요. 환불이 확인될 때까지 잠시 기다려 주세요.");
        } else if (
          nextOrder.orderStatus === "CANCELLED" &&
          nextOrder.paymentStatus === "REFUNDED"
        ) {
          setCancelState("completed");
          setCancelMessage("주문 취소와 환불이 확인되었어요.");
        }
        return;
      }

      setSyncError(result.error.code);
      if (isOrderAccessError(result.error.code)) {
        terminalError.current = true;
        stopPolling();
        orderRef.current = null;
        setOrder(null);
        setAccessError(result.error.code);
      } else if (result.error.code === "NOT_IMPLEMENTED") {
        automaticPollingPaused.current = true;
      }
    },
    [orderId, playReadyTone, stopPolling],
  );

  useEffect(() => {
    const initialRefresh = window.setTimeout(() => void refresh("manual"), 0);
    const timer = window.setInterval(() => void refresh("poll"), 5000);
    pollingTimer.current = timer;
    const onResume = () => {
      if (document.visibilityState === "visible") void refresh("resume");
    };
    document.addEventListener("visibilitychange", onResume);
    window.addEventListener("focus", onResume);
    return () => {
      window.clearInterval(timer);
      if (pollingTimer.current === timer) pollingTimer.current = null;
      window.clearTimeout(initialRefresh);
      document.removeEventListener("visibilitychange", onResume);
      window.removeEventListener("focus", onResume);
    };
  }, [refresh]);

  useEffect(
    () => () => {
      const context = audioContext.current;
      if (context && context.state !== "closed") void context.close();
    },
    [],
  );

  const enableSound = async () => {
    try {
      const context = audioContext.current ?? new AudioContext();
      await context.resume();
      audioContext.current = context;
      soundEnabledRef.current = true;
      setSoundEnabled(true);
      setSoundError(false);
    } catch {
      setSoundError(true);
    }
  };

  const submitCancellation = async () => {
    const currentOrder = orderRef.current;
    if (!currentOrder || !canCancelOrder(currentOrder) || cancelInFlight.current) return;
    cancelInFlight.current = true;
    setCancelState("submitting");
    setCancelError(null);
    setCancelMessage(null);
    const result = await cancelOrder(orderId);
    cancelInFlight.current = false;
    setShowCancelDialog(false);

    if (result.ok) {
      const updatedOrder = {
        ...currentOrder,
        orderStatus: result.data.orderStatus,
        paymentStatus: result.data.paymentStatus,
      };
      orderRef.current = updatedOrder;
      setOrder(updatedOrder);
      if (result.data.orderStatus === "CANCELLED" && result.data.paymentStatus === "REFUNDED") {
        setCancelState("completed");
        setCancelMessage("주문 취소와 환불이 확인되었어요.");
      } else {
        setCancelState("processing");
        setCancelMessage(
          "취소 처리 중이에요. 환불이 확인될 때까지 다시 결제하지 말고 기다려 주세요.",
        );
      }
      void refresh("manual");
      return;
    }

    setCancelError(result.error.code);
    if (isOrderAccessError(result.error.code)) {
      terminalError.current = true;
      stopPolling();
      orderRef.current = null;
      setOrder(null);
      setAccessError(result.error.code);
    } else if (result.error.code === "INVALID_TRANSITION") {
      setCancelState("failed");
      setCancelMessage("이미 접수되어 취소할 수 없어요. 최신 주문 상태를 확인하고 있어요.");
      void refresh("manual");
    } else if (result.error.code === "NOT_IMPLEMENTED") {
      setCancelState("unavailable");
      setCancelMessage("주문 취소 기능이 아직 연결되지 않았어요.");
    } else {
      setCancelState("failed");
      setCancelMessage("취소 요청을 확인하지 못했어요. 주문 상태는 그대로 보관되어 있어요.");
    }
  };

  const accessExpired = accessError !== null;
  const eta = formatEta(order?.estimatedReadyAt);
  const cancellationStillAvailable =
    order !== null &&
    canCancelOrder(order) &&
    cancelState !== "processing" &&
    cancelState !== "completed";

  return (
    <main className={`${tokens.tokens} ${styles.page}`}>
      <PageHeader
        title="주문 상태"
        onBack={() => router.push("/orders")}
        backLabel="내 주문으로 돌아가기"
      />
      {loading && !order && !accessExpired ? (
        <StatePanel variant="loading" title="주문 상태를 불러오고 있어요" />
      ) : null}
      {accessExpired ? (
        <StatePanel
          variant="error"
          title="주문 정보를 확인할 수 없어요"
          description="조회 권한이 만료되었거나 주문 정보를 찾을 수 없습니다. 메뉴에서 다시 시작하거나 매장에 문의해 주세요."
          action={
            <Link className={styles.actionLink} href="/">
              메뉴로
            </Link>
          }
        />
      ) : null}
      {!loading && !order && !accessExpired ? (
        <StatePanel
          variant="error"
          title="주문 상태를 불러오지 못했어요"
          description={syncError ? getErrorMessage(syncError) : undefined}
          action={
            <button
              type="button"
              className={styles.actionButton}
              onClick={() => void refresh("manual")}
            >
              다시 시도
            </button>
          }
        />
      ) : null}
      {order ? (
        <>
          {syncError ? (
            <SyncBanner
              message={
                syncError === "NOT_IMPLEMENTED"
                  ? "주문 상태 API가 아직 연결되지 않았어요."
                  : "주문 상태 갱신이 지연되고 있어요."
              }
              lastUpdatedLabel={formatUpdatedAt(lastUpdated)}
              onRetry={() => void refresh("manual")}
            />
          ) : null}
          <section
            className={`${styles.card} ${order.orderStatus === "READY" ? styles.readyCard : ""}`}
          >
            <p className={styles.eyebrow}>주문번호</p>
            <h2 className={styles.orderNumber}>{order.orderNumber}</h2>
            <p className={styles.status} data-status={order.orderStatus} role="status">
              {orderStatusLabel[order.orderStatus]}
            </p>
            {order.orderStatus === "READY" ? (
              <p className={styles.readyNotice} role="status">
                주문하신 메뉴가 준비되었어요. 매장에서 주문번호를 보여 주세요.
              </p>
            ) : null}
            {eta && order.orderStatus !== "READY" && order.orderStatus !== "COMPLETED" ? (
              <p className={styles.eta}>예상 준비 시각 {eta}</p>
            ) : null}
            <button
              type="button"
              className={styles.actionButton}
              aria-pressed={soundEnabled}
              onClick={() => void enableSound()}
            >
              {soundEnabled ? "소리 알림 켜짐" : "알려 드릴게요"}
            </button>
            {soundError ? (
              <p className={styles.errorText}>이 브라우저에서 소리 알림을 켜지 못했어요.</p>
            ) : null}
          </section>

          <section className={styles.card} aria-labelledby="order-items-heading">
            <h2 id="order-items-heading">주문 내역</h2>
            <ul className={styles.lines}>
              {order.items.map((item, index) => (
                <li key={`${item.name}-${index}`} className={styles.line}>
                  <div className={styles.lineCopy}>
                    <strong>{item.name}</strong>
                    <span>
                      {item.quantity}개 × {priceLabel(item.unitPrice)}
                    </span>
                    {item.options.length ? <small>{item.options.join(" · ")}</small> : null}
                  </div>
                  <strong>{priceLabel(item.subtotal)}</strong>
                </li>
              ))}
            </ul>
            <div className={styles.total}>
              <span>결제 금액</span>
              <strong>{priceLabel(order.totalAmount)}</strong>
            </div>
          </section>

          {cancelMessage ? (
            <p
              className={
                cancelState === "failed" || cancelState === "unavailable"
                  ? styles.errorText
                  : styles.cancelNotice
              }
              role={cancelState === "failed" || cancelState === "unavailable" ? "alert" : "status"}
            >
              {cancelMessage}
            </p>
          ) : null}
          {order.orderStatus === "CANCELLING" ? (
            <SyncBanner
              message="취소·환불 처리를 확인하고 있어요."
              lastUpdatedLabel={formatUpdatedAt(lastUpdated)}
            />
          ) : null}
          {cancelError === "INVALID_TRANSITION" ? (
            <p className={styles.errorText} role="status">
              주문 상태가 변경되었는지 다시 확인하고 있어요.
            </p>
          ) : null}
          {cancellationStillAvailable ? (
            <button
              type="button"
              className={styles.cancelButton}
              disabled={cancelState === "submitting"}
              onClick={() => setShowCancelDialog(true)}
            >
              {cancelState === "submitting" ? "취소 요청 중" : "주문 취소"}
            </button>
          ) : null}
          {cancelState === "processing" && order.orderStatus === "CANCELLING" ? (
            <p className={styles.muted}>환불 확인 전에는 취소 완료로 처리하지 않습니다.</p>
          ) : null}
          {cancelState === "failed" && cancellationStillAvailable ? (
            <button
              type="button"
              className={styles.actionButton}
              onClick={() => setShowCancelDialog(true)}
            >
              취소 다시 요청
            </button>
          ) : null}
        </>
      ) : null}

      {showCancelDialog && order && canCancelOrder(order) ? (
        <div className={styles.dialogBackdrop}>
          <section
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-title"
          >
            <h2 id="cancel-title">주문을 취소할까요?</h2>
            <p>취소가 확인되면 결제 금액을 전액 환불 요청합니다.</p>
            <div className={styles.dialogActions}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setShowCancelDialog(false)}
              >
                돌아가기
              </button>
              <button
                type="button"
                className={styles.cancelButton}
                disabled={cancelState === "submitting"}
                onClick={() => void submitCancellation()}
              >
                {cancelState === "submitting" ? "요청 중" : "취소 요청"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
