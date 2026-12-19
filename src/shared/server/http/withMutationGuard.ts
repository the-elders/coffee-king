/**
 * 변경 라우트 공통 검사(docs/04-api-contract.md 「guard」).
 * env 로딩을 포함한 모든 검사를 하나의 withErrorHandling 경계 안에서 한다. env 누락도 일반 오류 봉투가 된다.
 * Origin 불일치 → 403 FORBIDDEN_ORIGIN, JSON이 아님 → 415, 전용 헤더 없음 → 403 FORBIDDEN.
 * 거절하면 handler(업무 로직·DB 접근)를 부르지 않는다.
 */
import { getServerEnv } from "@/shared/server/env";
import { errorResponse } from "./respond";
import { withErrorHandling, type WithErrorHandlingOptions } from "./withErrorHandling";

export function withMutationGuard<Args extends [Request, ...unknown[]]>(
  handler: (...args: Args) => Response | Promise<Response>,
  options?: WithErrorHandlingOptions,
): (...args: Args) => Promise<Response> {
  return withErrorHandling(async (...args: Args) => {
    const [request] = args;
    const { appOrigin } = getServerEnv();

    if (request.headers.get("Origin") !== appOrigin) {
      return errorResponse("FORBIDDEN_ORIGIN");
    }
    const contentType = request.headers.get("Content-Type");
    if (contentType !== "application/json") {
      return errorResponse("UNSUPPORTED_MEDIA_TYPE");
    }
    if (request.headers.get("x-coffee-king") !== "1") {
      return errorResponse("FORBIDDEN");
    }

    return handler(...args);
  }, options);
}
