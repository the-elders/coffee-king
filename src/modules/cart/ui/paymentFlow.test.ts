import { afterEach, describe, expect, it, vi } from "vitest";
import {
  confirmPayment,
  getOrderNumber,
  getPaymentOrderStatus,
  isTerminalOrderLookupError,
  isUncertainPaymentError,
  parsePaymentCallback,
} from "./paymentFlow";

describe("payment flow client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads only a valid provider callback and rejects malformed values", () => {
    expect(parsePaymentCallback("?orderId=order-123&paymentKey=provider-key&amount=2500")).toEqual({
      orderId: "order-123",
      paymentKey: "provider-key",
      amount: 2500,
    });
    expect(
      parsePaymentCallback("?orderId=order-123&paymentKey=provider-key&amount=2.5"),
    ).toBeNull();
    expect(parsePaymentCallback("?orderId=order-123&paymentKey=provider-key&amount=0")).toBeNull();
    expect(parsePaymentCallback("?orderId=order-123&amount=2500")).toBeNull();
  });

  it("sends callback values only to the confirm endpoint using the shared mutation guard", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ error: { code: "NOT_IMPLEMENTED" } }), { status: 501 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await confirmPayment({
      orderId: "order-123",
      paymentKey: "private-key",
      amount: 2500,
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/payments/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-coffee-king": "1" },
      body: JSON.stringify({ orderId: "order-123", paymentKey: "private-key", amount: 2500 }),
    });
    expect(result).toEqual({ ok: false, error: { code: "NOT_IMPLEMENTED" } });
  });

  it("does not treat anything other than server PAID as a confirmed payment", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ data: { paymentStatus: "CONFIRMING" } }), { status: 200 }),
        ),
    );

    const result = await confirmPayment({
      orderId: "order-123",
      paymentKey: "private-key",
      amount: 2500,
    });

    expect(result).toEqual({ ok: true, data: { paymentStatus: "CONFIRMING" } });
    expect(result.ok && result.data.paymentStatus === "PAID").toBe(false);
  });

  it("reads server order status without sending a payment key", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { paymentStatus: "PAID", orderNumber: "042" } }), {
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await getPaymentOrderStatus("order/123");

    expect(fetchMock).toHaveBeenCalledWith("/api/orders/order%2F123", {});
    expect(result.ok && getOrderNumber(result.data)).toBe("042");
  });

  it("classifies only unknown and in-progress responses as polling states", () => {
    expect(isUncertainPaymentError("PAYMENT_UNKNOWN")).toBe(true);
    expect(isUncertainPaymentError("PAYMENT_IN_PROGRESS")).toBe(true);
    expect(isUncertainPaymentError("NOT_IMPLEMENTED")).toBe(false);
  });

  it("stops order polling when the lookup token is invalid or expired", () => {
    expect(isTerminalOrderLookupError("NOT_FOUND")).toBe(true);
    expect(isTerminalOrderLookupError("TOKEN_EXPIRED")).toBe(true);
    expect(isTerminalOrderLookupError("UNAUTHENTICATED")).toBe(true);
    expect(isTerminalOrderLookupError("PAYMENT_UNKNOWN")).toBe(false);
  });
});
