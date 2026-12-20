import type { ConfirmPaymentRequest } from "../domain/confirm";
import type { PaymentApproval } from "../domain/decide";

export type ConfirmOptions = { idempotencyKey?: string };

export type PaymentProvider = {
  confirm(input: ConfirmPaymentRequest, options?: ConfirmOptions): Promise<PaymentApproval>;
};

export function createFakeProvider(): PaymentProvider {
  return {
    confirm(input) {
      return Promise.resolve({ kind: "approved", approvedAmount: input.amount });
    },
  };
}

const TOSS_DECLINE_CODES = new Set<string>([
  "REJECT_CARD_COMPANY",
  "INVALID_STOPPED_CARD",
  "EXCEED_MAX_DAILY_PAYMENT_COUNT",
  "EXCEED_MAX_ONE_DAY_AMOUNT",
  "EXCEED_MAX_AMOUNT",
  "INVALID_CARD_EXPIRATION",
  "INVALID_CARD_NUMBER",
  "NOT_SUPPORTED_INSTALLMENT_PLAN_CARD_OR_MERCHANT",
  "EXCEED_MAX_PAYMENT_AMOUNT",
  "CARD_PROCESSING_ERROR",
  "EXCEED_MAX_INSTALLMENT_PLAN",
  "NOT_ALLOWED_POINT_USE",
  "INVALID_CARD_INSTALLMENT_PLAN",
  "NOT_AVAILABLE_PAYMENT",
]);

export function classifyTossConfirm(result: {
  ok: boolean;
  httpStatus: number;
  body: unknown;
}): PaymentApproval {
  const { ok, body } = result;

  if (ok) {
    if (
      typeof body === "object" &&
      body !== null &&
      "status" in body &&
      (body as { status: unknown }).status === "DONE" &&
      "totalAmount" in body &&
      typeof (body as { totalAmount: unknown }).totalAmount === "number" &&
      Number.isFinite((body as { totalAmount: number }).totalAmount)
    ) {
      return { kind: "approved", approvedAmount: (body as { totalAmount: number }).totalAmount };
    }
    return { kind: "unknown" };
  }

  if (
    typeof body === "object" &&
    body !== null &&
    "code" in body &&
    typeof (body as { code: unknown }).code === "string" &&
    TOSS_DECLINE_CODES.has((body as { code: string }).code)
  ) {
    return { kind: "rejected" };
  }

  return { kind: "unknown" };
}

export function createTossProvider(opts: {
  secretKey: string;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
}): PaymentProvider {
  const baseUrl = opts.baseUrl ?? "https://api.tosspayments.com";
  const fetchImpl = opts.fetchImpl ?? fetch;
  const secretKey = opts.secretKey;

  return {
    async confirm(
      input: ConfirmPaymentRequest,
      options?: ConfirmOptions,
    ): Promise<PaymentApproval> {
      try {
        const authHeader = `Basic ${Buffer.from(`${secretKey}:`).toString("base64")}`;
        const headers: Record<string, string> = {
          Authorization: authHeader,
          "Content-Type": "application/json",
        };
        if (options?.idempotencyKey) {
          headers["Idempotency-Key"] = options.idempotencyKey;
        }
        const response = await fetchImpl(`${baseUrl}/v1/payments/confirm`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            paymentKey: input.paymentKey,
            orderId: input.orderId,
            amount: input.amount,
          }),
        });

        let body: unknown;
        try {
          body = await response.json();
        } catch {
          return { kind: "unknown" };
        }

        return classifyTossConfirm({ ok: response.ok, httpStatus: response.status, body });
      } catch {
        return { kind: "unknown" };
      }
    },
  };
}
