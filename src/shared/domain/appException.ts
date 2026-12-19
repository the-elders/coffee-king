/** 잡히지 않은 예외를 계약 형식 오류로 바꾸는 경계용 예외(ADR 0009). */
import type { ErrorCode } from "./errors";

export class AppException extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message = "", options?: { cause?: unknown }) {
    super(message, options);
    this.code = code;
    this.name = "AppException";
  }
}
