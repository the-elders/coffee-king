"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage, type ErrorCode } from "@/shared/domain/errors";
import { StatePanel } from "@/shared/ui";
import tokens from "@/shared/ui/customerTokens.module.css";
import { formatDisplayNo } from "../domain/board";
import {
  CANCEL_REASON_LABELS,
  HISTORY_STATUS_LABELS,
  countHistorySummary,
  formatKrw,
  sortHistoryOrders,
  type HistoryOrder,
  type HistoryStatus,
} from "../domain/history";
import { getAdminHistory, isAdminSessionError } from "./adminApi";
import styles from "./AdminHistoryScreen.module.css";

export type HistoryFilter = "ALL" | HistoryStatus;

export interface AdminHistoryViewProps {
  orders: readonly HistoryOrder[] | null;
  loading: boolean;
  error: ErrorCode | null;
  filter: HistoryFilter;
  onFilterChange: (filter: HistoryFilter) => void;
  onRefresh: () => void;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Seoul",
  });
}

export function AdminHistoryView({
  orders,
  loading,
  error,
  filter,
  onFilterChange,
  onRefresh,
}: AdminHistoryViewProps) {
  const sorted = orders ? sortHistoryOrders(orders) : [];
  const summary = countHistorySummary(sorted);
  const visible =
    filter === "ALL" ? sorted : sorted.filter((order) => order.orderStatus === filter);

  return (
    <main className={`${tokens.tokens} ${styles.page}`}>
      <header className={styles.header}>
        <h1>당일 완료·취소</h1>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.refreshButton}
            disabled={loading}
            onClick={onRefresh}
          >
            {loading ? "불러오는 중…" : "새로고침"}
          </button>
          <Link href="/admin">주문판으로</Link>
        </div>
      </header>

      {error ? (
        <StatePanel
          variant="error"
          title="당일 목록을 불러오지 못했어요"
          description={getErrorMessage(error)}
          action={
            <button type="button" onClick={onRefresh} disabled={loading}>
              다시 시도
            </button>
          }
        />
      ) : orders === null ? (
        <StatePanel variant="loading" title="당일 목록을 불러오는 중" />
      ) : sorted.length === 0 ? (
        <StatePanel
          variant="empty"
          title="오늘 완료·취소 없음"
          action={<Link href="/admin">주문판으로</Link>}
        />
      ) : (
        <>
          <div className={styles.toolbar}>
            <p className={styles.summary} role="status">
              수령 완료 {summary.completed}건 · 취소 {summary.cancelled}건
            </p>
            <div className={styles.filters} role="group" aria-label="상태 필터">
              {(
                [
                  ["ALL", `전체 (${summary.total})`],
                  ["COMPLETED", `수령 완료 (${summary.completed})`],
                  ["CANCELLED", `취소 (${summary.cancelled})`],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={styles.filterButton}
                  aria-pressed={filter === value}
                  onClick={() => onFilterChange(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {visible.length === 0 ? (
            <StatePanel
              variant="empty"
              title={
                filter === "COMPLETED" ? "오늘 수령 완료 주문이 없어요" : "오늘 취소 주문이 없어요"
              }
            />
          ) : (
            <ul className={styles.list}>
              {visible.map((order) => (
                <li key={order.orderId} className={styles.card} data-status={order.orderStatus}>
                  <div className={styles.cardHead}>
                    <div className={styles.cardTitle}>
                      <strong className={styles.number}>{formatDisplayNo(order.displayNo)}</strong>
                      <span className={styles.badge} data-status={order.orderStatus}>
                        {HISTORY_STATUS_LABELS[order.orderStatus]}
                      </span>
                    </div>
                    <div className={styles.meta}>
                      <span>{formatTime(order.createdAt)}</span>
                      <strong>{formatKrw(order.totalAmount)}</strong>
                    </div>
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
                  {order.orderStatus === "CANCELLED" && order.cancelReason ? (
                    <p className={styles.reason}>
                      취소 사유: {CANCEL_REASON_LABELS[order.cancelReason]}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}

export function AdminHistoryScreen() {
  const router = useRouter();
  const [orders, setOrders] = useState<HistoryOrder[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [filter, setFilter] = useState<HistoryFilter>("ALL");
  const busy = useRef(false);
  const active = useRef(true);

  const load = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    void getAdminHistory().then((result) => {
      busy.current = false;
      if (!active.current) return;
      if (result.ok) {
        setOrders(result.data.orders);
        setError(null);
      } else if (isAdminSessionError(result.error.code)) {
        setOrders(null);
        setError(null);
        router.replace("/admin/login?reason=session");
        return;
      } else {
        setOrders(null);
        setError(result.error.code);
      }
      setLoading(false);
    });
  }, [router]);

  useEffect(() => {
    active.current = true;
    void load();
    return () => {
      active.current = false;
    };
  }, [load]);

  return (
    <AdminHistoryView
      orders={orders}
      loading={loading}
      error={error}
      filter={filter}
      onFilterChange={setFilter}
      onRefresh={load}
    />
  );
}
