import { describe, expect, it } from "vitest";
import {
  adminHistoryResponseSchema,
  countHistorySummary,
  formatKrw,
  sortHistoryOrders,
  type HistoryOrder,
} from "./history";

const COMPLETED_ORDER: HistoryOrder = {
  orderId: "ord_done_1",
  displayNo: 3,
  orderStatus: "COMPLETED",
  totalAmount: 5000,
  cancelReason: null,
  createdAt: "2026-12-20T09:00:00.000Z",
  items: [{ menuName: "아메리카노 (HOT)", quantity: 2, options: ["샷 추가"] }],
};

const CANCELLED_ORDER: HistoryOrder = {
  orderId: "ord_cancel_2",
  displayNo: 5,
  orderStatus: "CANCELLED",
  totalAmount: 3500,
  cancelReason: "OUT_OF_STOCK",
  createdAt: "2026-12-20T09:15:00.000Z",
  items: [{ menuName: "말차라떼", quantity: 1, options: [] }],
};

describe("당일 완료·취소 목록 도메인 (P1-03)", () => {
  it("완료·취소 응답 스키마를 검증하고 진행 중 상태는 거절한다", () => {
    expect(
      adminHistoryResponseSchema.safeParse({ orders: [COMPLETED_ORDER, CANCELLED_ORDER] }).success,
    ).toBe(true);
    expect(
      adminHistoryResponseSchema.safeParse({
        orders: [{ ...COMPLETED_ORDER, orderStatus: "WAITING" }],
      }).success,
    ).toBe(false);
  });

  it("최근 주문이 먼저 오고 같은 시각이면 주문번호가 큰 주문이 먼저 온다", () => {
    const sameTimeHigher: HistoryOrder = {
      ...COMPLETED_ORDER,
      orderId: "ord_done_4",
      displayNo: 4,
    };
    const sorted = sortHistoryOrders([COMPLETED_ORDER, sameTimeHigher, CANCELLED_ORDER]);
    expect(sorted.map((order) => order.orderId)).toEqual([
      "ord_cancel_2",
      "ord_done_4",
      "ord_done_1",
    ]);
  });

  it("완료·취소 건수와 금액 표시를 계산한다", () => {
    expect(countHistorySummary([COMPLETED_ORDER, CANCELLED_ORDER])).toEqual({
      total: 2,
      completed: 1,
      cancelled: 1,
    });
    expect(formatKrw(5000)).toBe("5,000원");
  });
});
