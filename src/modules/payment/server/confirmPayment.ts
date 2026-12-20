import type { ErrorCode } from "@/shared/domain/errors";
import type { ConfirmPaymentRequest } from "../domain/confirm";
import type { PaymentProvider } from "./provider";

export type BeginOutcome =
  | { outcome: "proceed"; idempotencyKey?: string }
  | { outcome: "amount_mismatch" }
  | { outcome: "in_progress" }
  | { outcome: "already_paid"; orderNumber?: string }
  | { outcome: "rejected" }
  | { outcome: "not_found" };

export type FinalizeOutcome =
  | { outcome: "paid"; orderNumber?: string }
  | { outcome: "already_paid"; orderNumber?: string }
  | { outcome: "failed" }
  | { outcome: "conflict" }
  | { outcome: "not_found" };

export interface PaymentConfirmDb {
  begin(orderId: string, paymentKey: string, amount: number): Promise<BeginOutcome>;
  finalize(orderId: string, paymentKey: string, paid: boolean): Promise<FinalizeOutcome>;
}

export type ConfirmOutcome =
  { ok: true; paymentStatus: "PAID"; orderNumber?: string } | { ok: false; code: ErrorCode };

export async function confirmPayment(
  input: ConfirmPaymentRequest,
  deps: { db: PaymentConfirmDb; provider: PaymentProvider },
): Promise<ConfirmOutcome> {
  const begin = await deps.db.begin(input.orderId, input.paymentKey, input.amount);

  switch (begin.outcome) {
    case "amount_mismatch":
      return { ok: false, code: "AMOUNT_MISMATCH" };
    case "in_progress":
      return { ok: false, code: "PAYMENT_IN_PROGRESS" };
    case "already_paid":
      return { ok: true, paymentStatus: "PAID", orderNumber: begin.orderNumber };
    case "rejected":
      return { ok: false, code: "PAYMENT_REJECTED" };
    case "not_found":
      return { ok: false, code: "NOT_FOUND" };
    case "proceed":
      break;
    default: {
      const exhaustive: never = begin;
      throw new Error(`unreachable begin outcome: ${String(exhaustive)}`);
    }
  }

  const approval = await deps.provider.confirm(input, { idempotencyKey: begin.idempotencyKey });

  if (approval.kind === "approved" && approval.approvedAmount === input.amount) {
    const finalize = await deps.db.finalize(input.orderId, input.paymentKey, true);
    if (finalize.outcome === "paid" || finalize.outcome === "already_paid") {
      return { ok: true, paymentStatus: "PAID", orderNumber: finalize.orderNumber };
    }
    // conflict/not_found after a provider approval: money state is uncertain, never
    // silently treat it as a decline. Report UNKNOWN and leave the order for recovery.
    return { ok: false, code: "PAYMENT_UNKNOWN" };
  }

  if (approval.kind === "rejected") {
    await deps.db.finalize(input.orderId, input.paymentKey, false);
    return { ok: false, code: "PAYMENT_REJECTED" };
  }

  // approved-with-a-different-amount or unknown: a post-approval amount discrepancy is
  // treated as UNKNOWN (money state uncertain) rather than a false decline. UNKNOWN never
  // finalizes, so the order stays CONFIRMING for manual/async recovery.
  return { ok: false, code: "PAYMENT_UNKNOWN" };
}
