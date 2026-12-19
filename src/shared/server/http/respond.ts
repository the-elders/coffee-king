/**
 * 응답 봉투(ADR 0010)와 private, no-store 캐시 정책. 라우트는 Response.json 대신 이 함수만 쓴다.
 */
import type { ApiFailure, ApiSuccess } from "@/shared/domain/apiResponse";
import { ERROR_STATUS, type ErrorCode } from "@/shared/domain/errors";

const BASE_HEADERS = { "Cache-Control": "private, no-store" };

export function successResponse<T>(data: T, init?: { status?: number }): Response {
  const body: ApiSuccess<T> = { data };
  return Response.json(body, { status: init?.status ?? 200, headers: BASE_HEADERS });
}

export function errorResponse(code: ErrorCode, message?: string): Response {
  const safeMessage = code === "INTERNAL_ERROR" ? undefined : message;
  const body: ApiFailure = { error: { code, message: safeMessage } };
  return Response.json(body, { status: ERROR_STATUS[code], headers: BASE_HEADERS });
}
