/**
 * 관리자 주문판 조회·상태 전이 서버 로직(P0-14, P0-15, docs/03-domain-model.md).
 * 상태 전이는 조건부 UPDATE 한 문장으로 선점해 동시 접수·취소 경합에서 한 건만 통과시킨다.
 */
import "server-only";
import { z } from "zod";
import { AppException } from "@/shared/domain/appException";
import type { Result } from "@/shared/domain/result";
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type OrderStatus,
  type PaymentStatus,
} from "@/shared/domain/status";
import { getSupabaseAdminClient } from "@/shared/server/supabase/adminClient";
import {
  BOARD_STATUSES,
  formatDisplayNo,
  type AdminBoardResponse,
  type AdvanceOrderRequest,
  type AdvanceTarget,
  type BoardOrder,
  type BoardStatus,
  type ConfirmingOrder,
  type OrderStatusResponse,
} from "../domain/board";

export const orderIdParamSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => value === value.trim());

type AdvanceFromStatus = Exclude<BoardStatus, "CANCELLING">;

const REQUIRED_FROM_STATUS: Readonly<Record<AdvanceTarget, AdvanceFromStatus>> = {
  PREPARING: "WAITING",
  READY: "PREPARING",
  COMPLETED: "READY",
};

export interface RawBoardOrderRow {
  order_id: string;
  display_no: number | null;
  order_status: string | null;
  payment_status: string;
  total_amount: number;
  created_at: string;
  estimated_ready_at: string | null;
}

export interface RawOrderItemRow {
  order_ref: string;
  menu_name: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  options: unknown;
}

export interface AdminBoardDeps {
  listActiveOrders(): Promise<RawBoardOrderRow[]>;
  listConfirmingOrders(): Promise<RawBoardOrderRow[]>;
  listItemsForOrders(orderIds: readonly string[]): Promise<RawOrderItemRow[]>;
  updateOrderStatus(args: {
    orderId: string;
    expectedFrom: AdvanceFromStatus;
    to: AdvanceTarget;
    estimatedReadyAt?: string;
  }): Promise<RawBoardOrderRow | null>;
  orderExists(orderId: string): Promise<boolean>;
  recordStatusTransition(args: {
    orderId: string;
    fromOrderStatus: AdvanceFromStatus;
    toOrderStatus: AdvanceTarget;
  }): Promise<void>;
  now(): Date;
}

function isBoardStatus(value: string | null): value is BoardStatus {
  return value !== null && (BOARD_STATUSES as readonly string[]).includes(value);
}

function isOrderStatus(value: string | null): value is OrderStatus {
  return value !== null && (ORDER_STATUSES as readonly string[]).includes(value);
}

function isPaymentStatus(value: string): value is PaymentStatus {
  return (PAYMENT_STATUSES as readonly string[]).includes(value);
}

function toIsoTimestamp(raw: string): string {
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) {
    throw new AppException("INTERNAL_ERROR", undefined, {
      cause: new Error("invalid_order_timestamp"),
    });
  }
  return new Date(parsed).toISOString();
}

export function extractOptionLabels(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const labels: string[] = [];
  for (const entry of raw) {
    if (typeof entry === "string") {
      const trimmed = entry.trim();
      if (trimmed.length > 0) labels.push(trimmed);
    } else if (typeof entry === "object" && entry !== null) {
      const record = entry as { label?: unknown; name?: unknown };
      const candidate =
        typeof record.label === "string"
          ? record.label
          : typeof record.name === "string"
            ? record.name
            : "";
      const trimmed = candidate.trim();
      if (trimmed.length > 0) labels.push(trimmed);
    }
  }
  return labels;
}

const ORDER_SELECT =
  "order_id, display_no, order_status, payment_status, total_amount, created_at, estimated_ready_at";

