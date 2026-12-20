import { describe, expect, it } from "vitest";
import {
  canTransitionOrderStatus,
  canTransitionPaymentStatus,
  isValidOrderPaymentCombination,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
} from "./status";

describe("database status values", () => {
  it("도메인 문서에 적힌 결제·주문 상태만 제공한다", () => {
    expect(PAYMENT_STATUSES).toEqual(["PENDING", "CONFIRMING", "PAID", "FAILED", "REFUNDED"]);
    expect(ORDER_STATUSES).toEqual([
      "WAITING",
      "PREPARING",
      "READY",
      "COMPLETED",
      "CANCELLING",
      "CANCELLED",
    ]);
  });

  it("결제 상태의 허용 전이와 금지 전이를 지킨다", () => {
    expect(canTransitionPaymentStatus("PENDING", "CONFIRMING")).toBe(true);
    expect(canTransitionPaymentStatus("CONFIRMING", "PAID")).toBe(true);
    expect(canTransitionPaymentStatus("CONFIRMING", "FAILED")).toBe(true);
    expect(canTransitionPaymentStatus("PAID", "REFUNDED")).toBe(true);
    expect(canTransitionPaymentStatus("PENDING", "PAID")).toBe(false);
    expect(canTransitionPaymentStatus("FAILED", "PENDING")).toBe(false);
    expect(canTransitionPaymentStatus("REFUNDED", "PAID")).toBe(false);
  });

  it("주문 상태는 순서대로 진행하고 취소는 CANCELLING을 거친다", () => {
    expect(canTransitionOrderStatus("WAITING", "PREPARING")).toBe(true);
    expect(canTransitionOrderStatus("PREPARING", "READY")).toBe(true);
    expect(canTransitionOrderStatus("READY", "COMPLETED")).toBe(true);
    expect(canTransitionOrderStatus("WAITING", "CANCELLING")).toBe(true);
    expect(canTransitionOrderStatus("CANCELLING", "CANCELLED")).toBe(true);
    expect(canTransitionOrderStatus("WAITING", "READY")).toBe(false);
    expect(canTransitionOrderStatus("COMPLETED", "CANCELLED")).toBe(false);
  });

  it("결제·주문 상태의 문서화된 조합만 유효하다", () => {
    expect(isValidOrderPaymentCombination("PENDING", null)).toBe(true);
    expect(isValidOrderPaymentCombination("CONFIRMING", null)).toBe(true);
    expect(isValidOrderPaymentCombination("FAILED", null)).toBe(true);
    expect(isValidOrderPaymentCombination("PAID", "WAITING")).toBe(true);
    expect(isValidOrderPaymentCombination("PAID", "CANCELLING")).toBe(true);
    expect(isValidOrderPaymentCombination("REFUNDED", "CANCELLED")).toBe(true);
    expect(isValidOrderPaymentCombination("PENDING", "WAITING")).toBe(false);
    expect(isValidOrderPaymentCombination("PAID", null)).toBe(false);
    expect(isValidOrderPaymentCombination("REFUNDED", "WAITING")).toBe(false);
  });
});
