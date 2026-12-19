import { describe, expect, it } from "vitest";
import { ERROR_STATUS } from "./errors";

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
