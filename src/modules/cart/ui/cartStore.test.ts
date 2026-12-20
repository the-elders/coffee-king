import { describe, expect, it, vi } from "vitest";
import { createCartStore } from "./cartStore";
import type { CartEntry } from "../domain/cart";

function createMemoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

const item: CartEntry = { menuId: "americano-ice", optionIds: ["shot-none"], quantity: 1 };

describe("cart store", () => {
  it("persists cart items and restores them in another store", () => {
    const storage = createMemoryStorage();
    const first = createCartStore("cart", () => storage);
    first.load();

    expect(first.add(item)).toBe(true);

    const second = createCartStore("cart", () => storage);
    second.load();
    expect(second.getSnapshot().items).toEqual([item]);
  });

  it("keeps items after a failed checkout", async () => {
    const store = createCartStore("cart", createMemoryStorage);
    store.load();
    store.add(item);

    await store.checkout(async () => ({ ok: false, reason: "failed" }));

    expect(store.getSnapshot().items).toEqual([item]);
    expect(store.getSnapshot().checkoutResult).toEqual({ ok: false, reason: "failed" });
    expect(store.getSnapshot().submitting).toBe(false);
  });

  it("prevents a duplicate checkout while the first request is pending", async () => {
    const storage = createMemoryStorage();
    const store = createCartStore("cart", () => storage);
    store.load();
    store.add(item);
    let resolveRequest:
      ((result: { ok: true; orderId: string; amount: number }) => void) | undefined;
    const request = vi.fn(
      () =>
        new Promise<{ ok: true; orderId: string; amount: number }>((resolve) => {
          resolveRequest = resolve;
        }),
    );

    const first = store.checkout(request);
    const second = store.checkout(request);

    expect(request).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().submitting).toBe(true);
    resolveRequest?.({ ok: true, orderId: "order-123", amount: 4500 });
    await first;
    await second;
    expect(store.getSnapshot().submitted).toBe(true);
  });
});
