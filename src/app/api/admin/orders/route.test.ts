import { afterEach, describe, expect, it, vi } from "vitest";

const { requireAdmin, createAdminAuthDeps, getAdminBoardOrders, createAdminBoardDeps } = vi.hoisted(
  () => ({
    requireAdmin: vi.fn(),
    createAdminAuthDeps: vi.fn(() => ({ marker: "auth" })),
    getAdminBoardOrders: vi.fn(),
    createAdminBoardDeps: vi.fn(() => ({ marker: "board" })),
  }),
);

vi.mock("@/modules/admin-orders/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/modules/admin-orders/server")>();
  return {
    ...actual,
    requireAdmin,
    createAdminAuthDeps,
    getAdminBoardOrders,
    createAdminBoardDeps,
  };
});

import { GET } from "./route";

afterEach(() => {
  requireAdmin.mockReset();
  getAdminBoardOrders.mockReset();
});

describe("GET /api/admin/orders (요구사항 P0-14, P0-15)", () => {
  it("비로그인 요청은 401 UNAUTHENTICATED이고 주문을 조회하지 않는다", async () => {
    requireAdmin.mockResolvedValue({ ok: false, error: { code: "UNAUTHENTICATED" } });
    const response = await GET(new Request("http://localhost:3000/api/admin/orders"));
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ error: { code: "UNAUTHENTICATED" } });
    expect(getAdminBoardOrders).not.toHaveBeenCalled();
  });

  it("일반 회원 세션은 403 FORBIDDEN이고 주문을 조회하지 않는다", async () => {
    requireAdmin.mockResolvedValue({ ok: false, error: { code: "FORBIDDEN" } });
    const response = await GET(
      new Request("http://localhost:3000/api/admin/orders", {
        headers: { cookie: "sb-auth=member" },
      }),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: { code: "FORBIDDEN" } });
    expect(getAdminBoardOrders).not.toHaveBeenCalled();
  });

  it("관리자 인증을 통과하면 진행 중 주문 목록과 갱신 쿠키를 돌려준다", async () => {
    requireAdmin.mockResolvedValue({
      ok: true,
      data: { userId: "admin-1", setCookies: ["sb-auth=refreshed; Path=/; HttpOnly"] },
    });
    getAdminBoardOrders.mockResolvedValue({
      orders: [
        {
          orderId: "ord_1",
          displayNo: 1,
          orderStatus: "WAITING",
          createdAt: "2026-12-20T09:45:00.000Z",
          estimatedReadyAt: null,
          items: [{ menuName: "아메리카노", quantity: 1, options: [] }],
        },
      ],
    });

    const response = await GET(
      new Request("http://localhost:3000/api/admin/orders", {
        headers: { cookie: "sb-auth=valid" },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/^application\/json(;.*)?$/);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.getSetCookie()).toEqual(["sb-auth=refreshed; Path=/; HttpOnly"]);
    expect(await response.json()).toEqual({
      data: {
        orders: [
          {
            orderId: "ord_1",
            displayNo: 1,
            orderStatus: "WAITING",
            createdAt: "2026-12-20T09:45:00.000Z",
            estimatedReadyAt: null,
            items: [{ menuName: "아메리카노", quantity: 1, options: [] }],
          },
        ],
      },
    });
  });
});
