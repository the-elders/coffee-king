/** 응답 봉투 타입(ADR 0010). 서버 코드는 respond.ts의 successResponse·errorResponse로만 이 모양을 만든다. */
import type { ErrorCode } from "./errors";

export interface ApiSuccess<T> {
  data: T;
}

export interface ApiFailure {
  error: {
    code: ErrorCode;
    message?: string;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
