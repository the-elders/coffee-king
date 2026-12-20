import { afterEach, describe, expect, it, vi } from "vitest";

const {
  confirmPayment,
  verifyGuestOrderAccess,
  createConfirmDb,
  createOrderAccessDb,
  getPaymentProvider,
} = vi.hoisted(() => ({
  confirmPayment: vi.fn(),
  verifyGuestOrderAccess: vi.fn(),
  createConfirmDb: vi.fn(() => ({ marker: "db" })),
  createOrderAccessDb: vi.fn(() => ({ marker: "orderAccessDb" })),
  getPaymentProvider: vi.fn(() => ({ marker: "provider" })),
}));

vi.mock("@/modules/payment/server", () => ({
  confirmPayment,
  verifyGuestOrderAccess,
  createConfirmDb,
  createOrderAccessDb,
  getPaymentProvider,
}));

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
  return new Request("http://localhost:3000/api/payments/confirm", {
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

const VALID_BODY = { orderId: "order-1", paymentKey: "pk_1", amount: 5000 };
const AUTH_COOKIE = { cookie: "__Secure-ck_guest_order-1=tok-value" };

afterEach(() => {
  vi.unstubAllEnvs();
  confirmPayment.mockReset();
  verifyGuestOrderAccess.mockReset();
});

describe("POST /api/payments/confirm (요구사항 P0-05,P0-06,P0-07,P0-08)", () => {
  it("유효한 요청이고 소유권이 확인되고 승인되면 200과 paymentStatus·orderNumber를 돌려준다", async () => {
    stubOrigin();
    verifyGuestOrderAccess.mockResolvedValue(true);
    confirmPayment.mockResolvedValue({ ok: true, paymentStatus: "PAID", orderNumber: "042" });
    const response = await POST(makeRequest(VALID_BODY, AUTH_COOKIE));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { paymentStatus: "PAID", orderNumber: "042" } });
  });

  it("본문이 잘못되면 400 VALIDATION_FAILED이고 소유권·결제 확인을 부르지 않는다", async () => {
    stubOrigin();
    const response = await POST(makeRequest({ orderId: "" }, AUTH_COOKIE));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "VALIDATION_FAILED" } });
    expect(verifyGuestOrderAccess).not.toHaveBeenCalled();
    expect(confirmPayment).not.toHaveBeenCalled();
  });

  it("게스트 쿠키가 없거나 유효하지 않으면 404 NOT_FOUND이고 결제 확인을 부르지 않는다", async () => {
    stubOrigin();
    verifyGuestOrderAccess.mockResolvedValue(false);
    const response = await POST(makeRequest(VALID_BODY));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: { code: "NOT_FOUND" } });
    expect(confirmPayment).not.toHaveBeenCalled();
  });

  it("금액 불일치(begin)면 409 AMOUNT_MISMATCH이다", async () => {
    stubOrigin();
    verifyGuestOrderAccess.mockResolvedValue(true);
    confirmPayment.mockResolvedValue({ ok: false, code: "AMOUNT_MISMATCH" });
    const response = await POST(makeRequest(VALID_BODY, AUTH_COOKIE));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: { code: "AMOUNT_MISMATCH" } });
  });

  it("확인 진행 중(in_progress)이면 409 PAYMENT_IN_PROGRESS이다", async () => {
    stubOrigin();
    verifyGuestOrderAccess.mockResolvedValue(true);
    confirmPayment.mockResolvedValue({ ok: false, code: "PAYMENT_IN_PROGRESS" });
    const response = await POST(makeRequest(VALID_BODY, AUTH_COOKIE));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: { code: "PAYMENT_IN_PROGRESS" } });
  });

  it("거절(rejected)이면 402 PAYMENT_REJECTED이다", async () => {
    stubOrigin();
    verifyGuestOrderAccess.mockResolvedValue(true);
    confirmPayment.mockResolvedValue({ ok: false, code: "PAYMENT_REJECTED" });
    const response = await POST(makeRequest(VALID_BODY, AUTH_COOKIE));
    expect(response.status).toBe(402);
    expect(await response.json()).toEqual({ error: { code: "PAYMENT_REJECTED" } });
  });

  it("알 수 없음(unknown)이면 503 PAYMENT_UNKNOWN이다", async () => {
    stubOrigin();
    verifyGuestOrderAccess.mockResolvedValue(true);
    confirmPayment.mockResolvedValue({ ok: false, code: "PAYMENT_UNKNOWN" });
    const response = await POST(makeRequest(VALID_BODY, AUTH_COOKIE));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: { code: "PAYMENT_UNKNOWN" } });
  });

  it("guard 전용 헤더가 없으면 403이고 결제 확인을 부르지 않는다", async () => {
    stubOrigin();
    const request = new Request("http://localhost:3000/api/payments/confirm", { method: "POST" });
    const response = await POST(request);
    expect(response.status).toBe(403);
    expect(confirmPayment).not.toHaveBeenCalled();
  });
});
