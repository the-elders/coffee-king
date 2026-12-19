import { afterEach, describe, expect, it, vi } from "vitest";
import { withMutationGuard } from "./withMutationGuard";

function request(init?: { origin?: string; contentType?: string; header?: string }) {
  const headers = new Headers();
  if (init?.origin !== undefined) headers.set("Origin", init.origin);
  if (init?.contentType !== undefined) headers.set("Content-Type", init.contentType);
  if (init?.header !== undefined) headers.set("x-coffee-king", init.header);
  return new Request("http://localhost:3000/api/orders", { method: "POST", headers });
}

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

describe("withMutationGuard", () => {
  it("Origin이 APP_ORIGIN과 정확히 같지 않으면 403 FORBIDDEN_ORIGIN이고 handler를 부르지 않는다", async () => {
    stubOrigin();
    const handler = vi.fn(() => Response.json({ data: {} }));
    const guarded = withMutationGuard(handler);
    const response = await guarded(
      request({ origin: "http://evil.example", contentType: "application/json", header: "1" }),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: { code: "FORBIDDEN_ORIGIN" } });
    expect(handler).not.toHaveBeenCalled();
  });

  it("Content-Type이 application/json이 아니면 415이고 handler를 부르지 않는다", async () => {
    stubOrigin();
    const handler = vi.fn(() => Response.json({ data: {} }));
    const guarded = withMutationGuard(handler);
    const response = await guarded(
      request({ origin: "http://localhost:3000", contentType: "text/plain", header: "1" }),
    );
    expect(response.status).toBe(415);
    expect(await response.json()).toEqual({ error: { code: "UNSUPPORTED_MEDIA_TYPE" } });
    expect(handler).not.toHaveBeenCalled();
  });

  it("x-coffee-king 헤더가 없으면 403 FORBIDDEN이고 handler를 부르지 않는다", async () => {
    stubOrigin();
    const handler = vi.fn(() => Response.json({ data: {} }));
    const guarded = withMutationGuard(handler);
    const response = await guarded(
      request({ origin: "http://localhost:3000", contentType: "application/json" }),
    );
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: { code: "FORBIDDEN" } });
    expect(handler).not.toHaveBeenCalled();
  });

  it("세 조건을 모두 지키면 handler를 부른다", async () => {
    stubOrigin();
    const handler = vi.fn(() => Response.json({ data: { called: true } }));
    const guarded = withMutationGuard(handler);
    const response = await guarded(
      request({ origin: "http://localhost:3000", contentType: "application/json", header: "1" }),
    );
    expect(handler).toHaveBeenCalledTimes(1);
    expect(await response.json()).toEqual({ data: { called: true } });
  });

  it("handler가 던진 예상 못 한 예외도 500 INTERNAL_ERROR로 바꾼다", async () => {
    stubOrigin();
    const guarded = withMutationGuard(() => {
      throw new Error("boom");
    });
    const response = await guarded(
      request({ origin: "http://localhost:3000", contentType: "application/json", header: "1" }),
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: { code: "INTERNAL_ERROR" } });
  });

  it("환경 변수가 없으면 던지지 않고 500 INTERNAL_ERROR이며 handler를 부르지 않는다", async () => {
    const handler = vi.fn(() => Response.json({ data: {} }));
    const guarded = withMutationGuard(handler);
    const response = await guarded(
      request({ origin: "http://localhost:3000", contentType: "application/json", header: "1" }),
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: { code: "INTERNAL_ERROR" } });
    expect(handler).not.toHaveBeenCalled();
  });
});
