import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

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

describe("GET /api/orders (요구사항 P0-12)", () => {
  it("구현 전이라 501 NOT_IMPLEMENTED를 돌려준다", async () => {
    const response = await GET();
    expect(response.status).toBe(501);
    expect(await response.json()).toEqual({ error: { code: "NOT_IMPLEMENTED", message: "P0-12" } });
  });
});

describe("POST /api/orders (요구사항 P0-03,P0-04,P0-09)", () => {
  it("guard를 지키면 501 NOT_IMPLEMENTED를 돌려준다", async () => {
    stubOrigin();
    const request = new Request("http://localhost:3000/api/orders", {
      method: "POST",
      headers: {
        Origin: "http://localhost:3000",
        "Content-Type": "application/json",
        "x-coffee-king": "1",
      },
    });
    const response = await POST(request);
    expect(response.status).toBe(501);
    expect(await response.json()).toEqual({
      error: { code: "NOT_IMPLEMENTED", message: "P0-03,P0-04,P0-09" },
    });
  });

  it("guard를 지키지 않으면 403이고 핸들러를 부르지 않는다", async () => {
    stubOrigin();
    const request = new Request("http://localhost:3000/api/orders", { method: "POST" });
    const response = await POST(request);
    expect(response.status).toBe(403);
  });
});
