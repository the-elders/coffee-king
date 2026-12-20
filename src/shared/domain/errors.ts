/**
 * 오류 코드와 HTTP 상태(docs/04-api-contract.md 「오류 코드」 표가 원본).
 * 기본 문구(ERROR_MESSAGES)는 사용자 승인에 따라 공통 기반 PR에서 전체 코드를 채운다(AGENTS.md, ADR 0009).
 */
export type ErrorCode =
  | "VALIDATION_FAILED"
  | "EMPTY_ORDER"
  | "INVALID_QUANTITY"
  | "INVALID_OPTION"
  | "UNAUTHENTICATED"
  | "PAYMENT_REJECTED"
  | "FORBIDDEN"
  | "FORBIDDEN_ORIGIN"
  | "NOT_FOUND"
  | "MENU_NOT_FOUND"
  | "MENU_SOLD_OUT"
  | "AMOUNT_MISMATCH"
  | "INVALID_TRANSITION"
  | "PAYMENT_IN_PROGRESS"
  | "TOKEN_EXPIRED"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "INTERNAL_ERROR"
  | "NOT_IMPLEMENTED"
  | "PAYMENT_UNKNOWN";

export const ERROR_STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  EMPTY_ORDER: 400,
  INVALID_QUANTITY: 400,
  INVALID_OPTION: 400,
  UNAUTHENTICATED: 401,
  PAYMENT_REJECTED: 402,
  FORBIDDEN: 403,
  FORBIDDEN_ORIGIN: 403,
  NOT_FOUND: 404,
  MENU_NOT_FOUND: 404,
  MENU_SOLD_OUT: 409,
  AMOUNT_MISMATCH: 409,
  INVALID_TRANSITION: 409,
  PAYMENT_IN_PROGRESS: 409,
  TOKEN_EXPIRED: 410,
  UNSUPPORTED_MEDIA_TYPE: 415,
  INTERNAL_ERROR: 500,
  NOT_IMPLEMENTED: 501,
  PAYMENT_UNKNOWN: 503,
};

/**
 * 화면이 쓰는 기본 문구(docs/04-api-contract.md 「오류 코드」 표, ADR 0009).
 * 서버 코드는 이 값을 가져오지 않는다(eslint no-restricted-imports).
 * INTERNAL_ERROR는 화면 기본값일 뿐이며 서버 응답은 message를 계속 비운다.
 */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  VALIDATION_FAILED: "입력한 내용을 다시 확인해 주세요.",
  EMPTY_ORDER: "장바구니가 비어 있어요. 메뉴를 담아 주세요.",
  INVALID_QUANTITY: "수량을 다시 확인해 주세요.",
  INVALID_OPTION: "선택한 옵션을 확인해 주세요.",
  UNAUTHENTICATED: "로그인 상태를 확인해 주세요.",
  PAYMENT_REJECTED: "결제가 승인되지 않았어요. 결제 수단을 확인한 뒤 다시 시도해 주세요.",
  FORBIDDEN: "이 작업을 진행할 권한이 없어요.",
  FORBIDDEN_ORIGIN: "요청을 처리할 수 없어요. 페이지를 새로고침한 뒤 다시 시도해 주세요.",
  NOT_FOUND: "요청한 정보를 찾을 수 없어요. 다시 확인해 주세요.",
  MENU_NOT_FOUND: "메뉴 정보를 찾을 수 없어요. 메뉴를 새로고침해 주세요.",
  MENU_SOLD_OUT: "선택한 메뉴가 품절됐어요. 장바구니에서 삭제한 뒤 다시 주문해 주세요.",
  AMOUNT_MISMATCH:
    "주문 금액과 결제 금액이 달라 결제가 확정되지 않았어요. 장바구니를 확인해 주세요.",
  INVALID_TRANSITION: "주문 상태가 바뀌어 요청을 처리할 수 없어요. 최신 상태를 확인해 주세요.",
  PAYMENT_IN_PROGRESS: "결제를 확인 중이에요. 다시 결제하지 말고 잠시 기다려 주세요.",
  TOKEN_EXPIRED: "주문 조회 시간이 만료됐어요. 다시 확인하거나 매장에 문의해 주세요.",
  UNSUPPORTED_MEDIA_TYPE: "요청을 처리할 수 없어요. 다시 시도해 주세요.",
  INTERNAL_ERROR: "일시적인 문제가 생겼어요. 잠시 후 다시 시도해 주세요.",
  NOT_IMPLEMENTED: "이 기능은 아직 준비 중이에요.",
  PAYMENT_UNKNOWN:
    "결제 승인 여부를 확인 중이에요. 중복 결제 방지를 위해 다시 결제하지 말고 잠시 기다려 주세요.",
};

/** 알 수 없는 서버 코드나 잘못된 입력을 내부 오류 문구로 안전하게 제한한다. */
export function getErrorMessage(code: unknown): string {
  if (typeof code !== "string" || !Object.hasOwn(ERROR_MESSAGES, code)) {
    return ERROR_MESSAGES.INTERNAL_ERROR;
  }
  return ERROR_MESSAGES[code as ErrorCode];
}
