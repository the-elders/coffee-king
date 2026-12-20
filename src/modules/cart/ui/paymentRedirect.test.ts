import { describe, expect, it } from "vitest";
import { buildPaymentRedirectUrl } from "./paymentRedirect";

describe("buildPaymentRedirectUrl", () => {
  it("builds a fake-mode success URL with a synthetic paymentKey and encoded orderId", () => {
    const url = buildPaymentRedirectUrl("fake", "order 123", 4500, () => 1700000000000);

    expect(url).toBe(
      "/payment/success?orderId=order%20123&paymentKey=FAKE-1700000000000&amount=4500",
    );
  });

  it("builds a toss-mode checkout URL with the encoded orderId and amount", () => {
    const url = buildPaymentRedirectUrl("toss", "order/123", 4500);

    expect(url).toBe("/checkout?orderId=order%2F123&amount=4500");
  });
});
