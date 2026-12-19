/**
 * Route Handler 경계에서 예외를 계약 형식 오류로 바꾼다(ADR 0009).
 * 5xx만 로그에 남기며 메서드·경로 템플릿·코드·예외 이름/message·cause 이름/message만 남기고 스택은 남기지 않는다(P0-19).
 * 결제·취소·재확인·표에 없는 경로는 경로 템플릿과 코드만 남긴다.
 */
import { AppException } from "@/shared/domain/appException";
import { ERROR_STATUS, type ErrorCode } from "@/shared/domain/errors";
import { PAYMENT_ROUTE, UNKNOWN_ROUTE_TEMPLATE, toRouteTemplate } from "./routeTemplate";
import { errorResponse } from "./respond";

function isNextControlError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_")
  );
}

function isSensitiveRoute(routeTemplate: string): boolean {
  return PAYMENT_ROUTE.includes(routeTemplate) || routeTemplate === UNKNOWN_ROUTE_TEMPLATE;
}

function logIfServerError(
  method: string | undefined,
  routeTemplate: string,
  code: ErrorCode,
  error: unknown,
): void {
  if (ERROR_STATUS[code] < 500) return;
  if (isSensitiveRoute(routeTemplate)) {
    console.error({ routeTemplate, code });
    return;
  }
  const cause = error instanceof Error ? error.cause : undefined;
  console.error({
    method,
    routeTemplate,
    code,
    errorName: error instanceof Error ? error.name : typeof error,
    errorMessage: error instanceof Error ? error.message : String(error),
    causeName: cause instanceof Error ? cause.name : undefined,
    causeMessage: cause instanceof Error ? cause.message : undefined,
  });
}

export interface WithErrorHandlingOptions {
  /** 예상 못 한 예외를 바꿀 코드. 기본 INTERNAL_ERROR, 결제 승인은 PAYMENT_UNKNOWN(ADR 0003). */
  unexpectedCode?: ErrorCode;
}

export function withErrorHandling<Args extends unknown[]>(
  handler: (...args: Args) => Response | Promise<Response>,
  options?: WithErrorHandlingOptions,
): (...args: Args) => Promise<Response> {
  const unexpectedCode = options?.unexpectedCode ?? "INTERNAL_ERROR";
  return async (...args: Args) => {
    try {
      return await handler(...args);
    } catch (error) {
      if (isNextControlError(error)) throw error;
      const request = args[0] instanceof Request ? args[0] : undefined;
      const method = request?.method;
      const routeTemplate = request
        ? toRouteTemplate(new URL(request.url).pathname)
        : UNKNOWN_ROUTE_TEMPLATE;
      if (error instanceof AppException) {
        const code = error.code === "INTERNAL_ERROR" ? unexpectedCode : error.code;
        const message = error.code === "INTERNAL_ERROR" ? undefined : error.message || undefined;
        logIfServerError(method, routeTemplate, code, error);
        return errorResponse(code, message);
      }
      logIfServerError(method, routeTemplate, unexpectedCode, error);
      return errorResponse(unexpectedCode);
    }
  };
}
