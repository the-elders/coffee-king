import { afterEach, describe, expect, it, vi } from "vitest";
import { AppException } from "@/shared/domain/appException";

const { loginAdmin, createAdminAuthDeps } = vi.hoisted(() => ({
  loginAdmin: vi.fn(),
  createAdminAuthDeps: vi.fn(() => ({ marker: "deps" })),
}));

vi.mock("@/modules/admin-orders/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/modules/admin-orders/server")>();
  return { ...actual, loginAdmin, createAdminAuthDeps };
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

function makeRequest(body: unknown, extraHeaders: Record<string, string> = {}) {
  return new Request("http://localhost:3000/api/admin/login", {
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
  loginAdmin.mockReset();
  createAdminAuthDeps.mockClear();
});

describe("POST /api/admin/login (요구사항 P0-13)", () => {
  it("guard를 지키지 않으면 403이고 로그인 로직을 부르지 않는다", async () => {
    stubOrigin();
    const request = new Request("http://localhost:3000/api/admin/login", { method: "POST" });
    const response = await POST(request);
    expect(response.status).toBe(403);
    expect(loginAdmin).not.toHaveBeenCalled();
  });

  it("본문이 유효하지 않으면 400 VALIDATION_FAILED이다", async () => {
    stubOrigin();
    const response = await POST(makeRequest({ email: "not-an-email", password: "" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "VALIDATION_FAILED" } });
    expect(loginAdmin).not.toHaveBeenCalled();
  });

  it("JSON이 깨졌으면 400 VALIDATION_FAILED이다", async () => {
    stubOrigin();
    const response = await POST(makeRequest("{broken"));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "VALIDATION_FAILED" } });
    expect(loginAdmin).not.toHaveBeenCalled();
  });

  it("관리자 인증에 성공하면 200과 세션 쿠키를 돌려준다", async () => {
    stubOrigin();
    loginAdmin.mockResolvedValue({
      ok: true,
      data: { setCookies: ["sb-auth=session; Path=/; HttpOnly; SameSite=Lax"] },
    });

    const response = await POST(
      makeRequest(
        { email: " admin@example.com ", password: "password123" },
        { cookie: "prev=cookie" },
      ),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^application\/json(;.*)?$/);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ data: {} });
    expect(response.headers.getSetCookie()).toEqual([
      "sb-auth=session; Path=/; HttpOnly; SameSite=Lax",
    ]);
    expect(loginAdmin).toHaveBeenCalledWith(
      { email: "admin@example.com", password: "password123" },
      "prev=cookie",
      { marker: "deps" },
    );
  });

  it("계정이 틀리면 401 UNAUTHENTICATED이고 쿠키를 내려주지 않는다", async () => {
    stubOrigin();
    loginAdmin.mockResolvedValue({ ok: false, error: { code: "UNAUTHENTICATED" } });

    const response = await POST(makeRequest({ email: "admin@example.com", password: "wrong" }));
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(await response.json()).toEqual({ error: { code: "UNAUTHENTICATED" } });
  });

  it("관리자 명단에 없으면 403 FORBIDDEN이고 쿠키를 내려주지 않는다", async () => {
    stubOrigin();
    loginAdmin.mockResolvedValue({ ok: false, error: { code: "FORBIDDEN" } });

    const response = await POST(makeRequest({ email: "member@example.com", password: "pw" }));
    expect(response.status).toBe(403);
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(await response.json()).toEqual({ error: { code: "FORBIDDEN" } });
  });

  it("예상 못 한 내부 오류는 message 없이 500 INTERNAL_ERROR로 바뀐다", async () => {
    stubOrigin();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    loginAdmin.mockRejectedValue(new AppException("INTERNAL_ERROR", "sensitive"));

    const response = await POST(makeRequest({ email: "admin@example.com", password: "pw" }));
    errorSpy.mockRestore();

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: { code: "INTERNAL_ERROR" } });
  });
});
