import { describe, expect, it } from "vitest";
import { errorResponse, successResponse } from "./respond";

describe("successResponse", () => {
  it("data 봉투와 private, no-store 헤더로 200을 돌려준다", async () => {
    const response = successResponse({ ok: true });
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ data: { ok: true } });
  });

  it("본문이 없는 성공은 data: {}이다", async () => {
    const response = successResponse({});
    expect(await response.json()).toEqual({ data: {} });
  });

  it("status를 지정하면(예: 헬스체크 실패) data 봉투를 유지한 채 그 상태를 쓴다", async () => {
    const response = successResponse({ ok: false }, { status: 503 });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ data: { ok: false } });
  });
});

describe("errorResponse", () => {
  it("코드에 맞는 HTTP 상태와 error 봉투를 돌려준다", async () => {
    const response = errorResponse("NOT_FOUND");
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ error: { code: "NOT_FOUND" } });
  });

  it("message가 있으면 함께 담는다", async () => {
    const response = errorResponse("NOT_IMPLEMENTED", "P0-01");
    expect(await response.json()).toEqual({ error: { code: "NOT_IMPLEMENTED", message: "P0-01" } });
  });

  it("INTERNAL_ERROR는 message를 줘도 버린다(docs/04 127행)", async () => {
    const response = errorResponse("INTERNAL_ERROR", "secret db connection string");
    const body = await response.json();
    expect(body).toEqual({ error: { code: "INTERNAL_ERROR" } });
    expect(JSON.stringify(body)).not.toContain("secret");
  });
});
