import { afterEach, describe, expect, it, vi } from "vitest";

const checkDatabaseHealth = vi.fn();
vi.mock("@/shared/server/health", () => ({ checkDatabaseHealth }));

afterEach(() => {
  vi.unstubAllEnvs();
  checkDatabaseHealth.mockReset();
  vi.resetModules();
});

describe("GET /api/health", () => {
  it("DB 확인이 성공하면 배포 SHA를 data에 담고 캐시하지 않는다", async () => {
    vi.stubEnv("APP_COMMIT_SHA", "abc");
    checkDatabaseHealth.mockResolvedValue(true);
    const { GET } = await import("./route");
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ data: { ok: true, commit: "abc" } });
  });

  it("DB 확인이 실패(false)하면 503과 data: {ok:false, commit}이다", async () => {
    vi.stubEnv("APP_COMMIT_SHA", "abc");
    checkDatabaseHealth.mockResolvedValue(false);
    const { GET } = await import("./route");
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ data: { ok: false, commit: "abc" } });
  });

  it("확인 중 예외가 나면 500 INTERNAL_ERROR이고 commit이 없다", async () => {
    vi.stubEnv("APP_COMMIT_SHA", "abc");
    checkDatabaseHealth.mockRejectedValue(new Error("config missing"));
    const { GET } = await import("./route");
    const response = await GET();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: { code: "INTERNAL_ERROR" } });
  });
});
