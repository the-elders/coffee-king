export const PAYMENT_STATUSES = ["PENDING", "CONFIRMING", "PAID", "FAILED", "REFUNDED"] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const ORDER_STATUSES = [
  "WAITING",
  "PREPARING",
  "READY",
  "COMPLETED",
  "CANCELLING",
  "CANCELLED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

const paymentStatusTransitions: Readonly<Record<PaymentStatus, readonly PaymentStatus[]>> = {
  PENDING: ["CONFIRMING", "FAILED"],
  CONFIRMING: ["PAID", "FAILED"],
  PAID: ["REFUNDED"],
  FAILED: [],
  REFUNDED: [],
};

const orderStatusTransitions: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  WAITING: ["PREPARING", "CANCELLING"],
  PREPARING: ["READY", "CANCELLING"],
  READY: ["COMPLETED", "CANCELLING"],
  COMPLETED: [],
  CANCELLING: ["CANCELLED"],
  CANCELLED: [],
};

export function canTransitionPaymentStatus(from: PaymentStatus, to: PaymentStatus): boolean {
  return paymentStatusTransitions[from].includes(to);
}

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return orderStatusTransitions[from].includes(to);
}

export function isValidOrderPaymentCombination(
  paymentStatus: PaymentStatus,
  orderStatus: OrderStatus | null,
): boolean {
  if (paymentStatus === "PENDING" || paymentStatus === "CONFIRMING" || paymentStatus === "FAILED")
    return orderStatus === null;
  if (paymentStatus === "PAID") return orderStatus !== null && orderStatus !== "CANCELLED";
  return orderStatus === "CANCELLED";
}
