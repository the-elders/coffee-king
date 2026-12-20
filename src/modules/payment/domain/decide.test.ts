import { describe, expect, it } from "vitest";
import { decidePreconditions, interpretApproval } from "./decide";

describe("decidePreconditions", () => {
  it("amount mismatch takes precedence over status", () => {
    expect(decidePreconditions("PENDING", 5000, 4500)).toEqual({
      outcome: "error",
      code: "AMOUNT_MISMATCH",
    });
  });

  it("PENDING proceeds when amount matches", () => {
    expect(decidePreconditions("PENDING", 5000, 5000)).toEqual({ outcome: "proceed" });
  });

  it("CONFIRMING is terminal in-progress", () => {
    expect(decidePreconditions("CONFIRMING", 5000, 5000)).toEqual({
      outcome: "error",
      code: "PAYMENT_IN_PROGRESS",
    });
  });

  it("PAID is idempotent already_paid", () => {
    expect(decidePreconditions("PAID", 5000, 5000)).toEqual({ outcome: "already_paid" });
  });

  it("FAILED is terminal rejected", () => {
    expect(decidePreconditions("FAILED", 5000, 5000)).toEqual({
      outcome: "error",
      code: "PAYMENT_REJECTED",
    });
  });

  it("REFUNDED is terminal rejected", () => {
    expect(decidePreconditions("REFUNDED", 5000, 5000)).toEqual({
      outcome: "error",
      code: "PAYMENT_REJECTED",
    });
  });
});

describe("interpretApproval", () => {
  it("paid when approved amount matches requested amount", () => {
    expect(interpretApproval({ kind: "approved", approvedAmount: 5000 }, 5000)).toEqual({
      outcome: "paid",
    });
  });

  it("AMOUNT_MISMATCH when approved amount differs from requested amount", () => {
    expect(interpretApproval({ kind: "approved", approvedAmount: 4000 }, 5000)).toEqual({
      outcome: "error",
      code: "AMOUNT_MISMATCH",
    });
  });

  it("PAYMENT_REJECTED when rejected", () => {
    expect(interpretApproval({ kind: "rejected" }, 5000)).toEqual({
      outcome: "error",
      code: "PAYMENT_REJECTED",
    });
  });

  it("PAYMENT_UNKNOWN when unknown", () => {
    expect(interpretApproval({ kind: "unknown" }, 5000)).toEqual({
      outcome: "error",
      code: "PAYMENT_UNKNOWN",
    });
  });
});
