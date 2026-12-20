import { z } from "zod";

export const HISTORY_STATUSES = ["COMPLETED", "CANCELLED"] as const;
export type HistoryStatus = (typeof HISTORY_STATUSES)[number];

export const CANCEL_REASONS = ["OUT_OF_STOCK", "TOO_BUSY", "CLOSED", "OTHER"] as const;
export type CancelReason = (typeof CANCEL_REASONS)[number];

export const HISTORY_STATUS_LABELS: Readonly<Record<HistoryStatus, string>> = {
  COMPLETED: "수령 완료",
  CANCELLED: "취소·환불",
};

export const CANCEL_REASON_LABELS: Readonly<Record<CancelReason, string>> = {
  OUT_OF_STOCK: "재료 소진",
  TOO_BUSY: "주문량 초과",
  CLOSED: "영업 종료",
  OTHER: "기타",
};

export const adminHistoryOrderSchema = z.object({
  orderId: z.string().min(1).max(64),
  displayNo: z.number().int().positive(),
  orderStatus: z.enum(HISTORY_STATUSES),
  totalAmount: z.number().int().positive(),
  cancelReason: z.enum(CANCEL_REASONS).nullable().optional(),
  createdAt: z.string().datetime({ offset: true }),
  items: z.array(
    z.object({
      menuName: z.string().min(1),
      quantity: z.number().int().positive(),
      options: z.array(z.string()),
    }),
  ),
});

export const adminHistoryResponseSchema = z.object({
  orders: z.array(adminHistoryOrderSchema),
});

export type HistoryOrder = z.infer<typeof adminHistoryOrderSchema>;
export type AdminHistoryResponse = z.infer<typeof adminHistoryResponseSchema>;

/** 최근 주문이 위에 오도록 정렬한다. */
export function sortHistoryOrders(orders: readonly HistoryOrder[]): HistoryOrder[] {
  return [...orders].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.displayNo - a.displayNo,
  );
}

export function countHistorySummary(orders: readonly HistoryOrder[]) {
  let completed = 0;
  let cancelled = 0;
  for (const order of orders) {
    if (order.orderStatus === "COMPLETED") completed += 1;
    else cancelled += 1;
  }
  return { total: orders.length, completed, cancelled };
}

export function formatKrw(amount: number): string {
  return `${amount.toLocaleString("ko-KR")}원`;
}
