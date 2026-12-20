import { afterEach, describe, expect, it, vi } from "vitest";
import { isLoyaltyEnabled } from "./server";

describe("FEATURE_LOYALTY", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("enables the customer membership screen only for the server value 1", () => {
    vi.stubEnv("FEATURE_LOYALTY", "1");
    expect(isLoyaltyEnabled()).toBe(true);

    vi.stubEnv("FEATURE_LOYALTY", "true");
    expect(isLoyaltyEnabled()).toBe(false);
  });
});
