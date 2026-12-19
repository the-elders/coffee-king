/** 업무 실패를 던지지 않고 돌려주는 내부 공용 타입(docs/04-api-contract.md). */
import type { ApiFailure } from "./apiResponse";

export type Result<T> = { ok: true; data: T } | { ok: false; error: ApiFailure["error"] };
