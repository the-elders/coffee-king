import { describe, expect, it } from "vitest";
import { ERROR_MESSAGES, ERROR_STATUS, getErrorMessage } from "./errors";

describe("ERROR_STATUS", () => {
  it("문서(docs/04-api-contract.md)의 오류 코드마다 HTTP 상태를 정의한다", () => {
    expect(ERROR_STATUS.VALIDATION_FAILED).toBe(400);
    expect(ERROR_STATUS.EMPTY_ORDER).toBe(400);
    expect(ERROR_STATUS.INVALID_QUANTITY).toBe(400);
    expect(ERROR_STATUS.INVALID_OPTION).toBe(400);
    expect(ERROR_STATUS.UNAUTHENTICATED).toBe(401);
    expect(ERROR_STATUS.PAYMENT_REJECTED).toBe(402);
    expect(ERROR_STATUS.FORBIDDEN).toBe(403);
    expect(ERROR_STATUS.FORBIDDEN_ORIGIN).toBe(403);
    expect(ERROR_STATUS.NOT_FOUND).toBe(404);
    expect(ERROR_STATUS.MENU_NOT_FOUND).toBe(404);
    expect(ERROR_STATUS.MENU_SOLD_OUT).toBe(409);
    expect(ERROR_STATUS.AMOUNT_MISMATCH).toBe(409);
    expect(ERROR_STATUS.INVALID_TRANSITION).toBe(409);
    expect(ERROR_STATUS.PAYMENT_IN_PROGRESS).toBe(409);
    expect(ERROR_STATUS.TOKEN_EXPIRED).toBe(410);
    expect(ERROR_STATUS.UNSUPPORTED_MEDIA_TYPE).toBe(415);
    expect(ERROR_STATUS.INTERNAL_ERROR).toBe(500);
    expect(ERROR_STATUS.NOT_IMPLEMENTED).toBe(501);
    expect(ERROR_STATUS.PAYMENT_UNKNOWN).toBe(503);
  });
});

describe("ERROR_MESSAGES (G1 공통 기본 문구)", () => {
  it("ERROR_STATUS의 모든 ErrorCode에 빈 문자열이 아닌 기본 문구가 있다", () => {
    for (const code of Object.keys(ERROR_STATUS)) {
      const message = ERROR_MESSAGES[code as keyof typeof ERROR_MESSAGES];
      expect(message, `${code}의 기본 문구가 없습니다`).toBeTypeOf("string");
      expect(message.trim().length, `${code}의 기본 문구가 비어 있습니다`).toBeGreaterThan(0);
      expect(getErrorMessage(code)).toBe(message);
    }
  });

  it("ERROR_MESSAGES에 ERROR_STATUS에 없는 코드가 섞여 있지 않다", () => {
    const statusKeys = new Set(Object.keys(ERROR_STATUS));
    for (const code of Object.keys(ERROR_MESSAGES)) {
      expect(statusKeys.has(code), `${code}는 ERROR_STATUS에 없는 코드입니다`).toBe(true);
    }
  });

  it("결제 확인 중 문구는 재결제를 막고 대기를 안내한다", () => {
    expect(ERROR_MESSAGES.PAYMENT_IN_PROGRESS).toContain("다시 결제하지 말");
    expect(ERROR_MESSAGES.PAYMENT_UNKNOWN).toContain("다시 결제하지 말");
  });

  it("조회 기간 만료 문구는 매장 문의를 안내한다", () => {
    expect(ERROR_MESSAGES.TOKEN_EXPIRED).toContain("매장");
  });

  it("알 수 없거나 잘못된 코드는 내부 오류 안내로 제한한다", () => {
    for (const code of ["SERVER_STACK_TRACE", "toString", "constructor", null, undefined, 503]) {
      expect(getErrorMessage(code)).toBe(ERROR_MESSAGES.INTERNAL_ERROR);
    }
  });
});
