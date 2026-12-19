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
  VALIDATION_FAILED: "입력값을 확인해 주세요.",
  EMPTY_ORDER: "장바구니가 비어 있습니다.",
  INVALID_QUANTITY: "수량을 확인해 주세요.",
  INVALID_OPTION: "선택한 옵션을 확인해 주세요.",
  UNAUTHENTICATED: "로그인이 필요합니다.",
  PAYMENT_REJECTED: "결제가 거절되었습니다. 다시 시도해 주세요.",
  FORBIDDEN: "권한이 없습니다.",
  FORBIDDEN_ORIGIN: "허용되지 않은 접근입니다.",
  NOT_FOUND: "요청하신 정보를 찾을 수 없습니다.",
  MENU_NOT_FOUND: "메뉴를 찾을 수 없습니다.",
  MENU_SOLD_OUT: "품절된 메뉴입니다.",
  AMOUNT_MISMATCH: "결제 금액이 일치하지 않습니다.",
  INVALID_TRANSITION: "지금은 처리할 수 없는 상태입니다.",
  PAYMENT_IN_PROGRESS: "결제를 확인 중입니다. 다시 결제하지 말고 잠시 기다려 주세요.",
  TOKEN_EXPIRED: "주문 조회 시간이 만료되었습니다. 매장에 문의해 주세요.",
  UNSUPPORTED_MEDIA_TYPE: "요청 형식이 올바르지 않습니다.",
  INTERNAL_ERROR: "일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
  NOT_IMPLEMENTED: "아직 준비 중인 기능입니다.",
  PAYMENT_UNKNOWN: "결제 승인 여부를 확인 중입니다. 다시 결제하지 말고 잠시 기다려 주세요.",
};
