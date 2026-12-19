import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

function stubOrigin() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service");
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  vi.stubEnv("PAYMENT_PROVIDER", "fake");
  vi.stubEnv("NODE_ENV", "test");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/admin/orders/[orderId]/recheck (요구사항 P0-07, P1-01)", () => {
  it("guard를 지키면 501 NOT_IMPLEMENTED를 돌려준다", async () => {
    stubOrigin();
    const request = new Request("http://localhost:3000/api/admin/orders/1/recheck", {
      method: "POST",
      headers: {
        Origin: "http://localhost:3000",
        "Content-Type": "application/json",
        "x-coffee-king": "1",
      },
    });
    const response = await POST(request);
    expect(response.status).toBe(501);
    expect(response.headers.get("content-type")).toMatch(/^application\/json(;.*)?$/);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      error: { code: "NOT_IMPLEMENTED", message: "P0-07,P1-01" },
    });
  });

  it("guard를 지키지 않으면 403이다", async () => {
    stubOrigin();
    const request = new Request("http://localhost:3000/api/admin/orders/1/recheck", {
      method: "POST",
    });
    const response = await POST(request);
    expect(response.status).toBe(403);
  });
});
