import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canCancelOrder,
  cancelOrder,
  getMyOrders,
  getOrderStatus,
  isOrderAccessError,
  isReadyTransition,
} from "./orderTrackingApi";

const statusOrder = {
  orderId: "order-123",
  orderNumber: "028",
  orderStatus: "WAITING" as const,
  paymentStatus: "PAID" as const,
  totalAmount: 6500,
  items: [
    {
      menuName: "아이스 아메리카노",
      quantity: 2,
      unitPrice: 3000,
      subtotal: 6000,
      options: [{ label: "샷 추가" }],
    },
  ],
};

describe("order tracking API client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("requests order list and detail using same-origin cookies without exposing a token", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { orders: [statusOrder] } }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ data: statusOrder }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const list = await getMyOrders();
    const detail = await getOrderStatus("order/123");

    expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/orders", {
      credentials: "same-origin",
      cache: "no-store",
    });
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/orders/order%2F123", {
      credentials: "same-origin",
      cache: "no-store",
    });
    expect(list.ok && list.data.orders[0]?.orderNumber).toBe("028");
    expect(detail.ok && detail.data.items[0]?.options).toEqual(["샷 추가"]);
  });

  it("sends cancellation with the documented empty body and mutation headers", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ data: { orderStatus: "CANCELLING", paymentStatus: "PAID" } }),
          { status: 202 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await cancelOrder("order-123");

    expect(fetchMock).toHaveBeenCalledWith("/api/orders/order-123/cancel", {
      credentials: "same-origin",
      cache: "no-store",
      method: "POST",
      headers: { "Content-Type": "application/json", "x-coffee-king": "1" },
      body: "{}",
    });
    expect(result.ok && result.data.orderStatus).toBe("CANCELLING");
  });

  it("keeps an unimplemented order API as an error instead of inventing a state", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: "NOT_IMPLEMENTED", message: "P0-10" } }), {
          status: 501,
        }),
      ),
    );

    const result = await getOrderStatus("order-123");

    expect(result).toEqual({ ok: false, error: { code: "NOT_IMPLEMENTED", message: "P0-10" } });
  });

  it("allows cancellation only for paid orders that are waiting", () => {
    expect(canCancelOrder(statusOrder)).toBe(true);
    expect(canCancelOrder({ ...statusOrder, orderStatus: "PREPARING" })).toBe(false);
    expect(canCancelOrder({ ...statusOrder, paymentStatus: "REFUNDED" })).toBe(false);
  });

  it("classifies token and ownership errors as terminal for polling", () => {
    expect(isOrderAccessError("TOKEN_EXPIRED")).toBe(true);
    expect(isOrderAccessError("NOT_FOUND")).toBe(true);
    expect(isOrderAccessError("UNAUTHENTICATED")).toBe(true);
    expect(isOrderAccessError("FORBIDDEN")).toBe(true);
    expect(isOrderAccessError("INTERNAL_ERROR")).toBe(false);
  });

  it("announces only a transition into READY once", () => {
    expect(isReadyTransition("PREPARING", "READY", false)).toBe(true);
    expect(isReadyTransition(null, "READY", false)).toBe(false);
    expect(isReadyTransition("READY", "READY", false)).toBe(false);
    expect(isReadyTransition("PREPARING", "READY", true)).toBe(false);
  });
});
