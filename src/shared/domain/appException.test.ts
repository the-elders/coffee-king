import { describe, expect, it } from "vitest";
import { AppException } from "./appException";

describe("AppException", () => {
  it("code와 message를 보관하고 Error를 상속한다", () => {
    const exception = new AppException("NOT_FOUND", "order-1");
    expect(exception).toBeInstanceOf(Error);
    expect(exception.code).toBe("NOT_FOUND");
    expect(exception.message).toBe("order-1");
  });

  it("message 없이도 만들 수 있다", () => {
    const exception = new AppException("INTERNAL_ERROR");
    expect(exception.code).toBe("INTERNAL_ERROR");
    expect(exception.message).toBe("");
  });

  it("cause를 응답에 내보내지 않도록 별도로 보관한다", () => {
    const cause = new Error("db down");
    const exception = new AppException("INTERNAL_ERROR", undefined, { cause });
    expect(exception.cause).toBe(cause);
  });
});
