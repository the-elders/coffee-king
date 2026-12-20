import { afterEach, describe, expect, it, vi } from "vitest";

const { createOrder, createRealDeps, listMyOrders } = vi.hoisted(() => ({
  listMyOrders: vi.fn(),
  createOrder: vi.fn(),
  createRealDeps: vi.fn(() => ({ marker: "deps" })),
}));

vi.mock("@/modules/ordering/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/modules/ordering/server")>();
  return { ...actual, createOrder, createRealDeps, listMyOrders };
});

import { GET, POST } from "./route";

function stubOrigin() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service");
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  vi.stubEnv("PAYMENT_PROVIDER", "fake");
  vi.stubEnv("NODE_ENV", "test");
}

function makeRequest(body: unknown, extraHeaders: Record<string, string> = {}) {
  return new Request("http://localhost:3000/api/orders", {
    method: "POST",
    headers: {
      Origin: "http://localhost:3000",
      "Content-Type": "application/json",
      "x-coffee-king": "1",
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });
}

function setCookiesOf(response: Response): string[] {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] };
  if (typeof headers.getSetCookie === "function") return headers.getSetCookie();
  return [...headers.entries()]
    .filter(([key]) => key.toLowerCase() === "set-cookie")
    .map(([, value]) => value);
}

const VALID_BODY = {
  items: [{ menuId: "americano-hot", quantity: 1, optionIds: [] }],
};

afterEach(() => {
  vi.unstubAllEnvs();
  createOrder.mockReset();
  createRealDeps.mockReset();
  listMyOrders.mockReset();
});

describe("GET /api/orders (요구사항 P0-12)", () => {
  it("쿠키 헤더를 넘겨 받은 주문 목록을 data.orders로 돌려준다", async () => {
    const orders = [
      {
        orderId: "o1",
        displayNo: 7,
        orderStatus: "WAITING",
        paymentStatus: "PAID",
        totalAmount: 2500,
        createdAt: "2026-12-20T10:00:00.000Z",
      },
    ];
    listMyOrders.mockResolvedValue(orders);
    const response = await GET(
      new Request("http://localhost:3000/api/orders", {
        headers: { Cookie: "__Secure-ck_guest_o1=t" },
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { orders } });
    expect(listMyOrders).toHaveBeenCalledWith("__Secure-ck_guest_o1=t");
  });

  it("쿠키가 없으면 빈 목록", async () => {
    listMyOrders.mockResolvedValue([]);
    const response = await GET(new Request("http://localhost:3000/api/orders"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { orders: [] } });
    expect(listMyOrders).toHaveBeenCalledWith(null);
  });
});

describe("POST /api/orders (요구사항 P0-03)", () => {
  it("guard를 지키지 않으면 403이고 핸들러를 부르지 않는다", async () => {
    stubOrigin();
    const request = new Request("http://localhost:3000/api/orders", { method: "POST" });
    const response = await POST(request);
    expect(response.status).toBe(403);
    expect(createOrder).not.toHaveBeenCalled();
  });

  it("성공하면 201과 orderId·amount를 돌려주고 두 개의 게스트 쿠키를 세팅한다", async () => {
    stubOrigin();
    createOrder.mockResolvedValue({
      ok: true,
      orderId: "order-1",
      amount: 2000,
      token: "a".repeat(64),
    });
    const response = await POST(makeRequest(VALID_BODY));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ data: { orderId: "order-1", amount: 2000 } });

    const cookies = setCookiesOf(response);
    expect(cookies).toHaveLength(2);
    const token = "a".repeat(64);
    expect(cookies).toContain(
      `__Secure-ck_guest_order-1=${token}; HttpOnly; Secure; SameSite=Lax; Max-Age=86400; Path=/api/orders`,
    );
    expect(cookies).toContain(
      `__Secure-ck_guest_order-1=${token}; HttpOnly; Secure; SameSite=Lax; Max-Age=86400; Path=/api/payments`,
    );
    expect(cookies.every((cookie) => !cookie.includes("Domain"))).toBe(true);
  });

  it("본문이 스키마에 맞지 않으면 400 VALIDATION_FAILED이고 createOrder를 부르지 않는다", async () => {
    stubOrigin();
    const response = await POST(makeRequest({ items: [] }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "VALIDATION_FAILED" } });
    expect(createOrder).not.toHaveBeenCalled();
  });

  it("업무 실패(MENU_SOLD_OUT)를 상태 코드·메시지 그대로 전달한다", async () => {
    stubOrigin();
    createOrder.mockResolvedValue({
      ok: false,
      code: "MENU_SOLD_OUT",
      message: "americano-hot",
    });
    const response = await POST(makeRequest(VALID_BODY));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: { code: "MENU_SOLD_OUT", message: "americano-hot" },
    });
  });
});
