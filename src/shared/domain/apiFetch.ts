/**
 * 클라이언트 컴포넌트가 API를 부르는 공용 함수(docs/04-api-contract.md, ADR 0010).
 * fetch 실패, JSON 아님, 봉투·스키마 불일치는 fallback(기본 INTERNAL_ERROR)이다.
 */
import { ERROR_STATUS, type ErrorCode } from "./errors";
import type { Result } from "./result";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 응답의 error 필드를 읽는다. 모양이 이상하거나 code를 모르면 fallback이다. */
export function parseApiError(
  error: unknown,
  fallback: ErrorCode = "INTERNAL_ERROR",
): { code: ErrorCode; message?: string } {
  if (!isRecord(error)) return { code: fallback };
  const { code, message } = error;
  if (typeof code !== "string" || !Object.hasOwn(ERROR_STATUS, code)) return { code: fallback };
  if (message !== undefined && typeof message !== "string") return { code: fallback };
  return message === undefined ? { code: code as ErrorCode } : { code: code as ErrorCode, message };
}

export interface ApiFetchSchema<T> {
  safeParse: (value: unknown) => { success: true; data: T } | { success: false };
}

export interface ApiFetchInit extends RequestInit {
  /** fetch 실패·봉투 불일치일 때 쓸 오류 코드. 기본 INTERNAL_ERROR, 결제 승인 화면은 PAYMENT_UNKNOWN. */
  fallback?: ErrorCode;
}

export async function apiFetch<T>(
  url: string,
  schema: ApiFetchSchema<T>,
  init?: ApiFetchInit,
): Promise<Result<T>> {
  const { fallback = "INTERNAL_ERROR", ...fetchInit } = init ?? {};

  let response: Response;
  try {
    response = await fetch(url, fetchInit);
  } catch {
    return { ok: false, error: { code: fallback } };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { ok: false, error: { code: fallback } };
  }

  if (!isRecord(body)) return { ok: false, error: { code: fallback } };
  const hasData = "data" in body;
  const hasError = "error" in body;
  if (hasData === hasError) return { ok: false, error: { code: fallback } };

  if (response.ok) {
    if (!hasData) return { ok: false, error: { code: fallback } };
    const parsed = schema.safeParse(body.data);
    if (!parsed.success) return { ok: false, error: { code: fallback } };
    return { ok: true, data: parsed.data };
  }

  if (!hasError) return { ok: false, error: { code: fallback } };
  const parsedError = parseApiError(body.error, fallback);
  if (ERROR_STATUS[parsedError.code] !== response.status)
    return { ok: false, error: { code: fallback } };
  return { ok: false, error: parsedError };
}