export function createAdminBoardDeps(): AdminBoardDeps {
  return {
    async listActiveOrders() {
      const adminClient = getSupabaseAdminClient();
      const { data, error } = await adminClient
        .from("orders")
        .select(ORDER_SELECT)
        .eq("payment_status", "PAID")
        .in("order_status", [...BOARD_STATUSES])
        .order("created_at", { ascending: true })
        .order("display_no", { ascending: true });
      if (error) {
        throw new AppException("INTERNAL_ERROR", undefined, {
          cause: new Error(error.code ?? "board_read_failed"),
        });
      }
      return (data ?? []) as RawBoardOrderRow[];
    },

    async listConfirmingOrders() {
      const adminClient = getSupabaseAdminClient();
      const { data, error } = await adminClient
        .from("orders")
        .select(ORDER_SELECT)
        .eq("payment_status", "CONFIRMING")
        .order("created_at", { ascending: true })
        .order("order_id", { ascending: true });
      if (error) {
        throw new AppException("INTERNAL_ERROR", undefined, {
          cause: new Error(error.code ?? "board_confirming_read_failed"),
        });
      }
      return (data ?? []) as RawBoardOrderRow[];
    },

    async listItemsForOrders(orderIds) {
      if (orderIds.length === 0) return [];
      const adminClient = getSupabaseAdminClient();
      const { data, error } = await adminClient
        .from("order_items")
        .select("order_ref, menu_name, quantity, unit_price, subtotal, options")
        .in("order_ref", [...orderIds])
        .order("created_at", { ascending: true })
        .order("order_item_id", { ascending: true });
      if (error) {
        throw new AppException("INTERNAL_ERROR", undefined, {
          cause: new Error(error.code ?? "board_items_read_failed"),
        });
      }
      return (data ?? []) as RawOrderItemRow[];
    },

    async updateOrderStatus(args) {
      const adminClient = getSupabaseAdminClient();
      const patch: { order_status: AdvanceTarget; estimated_ready_at?: string } = {
        order_status: args.to,
      };
      if (args.estimatedReadyAt !== undefined) {
        patch.estimated_ready_at = args.estimatedReadyAt;
      }
      const { data, error } = await adminClient
        .from("orders")
        .update(patch)
        .eq("order_id", args.orderId)
        .eq("payment_status", "PAID")
        .eq("order_status", args.expectedFrom)
        .select(ORDER_SELECT)
        .maybeSingle();
      if (error) {
        throw new AppException("INTERNAL_ERROR", undefined, {
          cause: new Error(error.code ?? "order_status_update_failed"),
        });
      }
      return (data as RawBoardOrderRow | null) ?? null;
    },

    async orderExists(orderId) {
      const adminClient = getSupabaseAdminClient();
      const { data, error } = await adminClient
        .from("orders")
        .select("order_id")
        .eq("order_id", orderId)
        .maybeSingle();
      if (error) {
        throw new AppException("INTERNAL_ERROR", undefined, {
          cause: new Error(error.code ?? "order_lookup_failed"),
        });
      }
      return Boolean(data);
    },

    async recordStatusTransition(args) {
      const adminClient = getSupabaseAdminClient();
      const { error } = await adminClient.from("payment_logs").insert({
        order_ref: args.orderId,
        from_payment_status: "PAID",
        to_payment_status: "PAID",
        from_order_status: args.fromOrderStatus,
        to_order_status: args.toOrderStatus,
      });
      if (error) {
        // 주문 상태 변경은 이미 확정됐으므로 응답을 실패로 바꾸지 않고 오류 코드만 기록한다.
        console.error({
          routeTemplate: "/api/admin/orders/[orderId]/status",
          code: "INTERNAL_ERROR",
          errorName: "PaymentLogInsertError",
          errorMessage: error.code ?? "payment_log_insert_failed",
        });
      }
    },

    now: () => new Date(),
  };
}

