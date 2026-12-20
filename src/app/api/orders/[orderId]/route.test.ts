import { beforeEach, describe, expect, it, vi } from "vitest";
import { getOrderStatus } from "@/modules/ordering/server";
import type { OrderStatusRecord } from "@/modules/ordering/server";
import { GET } from "./route";

vi.mock("@/modules/ordering/server", () => ({ getOrderStatus: vi.fn() }));

const order: OrderStatusRecord = {
  orderId: "ck-order-1",
  paymentStatus: "PAID",
  orderStatus: "WAITING",
  displayNo: 23,
  totalAmount: 5000,
  createdAt: "2026-12-20T10:00:00.000Z",
  estimatedReadyAt: "2026-12-20T10:15:00.000Z",
  items: [
    { menuName: "아메리카노 (HOT)", quantity: 2, unitPrice: 2500, subtotal: 5000, options: [] },
  ],
};
const context = { params: Promise.resolve({ orderId: "ck-order-1" }) };
const request = new Request("http://localhost:3000/api/orders/ck-order-1", {
  headers: { Cookie: "__Secure-ck_guest_ck-order-1=guest-token" },
});

beforeEach(() => vi.clearAllMocks());

describe("GET /api/orders/[orderId] (요구사항 P0-10)", () => {
  it("returns the authorized order state in the API envelope", async () => {
    vi.mocked(getOrderStatus).mockResolvedValue({ ok: true, data: order });

    const response = await GET(request, context);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: order });
    expect(getOrderStatus).toHaveBeenCalledWith(
      "ck-order-1",
      "__Secure-ck_guest_ck-order-1=guest-token",
    );
  });

  it("maps missing or foreign guest credentials to NOT_FOUND", async () => {
    vi.mocked(getOrderStatus).mockResolvedValue({ ok: false, error: { code: "NOT_FOUND" } });

    const response = await GET(request, context);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: { code: "NOT_FOUND" } });
  });

  it("maps a matching expired guest credential to TOKEN_EXPIRED", async () => {
    vi.mocked(getOrderStatus).mockResolvedValue({ ok: false, error: { code: "TOKEN_EXPIRED" } });

    const response = await GET(request, context);

    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({ error: { code: "TOKEN_EXPIRED" } });
  });
});
