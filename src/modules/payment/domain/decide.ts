import type { ErrorCode } from "@/shared/domain/errors";
import type { PaymentStatus } from "@/shared/domain/status";

export type PaymentApproval =
  { kind: "approved"; approvedAmount: number } | { kind: "rejected" } | { kind: "unknown" };

export type PreconditionResult =
  { outcome: "proceed" } | { outcome: "already_paid" } | { outcome: "error"; code: ErrorCode };

export function decidePreconditions(
  currentStatus: PaymentStatus,
  storedAmount: number,
  requestedAmount: number,
): PreconditionResult {
  if (storedAmount !== requestedAmount) {
    return { outcome: "error", code: "AMOUNT_MISMATCH" };
  }
  switch (currentStatus) {
    case "PAID":
      return { outcome: "already_paid" };
    case "CONFIRMING":
      return { outcome: "error", code: "PAYMENT_IN_PROGRESS" };
    case "PENDING":
      return { outcome: "proceed" };
    case "FAILED":
      return { outcome: "error", code: "PAYMENT_REJECTED" };
    case "REFUNDED":
      return { outcome: "error", code: "PAYMENT_REJECTED" };
    default: {
      const exhaustive: never = currentStatus;
      throw new Error(`unreachable payment status: ${String(exhaustive)}`);
    }
  }
}

export type ApprovalResult = { outcome: "paid" } | { outcome: "error"; code: ErrorCode };

export function interpretApproval(
  approval: PaymentApproval,
  requestedAmount: number,
): ApprovalResult {
  switch (approval.kind) {
    case "approved":
      return approval.approvedAmount === requestedAmount
        ? { outcome: "paid" }
        : { outcome: "error", code: "AMOUNT_MISMATCH" };
    case "rejected":
      return { outcome: "error", code: "PAYMENT_REJECTED" };
    case "unknown":
      return { outcome: "error", code: "PAYMENT_UNKNOWN" };
    default: {
      const exhaustive: never = approval;
      throw new Error(`unreachable payment approval: ${String(exhaustive)}`);
    }
  }
}
