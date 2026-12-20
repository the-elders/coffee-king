import { describe, expect, it, vi } from "vitest";
import type { ConfirmPaymentRequest } from "../domain/confirm";
import type { PaymentProvider } from "./provider";
import { confirmPayment, type FinalizeOutcome, type PaymentConfirmDb } from "./confirmPayment";

const REQUEST: ConfirmPaymentRequest = { orderId: "order-1", paymentKey: "pk_1", amount: 5000 };

function fakeDb(overrides: Partial<PaymentConfirmDb> = {}): PaymentConfirmDb & {
  finalize: ReturnType<typeof vi.fn>;
} {
  const finalize = vi.fn<PaymentConfirmDb["finalize"]>(async () => ({ outcome: "failed" }));
  return {
    begin: vi.fn(async () => ({ outcome: "proceed" })),
    finalize,
    ...overrides,
  } as PaymentConfirmDb & { finalize: ReturnType<typeof vi.fn> };
}

function fakeProvider(confirm: PaymentProvider["confirm"]): PaymentProvider {
  return { confirm };
}

describe("confirmPayment begin outcomes", () => {
  it("amount_mismatch -> AMOUNT_MISMATCH without calling the provider", async () => {
    const begin = vi.fn(async () => ({ outcome: "amount_mismatch" }) as const);
    const confirm = vi.fn();
    const result = await confirmPayment(REQUEST, {
      db: fakeDb({ begin }),
      provider: fakeProvider(confirm),
    });
    expect(result).toEqual({ ok: false, code: "AMOUNT_MISMATCH" });
    expect(confirm).not.toHaveBeenCalled();
  });

  it("in_progress -> PAYMENT_IN_PROGRESS", async () => {
    const begin = vi.fn(async () => ({ outcome: "in_progress" }) as const);
    const result = await confirmPayment(REQUEST, {
      db: fakeDb({ begin }),
      provider: fakeProvider(vi.fn()),
    });
    expect(result).toEqual({ ok: false, code: "PAYMENT_IN_PROGRESS" });
  });

  it("already_paid -> ok PAID with orderNumber passthrough", async () => {
    const begin = vi.fn(async () => ({ outcome: "already_paid", orderNumber: "042" }) as const);
    const result = await confirmPayment(REQUEST, {
      db: fakeDb({ begin }),
      provider: fakeProvider(vi.fn()),
    });
    expect(result).toEqual({ ok: true, paymentStatus: "PAID", orderNumber: "042" });
  });

  it("rejected (begin) -> PAYMENT_REJECTED without calling the provider", async () => {
    const begin = vi.fn(async () => ({ outcome: "rejected" }) as const);
    const confirm = vi.fn();
    const result = await confirmPayment(REQUEST, {
      db: fakeDb({ begin }),
      provider: fakeProvider(confirm),
    });
    expect(result).toEqual({ ok: false, code: "PAYMENT_REJECTED" });
    expect(confirm).not.toHaveBeenCalled();
  });

  it("not_found (begin) -> NOT_FOUND", async () => {
    const begin = vi.fn(async () => ({ outcome: "not_found" }) as const);
    const result = await confirmPayment(REQUEST, {
      db: fakeDb({ begin }),
      provider: fakeProvider(vi.fn()),
    });
    expect(result).toEqual({ ok: false, code: "NOT_FOUND" });
  });
});

