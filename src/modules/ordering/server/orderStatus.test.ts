import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { getOrderStatus, type OrderStatusDb, type OrderStatusRecord } from "./orderStatus";

const order: OrderStatusRecord = {
  orderId: "ck-order-1",
  paymentStatus: "PAID",
  orderStatus: "WAITING",
  displayNo: 23,
  totalAmount: 5000,
  createdAt: "2026-12-20T10:00:00.000Z",
  estimatedReadyAt: "2026-12-20T10:15:00.000Z",
  items: [
    {
      menuName: "아메리카노 (HOT)",
      quantity: 2,
      unitPrice: 2500,
      subtotal: 5000,
      options: [{ label: "1개", price: 500 }],
    },
  ],
};
const rawToken = "f".repeat(64);
const tokenHash = createHash("sha256").update(rawToken).digest("hex");

function fakeDb(overrides: Partial<OrderStatusDb> = {}): OrderStatusDb & {
  readOrder: ReturnType<typeof vi.fn>;
} {
  return {
    readGuestToken: vi.fn(async () => ({ tokenHash, expiresAt: "2026-12-21T10:00:00.000Z" })),
    readOrder: vi.fn(async () => order),
    ...overrides,
  } as OrderStatusDb & { readOrder: ReturnType<typeof vi.fn> };
}

describe("getOrderStatus", () => {
  it("returns the authorized order snapshot and its items", async () => {
    const db = fakeDb();
    const result = await getOrderStatus(
      "ck-order-1",
      `__Secure-ck_guest_ck-order-1=${rawToken}`,
      db,
      () => new Date("2026-12-20T12:00:00.000Z"),
    );

    expect(result).toEqual({ ok: true, data: order });
    expect(db.readGuestToken).toHaveBeenCalledWith("ck-order-1");
    expect(db.readOrder).toHaveBeenCalledWith("ck-order-1");
  });

  it("does not read order details without the guest cookie", async () => {
    const db = fakeDb();
    const result = await getOrderStatus("ck-order-1", null, db);

    expect(result).toEqual({ ok: false, error: { code: "NOT_FOUND" } });
    expect(db.readOrder).not.toHaveBeenCalled();
  });

  it("hides details when the cookie belongs to another token", async () => {
    const db = fakeDb();
    const result = await getOrderStatus(
      "ck-order-1",
      `__Secure-ck_guest_ck-order-1=${"a".repeat(64)}`,
      db,
    );

    expect(result).toEqual({ ok: false, error: { code: "NOT_FOUND" } });
    expect(db.readOrder).not.toHaveBeenCalled();
  });

  it("returns TOKEN_EXPIRED only when the matching token has expired", async () => {
    const db = fakeDb({
      readGuestToken: vi.fn(async () => ({ tokenHash, expiresAt: "2026-12-20T11:59:59.000Z" })),
    });
    const result = await getOrderStatus(
      "ck-order-1",
      `__Secure-ck_guest_ck-order-1=${rawToken}`,
      db,
      () => new Date("2026-12-20T12:00:00.000Z"),
    );

    expect(result).toEqual({ ok: false, error: { code: "TOKEN_EXPIRED" } });
    expect(db.readOrder).not.toHaveBeenCalled();
  });
});
