import { describe, expect, it } from "vitest";
import { buildCheckoutPort } from "./checkoutPort";
import type { Result } from "@/shared/domain/result";
import type { CreateOrderResponse } from "./paymentFlow";

const items = [{ menuId: "americano-ice", quantity: 1, optionIds: ["shot-none"] }];

function portWith(result: Result<CreateOrderResponse>) {
  return buildCheckoutPort(async () => result);
}

describe("buildCheckoutPort", () => {
  it("maps a successful order creation to an ok checkout result with orderId/amount", async () => {
    const port = portWith({ ok: true, data: { orderId: "order-123", amount: 4500 } });

    await expect(port(items)).resolves.toEqual({
      ok: true,
      orderId: "order-123",
      amount: 4500,
    });
  });

  it("maps MENU_SOLD_OUT to a sold-out reason using the error message as menuId", async () => {
    const port = portWith({
      ok: false,
      error: { code: "MENU_SOLD_OUT", message: "americano-ice" },
    });

    await expect(port(items)).resolves.toEqual({
      ok: false,
      reason: "sold-out",
      menuId: "americano-ice",
    });
  });

  it("falls back to an empty menuId when MENU_SOLD_OUT has no message", async () => {
    const port = portWith({ ok: false, error: { code: "MENU_SOLD_OUT" } });

    await expect(port(items)).resolves.toEqual({
      ok: false,
      reason: "sold-out",
      menuId: "",
    });
  });

  it("maps UNAUTHENTICATED to an unauthenticated reason", async () => {
    const port = portWith({ ok: false, error: { code: "UNAUTHENTICATED" } });

    await expect(port(items)).resolves.toEqual({ ok: false, reason: "unauthenticated" });
  });

  it("maps PAYMENT_UNKNOWN and PAYMENT_IN_PROGRESS to an uncertain reason", async () => {
    await expect(
      portWith({ ok: false, error: { code: "PAYMENT_UNKNOWN" } })(items),
    ).resolves.toEqual({ ok: false, reason: "uncertain" });
    await expect(
      portWith({ ok: false, error: { code: "PAYMENT_IN_PROGRESS" } })(items),
    ).resolves.toEqual({ ok: false, reason: "uncertain" });
  });

  it("maps any other error code to a generic failed reason", async () => {
    const port = portWith({ ok: false, error: { code: "INTERNAL_ERROR" } });

    await expect(port(items)).resolves.toEqual({ ok: false, reason: "failed" });
  });

  it("strips extra cart fields and copies optionIds before calling createOrderFn", async () => {
    const calls: { menuId: string; quantity: number; optionIds: string[] }[][] = [];
    const port = buildCheckoutPort(async (sent) => {
      calls.push(sent);
      return { ok: true, data: { orderId: "order-123", amount: 4500 } };
    });
    const entryOptionIds = ["shot-none"];
    await port([{ menuId: "americano-ice", quantity: 1, optionIds: entryOptionIds }]);

    expect(calls).toEqual([[{ menuId: "americano-ice", quantity: 1, optionIds: ["shot-none"] }]]);
    expect(calls[0]?.[0]?.optionIds).not.toBe(entryOptionIds);
  });
});
