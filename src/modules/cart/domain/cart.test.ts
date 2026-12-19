import { describe, expect, it } from "vitest";
import {
  MAX_CART_ITEMS,
  MAX_CART_QUANTITY,
  addCartEntry,
  cartKey,
  changeCartQuantity,
  readCart,
  writeCart,
} from "./cart";
import type { CartEntry } from "./cart";

const entry = (menuId: string, optionIds: string[] = [], quantity = 1): CartEntry => ({
  menuId,
  optionIds,
  quantity,
});

describe("cart domain", () => {
  it("same menu and options merge regardless of option order", () => {
    const first = entry("americano-ice", ["cup-reusable", "shot-none"], 1);
    const second = entry("americano-ice", ["shot-none", "cup-reusable"], 2);

    expect(addCartEntry([first], second)).toEqual([
      { ...first, optionIds: ["cup-reusable", "shot-none"], quantity: 3 },
    ]);
  });

  it("rejects item and quantity limits", () => {
    const items = Array.from({ length: MAX_CART_ITEMS }, (_, index) => entry(`menu-${index}`));

    expect(addCartEntry(items, entry("new-menu"))).toBeNull();
    expect(
      addCartEntry([entry("americano-ice", [], MAX_CART_QUANTITY)], entry("americano-ice")),
    ).toBeNull();
    expect(changeCartQuantity(items, cartKey(items[0]!), 0)).toBeNull();
    expect(changeCartQuantity(items, cartKey(items[0]!), MAX_CART_QUANTITY + 1)).toBeNull();
  });

  it("round-trips valid storage data and rejects malformed data", () => {
    const items = [entry("americano-ice", ["shot-none"], 2)];

    expect(readCart(writeCart(items))).toEqual({ ok: true, items });
    expect(readCart("not-json")).toEqual({ ok: false });
    expect(
      readCart(JSON.stringify({ version: 1, items: [{ menuId: "", optionIds: [], quantity: 1 }] })),
    ).toEqual({
      ok: false,
    });
  });
});