describe("confirmPayment after proceed", () => {
  it("approved + matching amount -> finalize(paid) then ok PAID with orderNumber", async () => {
    const finalize = vi.fn<PaymentConfirmDb["finalize"]>(async () => ({
      outcome: "paid",
      orderNumber: "043",
    }));
    const db = fakeDb({ finalize });
    const provider = fakeProvider(
      vi.fn(async () => ({ kind: "approved", approvedAmount: 5000 }) as const),
    );
    const result = await confirmPayment(REQUEST, { db, provider });
    expect(result).toEqual({ ok: true, paymentStatus: "PAID", orderNumber: "043" });
    expect(finalize).toHaveBeenCalledWith("order-1", "pk_1", true);
  });

  it("forwards begin's idempotencyKey to provider.confirm", async () => {
    const begin = vi.fn(
      async () => ({ outcome: "proceed", idempotencyKey: "idem-key-xyz" }) as const,
    );
    const confirm = vi.fn(async () => ({ kind: "approved", approvedAmount: 5000 }) as const);
    const finalize = vi.fn<PaymentConfirmDb["finalize"]>(async () => ({ outcome: "paid" }));
    await confirmPayment(REQUEST, {
      db: fakeDb({ begin, finalize }),
      provider: fakeProvider(confirm),
    });
    expect(confirm).toHaveBeenCalledWith(REQUEST, { idempotencyKey: "idem-key-xyz" });
  });

  it("approved + matching amount but finalize already_paid -> ok PAID", async () => {
    const finalize = vi.fn<PaymentConfirmDb["finalize"]>(async () => ({
      outcome: "already_paid",
      orderNumber: "044",
    }));
    const db = fakeDb({ finalize });
    const provider = fakeProvider(
      vi.fn(async () => ({ kind: "approved", approvedAmount: 5000 }) as const),
    );
    const result = await confirmPayment(REQUEST, { db, provider });
    expect(result).toEqual({ ok: true, paymentStatus: "PAID", orderNumber: "044" });
  });

  it("approved + matching amount but finalize conflict -> PAYMENT_UNKNOWN", async () => {
    const finalize = vi.fn<PaymentConfirmDb["finalize"]>(
      async () => ({ outcome: "conflict" }) as FinalizeOutcome,
    );
    const db = fakeDb({ finalize });
    const provider = fakeProvider(
      vi.fn(async () => ({ kind: "approved", approvedAmount: 5000 }) as const),
    );
    const result = await confirmPayment(REQUEST, { db, provider });
    expect(result).toEqual({ ok: false, code: "PAYMENT_UNKNOWN" });
  });

  it("approved + matching amount but finalize not_found -> PAYMENT_UNKNOWN", async () => {
    const finalize = vi.fn<PaymentConfirmDb["finalize"]>(
      async () => ({ outcome: "not_found" }) as FinalizeOutcome,
    );
    const db = fakeDb({ finalize });
    const provider = fakeProvider(
      vi.fn(async () => ({ kind: "approved", approvedAmount: 5000 }) as const),
    );
    const result = await confirmPayment(REQUEST, { db, provider });
    expect(result).toEqual({ ok: false, code: "PAYMENT_UNKNOWN" });
  });

  it("rejected (provider) -> finalize(false) was called and PAYMENT_REJECTED", async () => {
    const finalize = vi.fn<PaymentConfirmDb["finalize"]>(async () => ({ outcome: "failed" }));
    const db = fakeDb({ finalize });
    const provider = fakeProvider(vi.fn(async () => ({ kind: "rejected" }) as const));
    const result = await confirmPayment(REQUEST, { db, provider });
    expect(result).toEqual({ ok: false, code: "PAYMENT_REJECTED" });
    expect(finalize).toHaveBeenCalledWith("order-1", "pk_1", false);
  });

  it("unknown (provider) -> PAYMENT_UNKNOWN and finalize is NOT called", async () => {
    const finalize = vi.fn<PaymentConfirmDb["finalize"]>(async () => ({ outcome: "failed" }));
    const db = fakeDb({ finalize });
    const provider = fakeProvider(vi.fn(async () => ({ kind: "unknown" }) as const));
    const result = await confirmPayment(REQUEST, { db, provider });
    expect(result).toEqual({ ok: false, code: "PAYMENT_UNKNOWN" });
    expect(finalize).not.toHaveBeenCalled();
  });

  it("approved with a different amount -> PAYMENT_UNKNOWN and finalize is NOT called", async () => {
    const finalize = vi.fn<PaymentConfirmDb["finalize"]>(async () => ({ outcome: "failed" }));
    const db = fakeDb({ finalize });
    const provider = fakeProvider(
      vi.fn(async () => ({ kind: "approved", approvedAmount: 4999 }) as const),
    );
    const result = await confirmPayment(REQUEST, { db, provider });
    expect(result).toEqual({ ok: false, code: "PAYMENT_UNKNOWN" });
    expect(finalize).not.toHaveBeenCalled();
  });
});
