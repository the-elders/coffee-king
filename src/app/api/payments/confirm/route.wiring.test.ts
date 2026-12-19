import { describe, expect, it, vi } from "vitest";

const withMutationGuard = vi.fn((handler: unknown) => handler);
vi.mock("@/shared/server/http/withMutationGuard", () => ({ withMutationGuard }));

describe("POST /api/payments/confirm 연결(ADR 0003)", () => {
  it("예상 못 한 예외의 fallback으로 PAYMENT_UNKNOWN을 withMutationGuard에 넘긴다", async () => {
    await import("./route");
    expect(withMutationGuard).toHaveBeenCalledWith(expect.any(Function), {
      unexpectedCode: "PAYMENT_UNKNOWN",
    });
  });
});
