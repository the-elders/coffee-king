import { afterEach, describe, expect, it, vi } from "vitest";
import { apiFetch, parseApiError } from "./apiFetch";

describe("parseApiError", () => {
  it("알려진 code와 문자열 message를 그대로 읽는다", () => {
    expect(parseApiError({ code: "NOT_FOUND", message: "order-1" })).toEqual({
      code: "NOT_FOUND",
      message: "order-1",
    });
  });

  it("message가 없으면 code만 돌려준다", () => {
    expect(parseApiError({ code: "NOT_FOUND" })).toEqual({ code: "NOT_FOUND" });
  });

  it("알려지지 않은 code는 fallback으로 바뀐다(기본 INTERNAL_ERROR)", () => {
    expect(parseApiError({ code: "NOT_A_REAL_CODE" })).toEqual({ code: "INTERNAL_ERROR" });
  });

  it("fallback을 지정하면(결제 승인) 그 코드를 쓴다", () => {
    expect(parseApiError({ code: "NOT_A_REAL_CODE" }, "PAYMENT_UNKNOWN")).toEqual({
      code: "PAYMENT_UNKNOWN",
    });
  });

  it("형식이 이상한 값(배열, message가 숫자 등)은 fallback이다", () => {
    expect(parseApiError([1, 2, 3])).toEqual({ code: "INTERNAL_ERROR" });
    expect(parseApiError({ code: "NOT_FOUND", message: 123 })).toEqual({ code: "INTERNAL_ERROR" });
    expect(parseApiError(null)).toEqual({ code: "INTERNAL_ERROR" });
  });

  it("Object.prototype에서 물려받은 이름(toString, constructor)은 code로 받지 않는다", () => {
    expect(parseApiError({ code: "toString" })).toEqual({ code: "INTERNAL_ERROR" });
    expect(parseApiError({ code: "constructor" })).toEqual({ code: "INTERNAL_ERROR" });
  });
});

describe("apiFetch", () => {
  const schema = { safeParse: (value: unknown) => ({ success: true as const, data: value }) };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("2xx이고 data가 스키마를 통과하면 ok:true다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { id: 1 } }), { status: 200 })),
    );
    const result = await apiFetch("/api/menu", schema);
    expect(result).toEqual({ ok: true, data: { id: 1 } });
  });

  it("fetch 자체가 실패하면 fallback 오류다", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    const result = await apiFetch("/api/menu", schema, { fallback: "PAYMENT_UNKNOWN" });
    expect(result).toEqual({ ok: false, error: { code: "PAYMENT_UNKNOWN" } });
  });

  it("스키마 불일치는 fallback 오류다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { id: 1 } }), { status: 200 })),
    );
    const failingSchema = { safeParse: () => ({ success: false as const }) };
    const result = await apiFetch("/api/menu", failingSchema);
    expect(result).toEqual({ ok: false, error: { code: "INTERNAL_ERROR" } });
  });

  it("health의 문서화된 503 + data는 이 범용 헬퍼에서는 불일치(fallback)다", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ data: { ok: false, commit: "abc" } }), { status: 503 }),
        ),
    );
    const result = await apiFetch("/api/health", schema);
    expect(result).toEqual({ ok: false, error: { code: "INTERNAL_ERROR" } });
  });

  it("오류 code의 HTTP 상태와 실제 응답 상태가 어긋나면 fallback이다", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ error: { code: "NOT_FOUND" } }), { status: 500 }),
        ),
    );
    const result = await apiFetch("/api/menu", schema);
    expect(result).toEqual({ ok: false, error: { code: "INTERNAL_ERROR" } });
  });

  it("호출자의 init.headers를 그대로 fetch에 넘기고 fallback은 fetch로 넘기지 않는다", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ data: {} }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await apiFetch("/api/orders", schema, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-coffee-king": "1" },
      fallback: "PAYMENT_UNKNOWN",
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-coffee-king": "1" },
    });
  });
});
