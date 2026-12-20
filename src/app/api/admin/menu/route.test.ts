import { afterEach, describe, expect, it, vi } from "vitest";

const { requireAdmin, createAdminAuthDeps, getAdminMenuList, createAdminMenuDeps } = vi.hoisted(
  () => ({
    requireAdmin: vi.fn(),
    createAdminAuthDeps: vi.fn(() => ({ marker: "auth" })),
    getAdminMenuList: vi.fn(),
    createAdminMenuDeps: vi.fn(() => ({ marker: "menu" })),
  }),
);

vi.mock("@/modules/admin-orders/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/modules/admin-orders/server")>();
  return {
    ...actual,
    requireAdmin,
    createAdminAuthDeps,
    getAdminMenuList,
    createAdminMenuDeps,
  };
});

import { GET } from "./route";

afterEach(() => {
  requireAdmin.mockReset();
  getAdminMenuList.mockReset();
});

describe("GET /api/admin/menu (요구사항 P0-16)", () => {
  it("비로그인 요청은 401 UNAUTHENTICATED이고 메뉴를 조회하지 않는다", async () => {
    requireAdmin.mockResolvedValue({ ok: false, error: { code: "UNAUTHENTICATED" } });
    const response = await GET(new Request("http://localhost:3000/api/admin/menu"));
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ error: { code: "UNAUTHENTICATED" } });
    expect(getAdminMenuList).not.toHaveBeenCalled();
  });

  it("일반 회원 세션은 403 FORBIDDEN이고 메뉴를 조회하지 않는다", async () => {
    requireAdmin.mockResolvedValue({ ok: false, error: { code: "FORBIDDEN" } });
    const response = await GET(
      new Request("http://localhost:3000/api/admin/menu", {
        headers: { cookie: "sb-auth=member" },
      }),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: { code: "FORBIDDEN" } });
    expect(getAdminMenuList).not.toHaveBeenCalled();
  });

  it("관리자 인증을 통과하면 메뉴 목록과 갱신 쿠키를 돌려준다", async () => {
    requireAdmin.mockResolvedValue({
      ok: true,
      data: { userId: "admin-1", setCookies: ["sb-auth=refreshed; Path=/; HttpOnly"] },
    });
    getAdminMenuList.mockResolvedValue({
      menus: [
        {
          id: "americano-hot",
          name: "아메리카노 (HOT)",
          description: "기본 메뉴",
          price: 2000,
          imageUrl: null,
          soldOut: false,
        },
      ],
    });

    const response = await GET(
      new Request("http://localhost:3000/api/admin/menu", {
        headers: { cookie: "sb-auth=valid" },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^application\/json(;.*)?$/);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.getSetCookie()).toEqual(["sb-auth=refreshed; Path=/; HttpOnly"]);
    expect(await response.json()).toEqual({
      data: {
        menus: [
          {
            id: "americano-hot",
            name: "아메리카노 (HOT)",
            description: "기본 메뉴",
            price: 2000,
            imageUrl: null,
            soldOut: false,
          },
        ],
      },
    });
  });
});
