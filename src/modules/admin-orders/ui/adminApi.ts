import { z } from "zod";
import { apiFetch } from "@/shared/domain/apiFetch";
import { getErrorMessage, type ErrorCode } from "@/shared/domain/errors";
import { mutationHeaders } from "@/shared/domain/mutation";
import type { Result } from "@/shared/domain/result";
import {
  adminBoardResponseSchema,
  adminCancelOrderRequestSchema,
  orderStatusResponseSchema,
  recheckOrderResponseSchema,
  type AdminCancelOrderRequest,
  type AdvanceOrderRequest,
  type OrderStatusResponse,
  type RecheckOrderResponse,
} from "../domain/board";
import { adminHistoryResponseSchema } from "../domain/history";
import { adminMenuListSchema, soldOutResponseSchema } from "../domain/soldOut";
import { loginRequestSchema, sessionResponseSchema, type LoginRequest } from "../domain/session";

const REQUEST_TIMEOUT_MS = 10_000;

function privateRequest() {
  return {
    credentials: "same-origin" as const,
    cache: "no-store" as const,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  };
}

function post(body: unknown) {
  return {
    ...privateRequest(),
    method: "POST",
    headers: mutationHeaders(),
    body: JSON.stringify(body),
  };
}

export function logInAdmin(input: LoginRequest): Promise<Result<unknown>> {
  const parsed = loginRequestSchema.safeParse(input);
  if (!parsed.success) {
    return Promise.resolve({ ok: false, error: { code: "VALIDATION_FAILED" } });
  }
  return apiFetch("/api/admin/login", sessionResponseSchema, post(parsed.data));
}

export function logOutAdmin() {
  return apiFetch("/api/admin/logout", z.object({}), post({}));
}

export function getAdminBoard() {
  return apiFetch("/api/admin/orders", adminBoardResponseSchema, privateRequest());
}

export async function advanceOrder(
  orderId: string,
  request: AdvanceOrderRequest,
): Promise<Result<OrderStatusResponse>> {
  const result = await apiFetch(
    `/api/admin/orders/${encodeURIComponent(orderId)}/status`,
    orderStatusResponseSchema,
    post(request),
  );
  // 다른 주문의 응답은 화면에 반영하지 않는다.
  if (result.ok && result.data.orderId !== orderId) {
    return { ok: false, error: { code: "INTERNAL_ERROR" } };
  }
  return result;
}

export function loginErrorMessage(code: ErrorCode): string {
  if (code === "VALIDATION_FAILED" || code === "UNAUTHENTICATED") {
    return "이메일과 비밀번호를 확인해 주세요.";
  }
  if (code === "FORBIDDEN") return "관리자 계정이 아니에요.";
  return getErrorMessage(code);
}

export function isAdminSessionError(code: ErrorCode): boolean {
  return code === "UNAUTHENTICATED" || code === "FORBIDDEN";
}

export function getAdminMenus() {
  return apiFetch("/api/admin/menu", adminMenuListSchema, privateRequest());
}

export async function setSoldOut(menuId: string, soldOut: boolean) {
  const result = await apiFetch(
    `/api/admin/menu/${encodeURIComponent(menuId)}`,
    soldOutResponseSchema,
    {
      ...privateRequest(),
      method: "PATCH",
      headers: mutationHeaders(),
      body: JSON.stringify({ soldOut }),
    },
  );
  if (result.ok && (result.data.id !== menuId || result.data.soldOut !== soldOut)) {
    return { ok: false as const, error: { code: "INTERNAL_ERROR" as const } };
  }
  return result;
}

export function resetDemo() {
  return apiFetch("/api/admin/demo-reset", z.strictObject({}), post({}));
}

export function getAdminHistory() {
  return apiFetch("/api/admin/orders/history", adminHistoryResponseSchema, privateRequest());
}

export function recheckOrder(orderId: string): Promise<Result<RecheckOrderResponse>> {
  return apiFetch(
    `/api/admin/orders/${encodeURIComponent(orderId)}/recheck`,
    recheckOrderResponseSchema,
    post({}),
  );
}

export function cancelAdminOrder(
  orderId: string,
  request: AdminCancelOrderRequest,
): Promise<Result<unknown>> {
  const parsed = adminCancelOrderRequestSchema.safeParse(request);
  if (!parsed.success) {
    return Promise.resolve({ ok: false, error: { code: "VALIDATION_FAILED" } });
  }
  return apiFetch(
    `/api/admin/orders/${encodeURIComponent(orderId)}/cancel`,
    z.object({}),
    post(parsed.data),
  );
}
