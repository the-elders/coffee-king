import { z } from "zod";
import { apiFetch } from "@/shared/domain/apiFetch";
import type { ErrorCode } from "@/shared/domain/errors";
import { mutationHeaders } from "@/shared/domain/mutation";

export const ORDER_STATUSES = [
  "WAITING",
  "PREPARING",
  "READY",
  "COMPLETED",
  "CANCELLING",
  "CANCELLED",
] as const;
export const PAYMENT_STATUSES = ["PENDING", "CONFIRMING", "PAID", "FAILED", "REFUNDED"] as const;

const orderNumberFields = {
  orderNumber: z.string().trim().min(1).optional(),
  displayNo: z.union([z.string().trim().min(1), z.number().int().positive()]).optional(),
  orderId: z.string().trim().min(1).max(64),
  orderStatus: z.enum(ORDER_STATUSES),
  paymentStatus: z.enum(PAYMENT_STATUSES),
  totalAmount: z.number().int().nonnegative(),
  createdAt: z.string().optional(),
};

const orderSummarySchema = z
  .object(orderNumberFields)
  .refine((order) => Boolean(order.orderNumber ?? order.displayNo))
  .transform((order) => ({
    orderId: order.orderId,
    orderNumber: order.orderNumber ?? String(order.displayNo),
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    totalAmount: order.totalAmount,
    createdAt: order.createdAt,
  }));

const optionNameSchema = z.union([
  z.string(),
  z.object({ label: z.string().optional(), name: z.string().optional() }),
]);

const orderLineSchema = z
  .object({
    name: z.string().optional(),
    menuName: z.string().optional(),
    quantity: z.number().int().positive(),
    unitPrice: z.number().int().nonnegative(),
    subtotal: z.number().int().nonnegative(),
    options: z.array(optionNameSchema).optional().default([]),
  })
  .transform((line) => ({
    name: line.name ?? line.menuName ?? "",
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    subtotal: line.subtotal,
    options: line.options.map((option) =>
      typeof option === "string" ? option : (option.label ?? option.name ?? ""),
    ),
  }))
  .refine((line) => line.name.length > 0);

export const myOrdersResponseSchema = z.object({
  orders: z.array(orderSummarySchema),
});

export const orderStatusResponseSchema = z
  .object({
    ...orderNumberFields,
    items: z.array(orderLineSchema),
    estimatedReadyAt: z.string().nullable().optional(),
  })
  .refine((order) => Boolean(order.orderNumber ?? order.displayNo))
  .transform((order) => ({
    orderId: order.orderId,
    orderNumber: order.orderNumber ?? String(order.displayNo),
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    totalAmount: order.totalAmount,
    createdAt: order.createdAt,
    estimatedReadyAt: order.estimatedReadyAt,
    items: order.items,
  }));

export const cancelOrderResponseSchema = z.object({
  orderStatus: z.enum(["CANCELLING", "CANCELLED"]),
  paymentStatus: z.enum(["PAID", "REFUNDED"]),
});

export type OrderSummary = z.infer<typeof orderSummarySchema>;
export type OrderStatusResponse = z.infer<typeof orderStatusResponseSchema>;
export type CancelOrderResponse = z.infer<typeof cancelOrderResponseSchema>;

const privateRead = { credentials: "same-origin" as const, cache: "no-store" as const };

export function getMyOrders() {
  return apiFetch("/api/orders", myOrdersResponseSchema, privateRead);
}

export function getOrderStatus(orderId: string) {
  return apiFetch(
    `/api/orders/${encodeURIComponent(orderId)}`,
    orderStatusResponseSchema,
    privateRead,
  );
}

export function cancelOrder(orderId: string) {
  return apiFetch(`/api/orders/${encodeURIComponent(orderId)}/cancel`, cancelOrderResponseSchema, {
    ...privateRead,
    method: "POST",
    headers: mutationHeaders(),
    body: "{}",
  });
}

export function isOrderAccessError(code: ErrorCode) {
  return (
    code === "NOT_FOUND" ||
    code === "TOKEN_EXPIRED" ||
    code === "UNAUTHENTICATED" ||
    code === "FORBIDDEN"
  );
}

export function canCancelOrder(order: Pick<OrderStatusResponse, "orderStatus" | "paymentStatus">) {
  return order.orderStatus === "WAITING" && order.paymentStatus === "PAID";
}

export function isReadyTransition(
  previous: string | null,
  current: string,
  alreadyAnnounced: boolean,
) {
  return previous !== null && previous !== "READY" && current === "READY" && !alreadyAnnounced;
}
