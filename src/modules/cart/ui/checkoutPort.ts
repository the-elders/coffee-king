import type { CartEntry } from "../domain/cart";
import type { CheckoutPort, CheckoutResult } from "./cartStore";
import { createOrder } from "./paymentFlow";
import type { CreateOrderRequestItem } from "./paymentFlow";

export function buildCheckoutPort(createOrderFn = createOrder): CheckoutPort {
  return async (items: readonly CartEntry[]): Promise<CheckoutResult> => {
    const request: CreateOrderRequestItem[] = items.map(({ menuId, quantity, optionIds }) => ({
      menuId,
      quantity,
      optionIds: [...optionIds],
    }));
    const result = await createOrderFn(request);
    if (result.ok) {
      return { ok: true, orderId: result.data.orderId, amount: result.data.amount };
    }
    if (result.error.code === "MENU_SOLD_OUT") {
      return { ok: false, reason: "sold-out", menuId: result.error.message ?? "" };
    }
    if (result.error.code === "UNAUTHENTICATED") {
      return { ok: false, reason: "unauthenticated" };
    }
    if (result.error.code === "PAYMENT_UNKNOWN" || result.error.code === "PAYMENT_IN_PROGRESS") {
      return { ok: false, reason: "uncertain" };
    }
    return { ok: false, reason: "failed" };
  };
}
