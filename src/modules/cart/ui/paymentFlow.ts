import { z } from "zod";
import { apiFetch } from "@/shared/domain/apiFetch";
import type { ErrorCode } from "@/shared/domain/errors";
import { mutationHeaders } from "@/shared/domain/mutation";

const createOrderResponseSchema = z.object({
  orderId: z.string(),
  amount: z.number(),
});

export type CreateOrderRequestItem = { menuId: string; quantity: number; optionIds: string[] };
export type CreateOrderResponse = z.infer<typeof createOrderResponseSchema>;

export function createOrder(items: CreateOrderRequestItem[]) {
  return apiFetch<CreateOrderResponse>("/api/orders", createOrderResponseSchema, {
    method: "POST",
    headers: mutationHeaders(),
    body: JSON.stringify({ items }),
    fallback: "INTERNAL_ERROR",
  });
}

export type PaymentCallback = {
  orderId: string;
  paymentKey: string;
  amount: number;
};

const paymentResponseSchema = z.object({
  paymentStatus: z.string(),
  orderId: z.string().optional(),
  orderNumber: z.string().optional(),
  displayNo: z.union([z.string(), z.number()]).optional(),
});

export type PaymentResponse = z.infer<typeof paymentResponseSchema>;

export function parsePaymentCallback(search: string): PaymentCallback | null {
  const params = new URLSearchParams(search);
  const orderId = params.get("orderId")?.trim();
  const paymentKey = params.get("paymentKey")?.trim();
  const amountText = params.get("amount");
  if (!orderId || orderId.length > 64 || !paymentKey || !amountText || !/^\d+$/.test(amountText)) {
    return null;
  }
  const amount = Number(amountText);
  if (!Number.isSafeInteger(amount) || amount <= 0) return null;
  return { orderId, paymentKey, amount };
}

export function confirmPayment(callback: PaymentCallback) {
  return apiFetch<PaymentResponse>("/api/payments/confirm", paymentResponseSchema, {
    method: "POST",
    headers: mutationHeaders(),
    body: JSON.stringify(callback),
    fallback: "PAYMENT_UNKNOWN",
  });
}

export function getPaymentOrderStatus(orderId: string) {
  return apiFetch<PaymentResponse>(
    `/api/orders/${encodeURIComponent(orderId)}`,
    paymentResponseSchema,
  );
}

export function isUncertainPaymentError(code: ErrorCode) {
  return code === "PAYMENT_UNKNOWN" || code === "PAYMENT_IN_PROGRESS";
}

export function isTerminalOrderLookupError(code: ErrorCode) {
  return code === "NOT_FOUND" || code === "TOKEN_EXPIRED" || code === "UNAUTHENTICATED";
}

export function getOrderNumber(response: PaymentResponse) {
  return (
    response.orderNumber ?? (response.displayNo === undefined ? null : String(response.displayNo))
  );
}
