import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/health", () => {
  it("배포 SHA를 data에 담고 캐시하지 않는다", async () => {
    vi.stubEnv("APP_COMMIT_SHA", "abc");
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ data: { ok: true, commit: "abc" } });
  });
});
