import { afterEach, describe, expect, it, vi } from "vitest";

const { logoutAdmin, createAdminAuthDeps } = vi.hoisted(() => ({
  logoutAdmin: vi.fn(),
  createAdminAuthDeps: vi.fn(() => ({ marker: "deps" })),
}));

vi.mock("@/modules/admin-orders/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/modules/admin-orders/server")>();
  return { ...actual, logoutAdmin, createAdminAuthDeps };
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

function makeRequest(body: unknown = {}, extraHeaders: Record<string, string> = {}) {
  return new Request("http://localhost:3000/api/admin/logout", {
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

afterEach(() => {
  vi.unstubAllEnvs();
  logoutAdmin.mockReset();
  createAdminAuthDeps.mockClear();
});

describe("POST /api/admin/logout (요구사항 P0-13)", () => {
  it("guard를 지키지 않으면 403이고 로그아웃 로직을 부르지 않는다", async () => {
    stubOrigin();
    const request = new Request("http://localhost:3000/api/admin/logout", { method: "POST" });
    const response = await POST(request);
    expect(response.status).toBe(403);
    expect(logoutAdmin).not.toHaveBeenCalled();
  });

  it("본문이 JSON 객체가 아니면 400 VALIDATION_FAILED이다", async () => {
    stubOrigin();
    const response = await POST(makeRequest("[]"));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "VALIDATION_FAILED" } });
    expect(logoutAdmin).not.toHaveBeenCalled();
  });

  it("관리자 세션이 유효하면 200과 쿠키 삭제 헤더를 돌려준다", async () => {
    stubOrigin();
    logoutAdmin.mockResolvedValue({
      ok: true,
      data: { setCookies: ["sb-auth=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax"] },
    });

    const response = await POST(makeRequest({}, { cookie: "sb-auth=valid" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^application\/json(;.*)?$/);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ data: {} });
    expect(response.headers.getSetCookie()).toEqual([
      "sb-auth=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax",
    ]);
    expect(logoutAdmin).toHaveBeenCalledWith("sb-auth=valid", { marker: "deps" });
  });

  it("세션이 없거나 만료되면 401 UNAUTHENTICATED이다", async () => {
    stubOrigin();
    logoutAdmin.mockResolvedValue({ ok: false, error: { code: "UNAUTHENTICATED" } });

    const response = await POST(makeRequest({}));
    expect(response.status).toBe(401);
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(await response.json()).toEqual({ error: { code: "UNAUTHENTICATED" } });
  });

  it("일반 회원 세션이면 403 FORBIDDEN이다", async () => {
    stubOrigin();
    logoutAdmin.mockResolvedValue({ ok: false, error: { code: "FORBIDDEN" } });

    const response = await POST(makeRequest({}, { cookie: "sb-auth=member" }));
    expect(response.status).toBe(403);
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(await response.json()).toEqual({ error: { code: "FORBIDDEN" } });
  });
});
