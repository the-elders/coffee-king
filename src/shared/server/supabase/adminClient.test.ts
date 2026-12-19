import { afterEach, describe, expect, it, vi } from "vitest";

const createClient = vi.fn(() => ({ auth: { admin: { listUsers: vi.fn() } } }));
vi.mock("@supabase/supabase-js", () => ({ createClient }));

function stubEnv() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-secret");
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  vi.stubEnv("PAYMENT_PROVIDER", "fake");
  vi.stubEnv("NODE_ENV", "test");
}

afterEach(() => {
  vi.unstubAllEnvs();
  createClient.mockClear();
  vi.resetModules();
});

describe("getSupabaseAdminClient", () => {
  it("service role key로, 세션을 저장하지 않는 클라이언트를 만든다", async () => {
    stubEnv();
    const { getSupabaseAdminClient } = await import("./adminClient");
    getSupabaseAdminClient();
    expect(createClient).toHaveBeenCalledWith(
      "http://127.0.0.1:54321",
      "service-role-secret",
      expect.objectContaining({ auth: expect.objectContaining({ persistSession: false }) }),
    );
  });

  it("같은 프로세스에서는 클라이언트를 한 번만 만든다(싱글톤)", async () => {
    stubEnv();
    const { getSupabaseAdminClient } = await import("./adminClient");
    const first = getSupabaseAdminClient();
    const second = getSupabaseAdminClient();
    expect(first).toBe(second);
    expect(createClient).toHaveBeenCalledTimes(1);
  });
});
