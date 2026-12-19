import { afterEach, describe, expect, it, vi } from "vitest";
import { getServerEnv } from "./env";

const REQUIRED = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
  APP_ORIGIN: "http://localhost:3000",
  PAYMENT_PROVIDER: "fake",
};

function stubAll(overrides: Record<string, string | undefined> = {}) {
  for (const [key, value] of Object.entries({ ...REQUIRED, ...overrides })) {
    if (value === undefined) continue;
    vi.stubEnv(key, value);
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getServerEnv", () => {
  it("필수 변수가 모두 있으면 값을 돌려준다", () => {
    stubAll();
    vi.stubEnv("NODE_ENV", "test");
    const env = getServerEnv();
    expect(env.supabaseUrl).toBe("http://127.0.0.1:54321");
    expect(env.supabaseServiceRoleKey).toBe("service-role-key");
    expect(env.appOrigin).toBe("http://localhost:3000");
    expect(env.paymentProvider).toBe("fake");
    expect(env.featureLoyalty).toBe(false);
  });

  it("필수 변수가 비면 내부 값 없이 Error를 던진다", () => {
    stubAll({ SUPABASE_SERVICE_ROLE_KEY: undefined });
    expect(() => getServerEnv()).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
  });

  it("PAYMENT_PROVIDER가 toss면 TOSS_SECRET_KEY가 필수다", () => {
    stubAll({ PAYMENT_PROVIDER: "toss" });
    expect(() => getServerEnv()).toThrow(/TOSS_SECRET_KEY/);
  });

  it("FEATURE_LOYALTY=1이면 featureLoyalty가 true다", () => {
    stubAll({ FEATURE_LOYALTY: "1" });
    expect(getServerEnv().featureLoyalty).toBe(true);
  });

  describe("isFakePaymentEnabled (SEC-11)", () => {
    it("fake이고 NODE_ENV가 test이며 Vercel이 아니면 켜진다", () => {
      stubAll();
      vi.stubEnv("NODE_ENV", "test");
      expect(getServerEnv().isFakePaymentEnabled).toBe(true);
    });

    it("PAYMENT_PROVIDER가 fake가 아니면 꺼진다", () => {
      stubAll({ PAYMENT_PROVIDER: "toss", TOSS_SECRET_KEY: "test_sk_x" });
      vi.stubEnv("NODE_ENV", "test");
      expect(getServerEnv().isFakePaymentEnabled).toBe(false);
    });

    it("NODE_ENV가 production이면 꺼진다", () => {
      stubAll();
      vi.stubEnv("NODE_ENV", "production");
      expect(getServerEnv().isFakePaymentEnabled).toBe(false);
    });

    it("VERCEL이 있으면 fake이고 test여도 꺼진다", () => {
      stubAll();
      vi.stubEnv("NODE_ENV", "test");
      vi.stubEnv("VERCEL", "1");
      expect(getServerEnv().isFakePaymentEnabled).toBe(false);
    });
  });
});
