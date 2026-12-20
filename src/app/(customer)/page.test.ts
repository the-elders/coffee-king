import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CustomerMenuPage from "./page";
import CustomerLayout from "./layout";

const mockPush = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

describe("P0-01 고객 메뉴 데이터", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("개발 환경에서는 메뉴 fixture를 표시한다", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const markup = renderToStaticMarkup(await CustomerLayout({ children: CustomerMenuPage() }));

    expect(markup).toContain('data-source="fixture"');
    expect(markup).toContain("아메리카노 (ICE)");
  });

  it("운영 환경에서는 API 연결 전까지 fixture 없이 오류와 재시도를 표시한다", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const markup = renderToStaticMarkup(await CustomerLayout({ children: CustomerMenuPage() }));

    expect(markup).not.toContain('data-source="fixture"');
    expect(markup).not.toContain("아메리카노");
    expect(markup).not.toContain("<article");
    expect(markup).toContain('role="alert"');
    expect(markup).toContain("다시 시도");
  });
});
