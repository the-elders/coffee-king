import { afterEach, describe, expect, it, vi } from "vitest";

const { requireAdmin, createAdminAuthDeps, setAdminMenuSoldOut, createAdminMenuDeps } = vi.hoisted(
  () => ({
    requireAdmin: vi.fn(),
    createAdminAuthDeps: vi.fn(() => ({ marker: "auth" })),
    setAdminMenuSoldOut: vi.fn(),
    createAdminMenuDeps: vi.fn(() => ({ marker: "menu" })),
  }),
);

vi.mock("@/modules/admin-orders/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/modules/admin-orders/server")>();
  return {
    ...actual,
    requireAdmin,
    createAdminAuthDeps,
    setAdminMenuSoldOut,
    createAdminMenuDeps,
  };
});

import { PATCH } from "./route";

function stubOrigin() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service");
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  vi.stubEnv("PAYMENT_PROVIDER", "fake");
  vi.stubEnv("NODE_ENV", "test");
}

function makeRequest(menuId: string, body: unknown, extraHeaders: Record<string, string> = {}) {
  return new Request(`http://localhost:3000/api/admin/menu/${menuId}`, {
    method: "PATCH",
    headers: {
      Origin: "http://localhost:3000",
      "Content-Type": "application/json",
      "x-coffee-king": "1",
      ...extraHeaders,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function makeContext(menuId: string) {
  return { params: Promise.resolve({ menuId }) };
}

afterEach(() => {
  vi.unstubAllEnvs();
  requireAdmin.mockReset();
  setAdminMenuSoldOut.mockReset();
});

describe("PATCH /api/admin/menu/[menuId] (요구사항 P0-16)", () => {
  it("guard를 지키지 않으면 403이고 인증·변경을 부르지 않는다", async () => {
    stubOrigin();
    const request = new Request("http://localhost:3000/api/admin/menu/americano-hot", {
      method: "PATCH",
    });
    const response = await PATCH(request, makeContext("americano-hot"));
    expect(response.status).toBe(403);
    expect(requireAdmin).not.toHaveBeenCalled();
    expect(setAdminMenuSoldOut).not.toHaveBeenCalled();
  });

  it("비로그인 요청은 401 UNAUTHENTICATED이다", async () => {
    stubOrigin();
    requireAdmin.mockResolvedValue({ ok: false, error: { code: "UNAUTHENTICATED" } });
    const response = await PATCH(
      makeRequest("americano-hot", { soldOut: true }),
      makeContext("americano-hot"),
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: { code: "UNAUTHENTICATED" } });
    expect(setAdminMenuSoldOut).not.toHaveBeenCalled();
  });

  it("일반 회원 요청은 403 FORBIDDEN이다", async () => {
    stubOrigin();
    requireAdmin.mockResolvedValue({ ok: false, error: { code: "FORBIDDEN" } });
    const response = await PATCH(
      makeRequest("americano-hot", { soldOut: true }, { cookie: "sb-auth=member" }),
      makeContext("americano-hot"),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: { code: "FORBIDDEN" } });
    expect(setAdminMenuSoldOut).not.toHaveBeenCalled();
  });

  it("메뉴 ID에 앞뒤 공백이 있으면 400 VALIDATION_FAILED이다", async () => {
    stubOrigin();
    requireAdmin.mockResolvedValue({ ok: true, data: { userId: "admin-1", setCookies: [] } });
    const response = await PATCH(
      makeRequest("americano-hot", { soldOut: true }),
      makeContext(" americano-hot "),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "VALIDATION_FAILED" } });
    expect(setAdminMenuSoldOut).not.toHaveBeenCalled();
  });

  it("본문이 스키마에 맞지 않으면 400 VALIDATION_FAILED이다", async () => {
    stubOrigin();
    requireAdmin.mockResolvedValue({ ok: true, data: { userId: "admin-1", setCookies: [] } });
    const response = await PATCH(
      makeRequest("americano-hot", { soldOut: "yes" }),
      makeContext("americano-hot"),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "VALIDATION_FAILED" } });
    expect(setAdminMenuSoldOut).not.toHaveBeenCalled();
  });

  it("없는 메뉴면 404 MENU_NOT_FOUND를 돌려준다", async () => {
    stubOrigin();
    requireAdmin.mockResolvedValue({
      ok: true,
      data: { userId: "admin-1", setCookies: ["sb-auth=refreshed; Path=/; HttpOnly"] },
    });
    setAdminMenuSoldOut.mockResolvedValue({ ok: false, error: { code: "MENU_NOT_FOUND" } });

    const response = await PATCH(
      makeRequest("missing-menu", { soldOut: true }),
      makeContext("missing-menu"),
    );
    expect(response.status).toBe(404);
    expect(response.headers.getSetCookie()).toEqual(["sb-auth=refreshed; Path=/; HttpOnly"]);
    expect(await response.json()).toEqual({ error: { code: "MENU_NOT_FOUND" } });
  });

  it("품절 상태를 변경하면 200과 갱신된 id·soldOut·쿠키를 돌려준다", async () => {
    stubOrigin();
    requireAdmin.mockResolvedValue({
      ok: true,
      data: { userId: "admin-1", setCookies: ["sb-auth=refreshed; Path=/; HttpOnly"] },
    });
    setAdminMenuSoldOut.mockResolvedValue({
      ok: true,
      data: { id: "americano-hot", soldOut: true },
    });

    const response = await PATCH(
      makeRequest("americano-hot", { soldOut: true }, { cookie: "sb-auth=valid" }),
      makeContext("americano-hot"),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^application\/json(;.*)?$/);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.getSetCookie()).toEqual(["sb-auth=refreshed; Path=/; HttpOnly"]);
    expect(await response.json()).toEqual({ data: { id: "americano-hot", soldOut: true } });
    expect(setAdminMenuSoldOut).toHaveBeenCalledWith(
      "americano-hot",
      { soldOut: true },
      { marker: "menu" },
    );
  });
});