export async function getAdminBoardOrders(deps: AdminBoardDeps): Promise<AdminBoardResponse> {
  const [activeRows, confirmingRows] = await Promise.all([
    deps.listActiveOrders(),
    deps.listConfirmingOrders(),
  ]);
  if (activeRows.length === 0 && confirmingRows.length === 0) {
    return { orders: [], confirmingOrders: [] };
  }

  const allOrderIds = [
    ...activeRows.map((row) => row.order_id),
    ...confirmingRows.map((row) => row.order_id),
  ];
  const items = await deps.listItemsForOrders(allOrderIds);
  const itemsByOrder = new Map<string, BoardOrder["items"]>();
  for (const item of items) {
    const list = itemsByOrder.get(item.order_ref) ?? [];
    list.push({
      menuName: item.menu_name,
      quantity: item.quantity,
      options: extractOptionLabels(item.options),
    });
    itemsByOrder.set(item.order_ref, list);
  }

  const orders: BoardOrder[] = activeRows.map((row) => {
    if (row.display_no === null || row.display_no <= 0 || !isBoardStatus(row.order_status)) {
      throw new AppException("INTERNAL_ERROR", undefined, {
        cause: new Error("invalid_board_order_row"),
      });
    }
    return {
      orderId: row.order_id,
      displayNo: row.display_no,
      orderStatus: row.order_status,
      createdAt: toIsoTimestamp(row.created_at),
      estimatedReadyAt: row.estimated_ready_at ? toIsoTimestamp(row.estimated_ready_at) : null,
      items: itemsByOrder.get(row.order_id) ?? [],
    };
  });

  const confirmingOrders: ConfirmingOrder[] = confirmingRows.map((row) => {
    if (row.payment_status !== "CONFIRMING" || row.total_amount <= 0) {
      throw new AppException("INTERNAL_ERROR", undefined, {
        cause: new Error("invalid_confirming_order_row"),
      });
    }
    return {
      orderId: row.order_id,
      totalAmount: row.total_amount,
      createdAt: toIsoTimestamp(row.created_at),
      items: itemsByOrder.get(row.order_id) ?? [],
    };
  });

  return { orders, confirmingOrders };
}

export async function advanceAdminOrderStatus(
  orderId: string,
  request: AdvanceOrderRequest,
  deps: AdminBoardDeps,
): Promise<Result<OrderStatusResponse>> {
  const expectedFrom = REQUIRED_FROM_STATUS[request.status];
  const estimatedReadyAt =
    request.status === "PREPARING"
      ? new Date(deps.now().getTime() + request.estimatedMinutes * 60_000).toISOString()
      : undefined;

  const updated = await deps.updateOrderStatus({
    orderId,
    expectedFrom,
    to: request.status,
    estimatedReadyAt,
  });

  if (!updated) {
    const exists = await deps.orderExists(orderId);
    if (!exists) {
      return { ok: false, error: { code: "NOT_FOUND" } };
    }
    return { ok: false, error: { code: "INVALID_TRANSITION" } };
  }

  await deps.recordStatusTransition({
    orderId,
    fromOrderStatus: expectedFrom,
    toOrderStatus: request.status,
  });

  if (
    updated.display_no === null ||
    updated.display_no <= 0 ||
    !isOrderStatus(updated.order_status) ||
    !isPaymentStatus(updated.payment_status)
  ) {
    throw new AppException("INTERNAL_ERROR", undefined, {
      cause: new Error("invalid_updated_order_row"),
    });
  }

  const items = await deps.listItemsForOrders([orderId]);

  return {
    ok: true,
    data: {
      orderId: updated.order_id,
      orderNumber: formatDisplayNo(updated.display_no),
      displayNo: updated.display_no,
      orderStatus: updated.order_status,
      paymentStatus: updated.payment_status,
      totalAmount: updated.total_amount,
      createdAt: toIsoTimestamp(updated.created_at),
      estimatedReadyAt: updated.estimated_ready_at
        ? toIsoTimestamp(updated.estimated_ready_at)
        : null,
      items: items.map((item) => ({
        name: item.menu_name,
        menuName: item.menu_name,
        quantity: item.quantity,
        unitPrice: item.unit_price,
        subtotal: item.subtotal,
        options: extractOptionLabels(item.options),
      })),
    },
  };
}
