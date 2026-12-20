import { afterEach, describe, expect, it, vi } from "vitest";
import {
  advanceOrder,
  cancelAdminOrder,
  logInAdmin,
  loginErrorMessage,
  recheckOrder,
} from "./adminApi";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(Response.json(body, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("관리자 API 호출 (P0-13, P0-14)", () => {
  it("로그인은 guard 헤더와 함께 보낸다", async () => {
    const fetchMock = stubFetch(200, { data: {} });
    const result = await logInAdmin({ email: "admin@example.com", password: "pw" });
    expect(result.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/admin/login");
    expect(init.headers).toEqual({ "Content-Type": "application/json", "x-coffee-king": "1" });
    expect(init.method).toBe("POST");
  });

  it("형식이 틀린 입력은 요청을 보내지 않는다", async () => {
    const fetchMock = stubFetch(200, { data: {} });
    const result = await logInAdmin({ email: "admin", password: "" });
    expect(result).toEqual({ ok: false, error: { code: "VALIDATION_FAILED" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("관리자가 아니면 거절 문구를 쓴다", async () => {
    stubFetch(403, { error: { code: "FORBIDDEN" } });
    const result = await logInAdmin({ email: "member@example.com", password: "pw" });
    expect(result).toEqual({ ok: false, error: { code: "FORBIDDEN" } });
    expect(loginErrorMessage("FORBIDDEN")).toBe("관리자 계정이 아니에요.");
  });

  const changed = {
    orderId: "a/b",
    displayNo: 3,
    orderStatus: "READY",
    paymentStatus: "PAID",
    totalAmount: 4500,
    estimatedReadyAt: null,
    items: [{ menuName: "아메리카노 (HOT)", quantity: 1, unitPrice: 4500, subtotal: 4500 }],
  };

  it("상태 변경은 주문 ID를 경로에 안전하게 넣고 서버 상태를 돌려준다", async () => {
    const fetchMock = stubFetch(200, { data: changed });
    const result = await advanceOrder("a/b", { status: "READY" });
    expect(result).toMatchObject({ ok: true, data: { orderStatus: "READY" } });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/admin/orders/a%2Fb/status");
    expect(fetchMock.mock.calls[0]?.[1].body).toBe('{"status":"READY"}');
  });

  it.each([
    ["빈 객체", {}],
    ["상태만 있음", { orderStatus: "READY" }],
    ["모르는 상태", { ...changed, orderStatus: "DONE" }],
    ["번호 없음", { ...changed, displayNo: undefined }],
    ["다른 주문", { ...changed, orderId: "other" }],
  ])("OrderStatusResponse가 아니면 거부한다: %s", async (_name, data) => {
    stubFetch(200, { data });
    const result = await advanceOrder("a/b", { status: "READY" });
    expect(result).toEqual({ ok: false, error: { code: "INTERNAL_ERROR" } });
  });

  it("재확인은 guard 헤더와 빈 본문으로 /api/admin/orders/[orderId]/recheck를 부른다 (P0-07)", async () => {
    const fetchMock = stubFetch(200, { data: { paymentStatus: "PAID", orderNumber: "001" } });
    const result = await recheckOrder("a/b");
    expect(result).toEqual({ ok: true, data: { paymentStatus: "PAID", orderNumber: "001" } });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/admin/orders/a%2Fb/recheck");
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json", "x-coffee-king": "1" },
      body: "{}",
    });
  });

  it("거절·취소는 사유와 guard 헤더로 /api/admin/orders/[orderId]/cancel을 부르고 200·202를 모두 성공 처리한다 (P1-01)", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ data: {} }, { status: 200 }))
      .mockResolvedValueOnce(Response.json({ data: {} }, { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);

    expect(await cancelAdminOrder("a/b", { reason: "OUT_OF_STOCK" })).toEqual({
      ok: true,
      data: {},
    });
    expect(await cancelAdminOrder("a/b", { reason: "TOO_BUSY" })).toEqual({
      ok: true,
      data: {},
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/admin/orders/a%2Fb/cancel");
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: "POST",
      headers: { "Content-Type": "application/json", "x-coffee-king": "1" },
      body: '{"reason":"OUT_OF_STOCK"}',
    });
  });

  it("허용되지 않은 취소 사유는 요청을 보내지 않고 VALIDATION_FAILED를 돌려준다 (P1-01)", async () => {
    const fetchMock = stubFetch(200, { data: {} });
    const result = await cancelAdminOrder("ord_1", {
      reason: "INVALID" as "OTHER",
    });
    expect(result).toEqual({ ok: false, error: { code: "VALIDATION_FAILED" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
