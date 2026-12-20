import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CustomerMenuPage from "./page";
import CustomerLayout from "./layout";

const mockPush = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

describe("P0-01 customer menu API connection", () => {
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

  it("uses the API loading state in development instead of rendering a fixture", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const markup = renderToStaticMarkup(await CustomerLayout({ children: CustomerMenuPage() }));

    expect(markup).toContain('data-source="api"');
    expect(markup).toContain('data-variant="loading"');
    expect(markup).not.toContain("americano-ice");
  });

  it("uses the same API loading state in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const markup = renderToStaticMarkup(await CustomerLayout({ children: CustomerMenuPage() }));

    expect(markup).toContain('data-source="api"');
    expect(markup).toContain('data-variant="loading"');
    expect(markup).not.toContain("americano-ice");
  });
});
