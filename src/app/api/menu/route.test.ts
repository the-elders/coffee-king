import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("GET /api/menu (요구사항 P0-01)", () => {
  it("구현 전이라 501 NOT_IMPLEMENTED를 요구사항 ID와 함께 돌려준다", async () => {
    const response = await GET();
    expect(response.status).toBe(501);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ error: { code: "NOT_IMPLEMENTED", message: "P0-01" } });
  });
});
