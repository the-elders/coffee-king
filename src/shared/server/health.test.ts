import { afterEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/shared/server/supabase/adminClient", () => ({
  getSupabaseAdminClient: () => ({ rpc }),
}));

afterEach(() => {
  rpc.mockReset();
  vi.resetModules();
});

describe("checkDatabaseHealth", () => {
  it("DB에 닿으면 true다", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    const { checkDatabaseHealth } = await import("./health");
    expect(await checkDatabaseHealth()).toBe(true);
    expect(rpc).toHaveBeenCalledWith("health_check");
  });

  it("DB가 오류를 돌려주면 false다(던지지 않는다)", async () => {
    rpc.mockResolvedValue({ data: null, error: new Error("unreachable") });
    const { checkDatabaseHealth } = await import("./health");
    expect(await checkDatabaseHealth()).toBe(false);
  });

  it("error가 없어도 data가 true가 아니면 false다", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    const { checkDatabaseHealth } = await import("./health");
    expect(await checkDatabaseHealth()).toBe(false);
  });
});
