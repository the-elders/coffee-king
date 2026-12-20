import { describe, expect, it } from "vitest";
import { confirmPaymentRequestSchema, confirmPaymentResponseSchema } from "./confirm";

describe("confirmPaymentRequestSchema", () => {
  it("accepts a minimal valid body", () => {
    const result = confirmPaymentRequestSchema.safeParse({
      orderId: "order-1",
      paymentKey: "key-1",
      amount: 4500,
    });
    expect(result.success).toBe(true);
  });

  const valid = { orderId: "order-1", paymentKey: "key-1", amount: 4500 };

  it("rejects empty orderId", () => {
    expect(confirmPaymentRequestSchema.safeParse({ ...valid, orderId: "" }).success).toBe(false);
  });

  it("rejects orderId over 64 chars", () => {
    expect(
      confirmPaymentRequestSchema.safeParse({ ...valid, orderId: "a".repeat(65) }).success,
    ).toBe(false);
  });

  it("rejects empty paymentKey", () => {
    expect(confirmPaymentRequestSchema.safeParse({ ...valid, paymentKey: "" }).success).toBe(false);
  });

  it("rejects non-integer amount", () => {
    expect(confirmPaymentRequestSchema.safeParse({ ...valid, amount: 4500.5 }).success).toBe(false);
  });

  it("rejects amount 0", () => {
    expect(confirmPaymentRequestSchema.safeParse({ ...valid, amount: 0 }).success).toBe(false);
  });

  it("rejects negative amount", () => {
    expect(confirmPaymentRequestSchema.safeParse({ ...valid, amount: -100 }).success).toBe(false);
  });

  it("rejects unsafe-integer amount", () => {
    expect(
      confirmPaymentRequestSchema.safeParse({
        ...valid,
        amount: Number.MAX_SAFE_INTEGER + 2,
      }).success,
    ).toBe(false);
  });

  it("rejects unknown keys", () => {
    expect(confirmPaymentRequestSchema.safeParse({ ...valid, paymentStatus: "PAID" }).success).toBe(
      false,
    );
    expect(confirmPaymentRequestSchema.safeParse({ ...valid, userId: "u1" }).success).toBe(false);
    expect(confirmPaymentRequestSchema.safeParse({ ...valid, orderNumber: "042" }).success).toBe(
      false,
    );
  });
});

describe("confirmPaymentResponseSchema", () => {
  it("accepts paymentStatus PAID without orderNumber", () => {
    expect(confirmPaymentResponseSchema.safeParse({ paymentStatus: "PAID" }).success).toBe(true);
  });

  it("accepts paymentStatus PAID with orderNumber", () => {
    expect(
      confirmPaymentResponseSchema.safeParse({ paymentStatus: "PAID", orderNumber: "042" }).success,
    ).toBe(true);
  });

  it("rejects unknown keys", () => {
    expect(
      confirmPaymentResponseSchema.safeParse({ paymentStatus: "PAID", extra: "x" }).success,
    ).toBe(false);
  });

  it("rejects a non-status paymentStatus", () => {
    expect(confirmPaymentResponseSchema.safeParse({ paymentStatus: "DONE" }).success).toBe(false);
  });
});
