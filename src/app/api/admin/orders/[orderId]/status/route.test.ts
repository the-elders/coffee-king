import { afterEach, describe, expect, it, vi } from "vitest";

const { requireAdmin, createAdminAuthDeps, advanceAdminOrderStatus, createAdminBoardDeps } =
  vi.hoisted(() => ({
    requireAdmin: vi.fn(),
    createAdminAuthDeps: vi.fn(() => ({ marker: "auth" })),
    advanceAdminOrderStatus: vi.fn(),
    createAdminBoardDeps: vi.fn(() => ({ marker: "board" })),
  }));

vi.mock("@/modules/admin-orders/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/modules/admin-orders/server")>();
  return {
    ...actual,
    requireAdmin,
    createAdminAuthDeps,
    advanceAdminOrderStatus,
    createAdminBoardDeps,
  };
});

import { POST } from "./route";

function stubOrigin() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service");
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  vi.stubEnv("PAYMENT_PROVIDER", "fake");
  vi.stubEnv("NODE_ENV", "test");
}

function makeRequest(orderId: string, body: unknown, extraHeaders: Record<string, string> = {}) {
  return new Request(`http://localhost:3000/api/admin/orders/${orderId}/status`, {
    method: "POST",
    headers: {
      Origin: "http://localhost:3000",
      "Content-Type": "application/json",
      "x-coffee-king": "1",
      ...extraHeaders,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function makeContext(orderId: string) {
  return { params: Promise.resolve({ orderId }) };
}

afterEach(() => {
  vi.unstubAllEnvs();
  requireAdmin.mockReset();
  advanceAdminOrderStatus.mockReset();
});

describe("POST /api/admin/orders/[orderId]/status (요구사항 P0-14)", () => {
  it("guard를 지키지 않으면 403이고 인증·상태 변경을 부르지 않는다", async () => {
    stubOrigin();
    const request = new Request("http://localhost:3000/api/admin/orders/ord_1/status", {
      method: "POST",
    });
    const response = await POST(request, makeContext("ord_1"));
    expect(response.status).toBe(403);
    expect(requireAdmin).not.toHaveBeenCalled();
    expect(advanceAdminOrderStatus).not.toHaveBeenCalled();
  });

  it("비로그인 요청은 401 UNAUTHENTICATED이다", async () => {
    stubOrigin();
    requireAdmin.mockResolvedValue({ ok: false, error: { code: "UNAUTHENTICATED" } });
    const response = await POST(
      makeRequest("ord_1", { status: "PREPARING", estimatedMinutes: 10 }),
      makeContext("ord_1"),
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: { code: "UNAUTHENTICATED" } });
    expect(advanceAdminOrderStatus).not.toHaveBeenCalled();
  });

  it("일반 회원 요청은 403 FORBIDDEN이다", async () => {
    stubOrigin();
    requireAdmin.mockResolvedValue({ ok: false, error: { code: "FORBIDDEN" } });
    const response = await POST(
      makeRequest("ord_1", { status: "READY" }, { cookie: "sb-auth=member" }),
      makeContext("ord_1"),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: { code: "FORBIDDEN" } });
    expect(advanceAdminOrderStatus).not.toHaveBeenCalled();
  });

  it("요청 본문이 스키마에 맞지 않으면 400 VALIDATION_FAILED이다", async () => {
    stubOrigin();
    requireAdmin.mockResolvedValue({ ok: true, data: { userId: "admin-1", setCookies: [] } });
    const response = await POST(
      makeRequest("ord_1", { status: "PREPARING", estimatedMinutes: 90 }),
      makeContext("ord_1"),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "VALIDATION_FAILED" } });
    expect(advanceAdminOrderStatus).not.toHaveBeenCalled();
  });

  it("주문 ID에 앞뒤 공백이 있으면 정규화하지 않고 400 VALIDATION_FAILED이다", async () => {
    stubOrigin();
    requireAdmin.mockResolvedValue({ ok: true, data: { userId: "admin-1", setCookies: [] } });
    const response = await POST(makeRequest("ord_1", { status: "READY" }), makeContext(" ord_1 "));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "VALIDATION_FAILED" } });
    expect(advanceAdminOrderStatus).not.toHaveBeenCalled();
  });

  it("주문 상태를 변경하면 200과 갱신된 주문 응답·쿠키를 돌려준다", async () => {
    stubOrigin();
    requireAdmin.mockResolvedValue({
      ok: true,
      data: { userId: "admin-1", setCookies: ["sb-auth=refreshed; Path=/; HttpOnly"] },
    });
    const payload = {
      orderId: "ord_1",
      orderNumber: "001",
      displayNo: 1,
      orderStatus: "PREPARING",
      paymentStatus: "PAID",
      totalAmount: 4500,
      createdAt: "2026-12-20T09:45:00.000Z",
      estimatedReadyAt: "2026-12-20T09:55:00.000Z",
      items: [
        {
          name: "아메리카노",
          menuName: "아메리카노",
          quantity: 1,
          unitPrice: 4500,
          subtotal: 4500,
          options: [],
        },
      ],
    };
    advanceAdminOrderStatus.mockResolvedValue({ ok: true, data: payload });

    const response = await POST(
      makeRequest(
        "ord_1",
        { status: "PREPARING", estimatedMinutes: 10 },
        { cookie: "sb-auth=valid" },
      ),
      makeContext("ord_1"),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^application\/json(;.*)?$/);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.getSetCookie()).toEqual(["sb-auth=refreshed; Path=/; HttpOnly"]);
    expect(await response.json()).toEqual({ data: payload });
    expect(advanceAdminOrderStatus).toHaveBeenCalledWith(
      "ord_1",
      { status: "PREPARING", estimatedMinutes: 10 },
      { marker: "board" },
    );
  });

  it("없는 주문이면 404 NOT_FOUND를 돌려준다", async () => {
    stubOrigin();
    requireAdmin.mockResolvedValue({ ok: true, data: { userId: "admin-1", setCookies: [] } });
    advanceAdminOrderStatus.mockResolvedValue({ ok: false, error: { code: "NOT_FOUND" } });

    const response = await POST(
      makeRequest("ord_missing", { status: "READY" }),
      makeContext("ord_missing"),
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: { code: "NOT_FOUND" } });
  });

  it("허용되지 않은 상태 전이면 409 INVALID_TRANSITION을 돌려준다", async () => {
    stubOrigin();
    requireAdmin.mockResolvedValue({ ok: true, data: { userId: "admin-1", setCookies: [] } });
    advanceAdminOrderStatus.mockResolvedValue({
      ok: false,
      error: { code: "INVALID_TRANSITION" },
    });

    const response = await POST(
      makeRequest("ord_1", { status: "COMPLETED" }),
      makeContext("ord_1"),
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: { code: "INVALID_TRANSITION" } });
  });
});
