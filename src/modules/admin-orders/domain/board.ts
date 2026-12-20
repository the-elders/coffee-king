import { z } from "zod";
import { CANCEL_REASONS } from "./history";

/** 주문판에 보이는 상태. 수령 완료·취소 완료 주문은 주문판에서 빠진다(docs/03-domain-model.md). */
export const BOARD_STATUSES = ["WAITING", "PREPARING", "READY", "CANCELLING"] as const;
export type BoardStatus = (typeof BOARD_STATUSES)[number];
export type AdvanceTarget = "PREPARING" | "READY" | "COMPLETED";

export const WAIT_MINUTE_CHOICES = [5, 10, 15, 20, 30] as const;

const boardItemSchema = z.object({
  menuName: z.string().min(1),
  quantity: z.number().int().positive(),
  options: z.array(z.string()),
});

const boardOrderSchema = z.object({
  orderId: z.string().min(1).max(64),
  displayNo: z.number().int().positive(),
  orderStatus: z.enum(BOARD_STATUSES),
  createdAt: z.string().datetime({ offset: true }),
  estimatedReadyAt: z.string().datetime({ offset: true }).nullable(),
  items: z.array(boardItemSchema),
});

/** 결제 승인 확인 중(CONFIRMING) 주문은 확정 전이라 주문번호와 주문 상태가 아직 없다(P0-07). */
export const confirmingOrderSchema = z.object({
  orderId: z.string().min(1).max(64),
  totalAmount: z.number().int().positive(),
  createdAt: z.string().datetime({ offset: true }),
  items: z.array(boardItemSchema),
});

export const adminBoardResponseSchema = z.object({
  orders: z.array(boardOrderSchema),
  confirmingOrders: z.array(confirmingOrderSchema).optional(),
});

export const recheckOrderResponseSchema = z.object({
  paymentStatus: z.enum(["PENDING", "CONFIRMING", "PAID", "FAILED", "REFUNDED"]),
  orderNumber: z
    .union([z.string().trim().min(1), z.number().int().positive()])
    .nullable()
    .optional(),
  orderStatus: z
    .enum([...BOARD_STATUSES, "COMPLETED", "CANCELLED"])
    .nullable()
    .optional(),
});

/**
 * 상태 변경 응답. 04에는 `OrderStatusResponse`의 필드 목록이 없어서
 * 같은 이름을 읽는 고객 화면(modules/cart)의 모양을 따른다.
 */
export const orderStatusResponseSchema = z
  .object({
    orderId: z.string().min(1).max(64),
    orderNumber: z.string().trim().min(1).optional(),
    displayNo: z.union([z.string().trim().min(1), z.number().int().positive()]).optional(),
    orderStatus: z.enum([...BOARD_STATUSES, "COMPLETED", "CANCELLED"]),
    paymentStatus: z.enum(["PENDING", "CONFIRMING", "PAID", "FAILED", "REFUNDED"]),
    totalAmount: z.number().int().nonnegative(),
    createdAt: z.string().optional(),
    estimatedReadyAt: z.string().datetime({ offset: true }).nullable().optional(),
    items: z.array(
      z
        .object({
          name: z.string().min(1).optional(),
          menuName: z.string().min(1).optional(),
          quantity: z.number().int().positive(),
          unitPrice: z.number().int().nonnegative(),
          subtotal: z.number().int().nonnegative(),
          options: z
            .array(
              z.union([
                z.string(),
                z.object({ label: z.string().optional(), name: z.string().optional() }),
              ]),
            )
            .optional(),
        })
        .refine((item) => Boolean(item.name ?? item.menuName)),
    ),
  })
  .refine((order) => Boolean(order.orderNumber ?? order.displayNo));

export const advanceOrderRequestSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("PREPARING"),
    estimatedMinutes: z.number().int().min(1).max(60),
  }),
  z.object({ status: z.literal("READY") }),
  z.object({ status: z.literal("COMPLETED") }),
]);

export const adminCancelOrderRequestSchema = z.object({
  reason: z.enum(CANCEL_REASONS),
});

export type BoardOrder = z.infer<typeof boardOrderSchema>;
export type ConfirmingOrder = z.infer<typeof confirmingOrderSchema>;
export type AdminBoardResponse = z.infer<typeof adminBoardResponseSchema>;
export type AdvanceOrderRequest = z.infer<typeof advanceOrderRequestSchema>;
export type AdminCancelOrderRequest = z.infer<typeof adminCancelOrderRequestSchema>;
export type OrderStatusResponse = z.infer<typeof orderStatusResponseSchema>;
export type RecheckOrderResponse = z.infer<typeof recheckOrderResponseSchema>;

export const BOARD_COLUMNS: readonly {
  status: Exclude<BoardStatus, "CANCELLING">;
  title: string;
  next: { to: AdvanceTarget; label: string };
}[] = [
  { status: "WAITING", title: "접수 대기", next: { to: "PREPARING", label: "접수" } },
  { status: "PREPARING", title: "제조 중", next: { to: "READY", label: "준비 완료" } },
  { status: "READY", title: "준비 완료", next: { to: "COMPLETED", label: "수령 완료" } },
];

/** 오래 기다린 주문이 위에 온다. */
export function ordersIn(orders: readonly BoardOrder[], status: BoardStatus): BoardOrder[] {
  return orders
    .filter((order) => order.orderStatus === status)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.displayNo - b.displayNo);
}

/** 오래 확인 중인 주문이 위에 온다. */
export function sortConfirmingOrders(orders: readonly ConfirmingOrder[]): ConfirmingOrder[] {
  return [...orders].sort(
    (a, b) =>
      Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.orderId.localeCompare(b.orderId),
  );
}

/** 001부터 세 자리(P0-08). */
export function formatDisplayNo(displayNo: number): string {
  return String(displayNo).padStart(3, "0");
}

export function formatElapsed(createdAt: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(createdAt)) / 60_000));
  if (minutes < 1) return "방금";
  if (minutes < 60) return `${minutes}분 경과`;
  return `${Math.floor(minutes / 60)}시간 ${minutes % 60}분 경과`;
}
