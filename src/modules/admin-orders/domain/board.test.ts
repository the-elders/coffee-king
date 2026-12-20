import { describe, expect, it } from "vitest";
import {
  adminBoardResponseSchema,
  advanceOrderRequestSchema,
  formatDisplayNo,
  formatElapsed,
  ordersIn,
  type BoardOrder,
} from "./board";

const order = (displayNo: number, createdAt: string): BoardOrder => ({
  orderId: `order-${displayNo}`,
  displayNo,
  orderStatus: "WAITING",
  createdAt,
  estimatedReadyAt: null,
  items: [{ menuName: "아메리카노 (HOT)", quantity: 1, options: [] }],
});

describe("주문판 규칙 (P0-14)", () => {
  it("같은 상태의 주문을 오래된 순서로 고른다", () => {
    const orders = [
      order(2, "2026-12-20T10:05:00+09:00"),
      order(1, "2026-12-20T00:59:00Z"),
      { ...order(3, "2026-12-20T00:00:00Z"), orderStatus: "READY" as const },
    ];
    expect(ordersIn(orders, "WAITING").map((item) => item.displayNo)).toEqual([1, 2]);
  });

  it("주문번호는 세 자리, 경과 시간은 분·시간으로 쓴다", () => {
    const createdAt = "2026-12-20T00:00:00Z";
    const after = (minutes: number) => Date.parse(createdAt) + minutes * 60_000;
    expect(formatDisplayNo(7)).toBe("007");
    expect(formatElapsed(createdAt, after(-1))).toBe("방금");
    expect(formatElapsed(createdAt, after(9.9))).toBe("9분 경과");
    expect(formatElapsed(createdAt, after(75))).toBe("1시간 15분 경과");
  });

  it("접수에는 예상 대기 시간이 필요하고 취소 상태로는 바꿀 수 없다", () => {
    const parse = (value: unknown) => advanceOrderRequestSchema.safeParse(value).success;
    expect(parse({ status: "PREPARING", estimatedMinutes: 10 })).toBe(true);
    expect(parse({ status: "PREPARING" })).toBe(false);
    expect(parse({ status: "PREPARING", estimatedMinutes: 0 })).toBe(false);
    expect(parse({ status: "COMPLETED" })).toBe(true);
    expect(parse({ status: "CANCELLED" })).toBe(false);
  });

  it("주문판 응답은 수령 완료 주문을 받지 않는다", () => {
    const valid = order(1, "2026-12-20T00:00:00Z");
    expect(adminBoardResponseSchema.safeParse({ orders: [valid] }).success).toBe(true);
    expect(
      adminBoardResponseSchema.safeParse({ orders: [{ ...valid, orderStatus: "COMPLETED" }] })
        .success,
    ).toBe(false);
  });
});
