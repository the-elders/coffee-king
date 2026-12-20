import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { verifyGuestOrderAccess, type OrderAccessDb } from "./orderAccess";

function fakeDb(found: boolean): OrderAccessDb & { hasValidGuestToken: ReturnType<typeof vi.fn> } {
  return { hasValidGuestToken: vi.fn(async () => found) };
}

describe("verifyGuestOrderAccess", () => {
  it("missing cookie header -> false without querying the db", async () => {
    const db = fakeDb(true);
    const result = await verifyGuestOrderAccess(null, "order-1", db);
    expect(result).toBe(false);
    expect(db.hasValidGuestToken).not.toHaveBeenCalled();
  });

  it("cookie header present but the guest-order cookie is absent -> false", async () => {
    const db = fakeDb(true);
    const result = await verifyGuestOrderAccess("other=value", "order-1", db);
    expect(result).toBe(false);
    expect(db.hasValidGuestToken).not.toHaveBeenCalled();
  });

  it("wrong-name cookie (another order's guest cookie) -> false", async () => {
    const db = fakeDb(true);
    const result = await verifyGuestOrderAccess(
      "__Secure-ck_guest_order-2=tok-value",
      "order-1",
      db,
    );
    expect(result).toBe(false);
    expect(db.hasValidGuestToken).not.toHaveBeenCalled();
  });

  it("valid cookie, db reports an unexpired matching row -> true, hashes the cookie value", async () => {
    const db = fakeDb(true);
    const result = await verifyGuestOrderAccess(
      "__Secure-ck_guest_order-1=tok-value",
      "order-1",
      db,
    );
    expect(result).toBe(true);
    const expectedHash = createHash("sha256").update("tok-value").digest("hex");
    expect(db.hasValidGuestToken).toHaveBeenCalledWith("order-1", expectedHash);
  });

  it("valid cookie but db reports no row (expired or foreign token) -> false", async () => {
    const db = fakeDb(false);
    const result = await verifyGuestOrderAccess(
      "__Secure-ck_guest_order-1=tok-value",
      "order-1",
      db,
    );
    expect(result).toBe(false);
  });

  it("parses the target cookie out of a multi-cookie header", async () => {
    const db = fakeDb(true);
    const result = await verifyGuestOrderAccess(
      "a=1; __Secure-ck_guest_order-1=tok-value; b=2",
      "order-1",
      db,
    );
    expect(result).toBe(true);
  });
});
