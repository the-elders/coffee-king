import { describe, expect, it } from "vitest";
import { calculateTotals, type OrderCatalogMenuItem } from "./order";

const americanoHot: OrderCatalogMenuItem = {
  id: "americano-hot",
  price: 2000,
  soldOut: false,
  optionGroups: [
    {
      id: "americano-hot-shot",
      selection: "single",
      options: [
        { id: "americano-hot-shot-none", price: 0 },
        { id: "americano-hot-shot-one", price: 500 },
      ],
    },
  ],
};

const catalog = new Map<string, OrderCatalogMenuItem>([["americano-hot", americanoHot]]);

describe("calculateTotals", () => {
  it("returns EMPTY_ORDER for an empty item list", () => {
    const result = calculateTotals(catalog, []);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("EMPTY_ORDER");
  });

  it("returns MENU_NOT_FOUND for an unknown menu id", () => {
    const result = calculateTotals(catalog, [
      { menuId: "not-a-real-menu", quantity: 1, optionIds: [] },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("MENU_NOT_FOUND");
  });

  it("returns MENU_NOT_FOUND for an inherited-property id like toString", () => {
    const result = calculateTotals(catalog, [{ menuId: "toString", quantity: 1, optionIds: [] }]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("MENU_NOT_FOUND");
  });

  it("returns INVALID_OPTION for a missing required selection", () => {
    const result = calculateTotals(catalog, [
      { menuId: "americano-hot", quantity: 1, optionIds: [] },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("INVALID_OPTION");
  });

  it("prefers MENU_NOT_FOUND when the missing menu comes first", () => {
    const result = calculateTotals(catalog, [
      { menuId: "not-a-real-menu", quantity: 1, optionIds: [] },
      { menuId: "americano-hot", quantity: 1, optionIds: [] },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("MENU_NOT_FOUND");
  });

  it("prefers MENU_NOT_FOUND when the invalid selection comes first", () => {
    const result = calculateTotals(catalog, [
      { menuId: "americano-hot", quantity: 1, optionIds: [] },
      { menuId: "not-a-real-menu", quantity: 1, optionIds: [] },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("MENU_NOT_FOUND");
  });

  it("returns MENU_SOLD_OUT with only the menu id as message", () => {
    const soldOutCatalog = new Map<string, OrderCatalogMenuItem>([
      ["matcha-latte", { id: "matcha-latte", price: 3500, soldOut: true, optionGroups: [] }],
    ]);
    const result = calculateTotals(soldOutCatalog, [
      { menuId: "matcha-latte", quantity: 1, optionIds: [] },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("MENU_SOLD_OUT");
      expect(result.error.message).toBe("matcha-latte");
    }
  });

  it("does not let a sold-out valid line mask another line's INVALID_OPTION", () => {
    const mixedCatalog = new Map<string, OrderCatalogMenuItem>([
      ["matcha-latte", { id: "matcha-latte", price: 3500, soldOut: true, optionGroups: [] }],
      ["americano-hot", americanoHot],
    ]);
    const result = calculateTotals(mixedCatalog, [
      { menuId: "matcha-latte", quantity: 1, optionIds: [] },
      { menuId: "americano-hot", quantity: 1, optionIds: [] },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("INVALID_OPTION");
  });

  it("computes unit price, line total, and order total with an option surcharge", () => {
    const result = calculateTotals(catalog, [
      { menuId: "americano-hot", quantity: 2, optionIds: ["americano-hot-shot-one"] },
    ]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.items).toEqual([
        {
          menuId: "americano-hot",
          quantity: 2,
          optionIds: ["americano-hot-shot-one"],
          unitPrice: 2500,
          lineTotal: 5000,
        },
      ]);
      expect(result.data.amount).toBe(5000);
    }
  });

  it("returns INTERNAL_ERROR with no message when a safe menu price with quantity 2 causes an unsafe line total", () => {
    const unsafeCatalog = new Map<string, OrderCatalogMenuItem>([
      ["americano-hot", { ...americanoHot, price: Number.MAX_SAFE_INTEGER }],
    ]);
    const result = calculateTotals(unsafeCatalog, [
      { menuId: "americano-hot", quantity: 2, optionIds: ["americano-hot-shot-none"] },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("INTERNAL_ERROR");
      expect(result.error.message).toBeUndefined();
    }
  });

  it("returns INTERNAL_ERROR for a negative option price", () => {
    const badCatalog = new Map<string, OrderCatalogMenuItem>([
      [
        "americano-hot",
        {
          ...americanoHot,
          optionGroups: [
            {
              id: "americano-hot-shot",
              selection: "single",
              options: [{ id: "americano-hot-shot-none", price: -1 }],
            },
          ],
        },
      ],
    ]);
    const result = calculateTotals(badCatalog, [
      { menuId: "americano-hot", quantity: 1, optionIds: ["americano-hot-shot-none"] },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("INTERNAL_ERROR");
  });

  it("copies optionIds rather than sharing the caller's array reference", () => {
    const callerOptionIds = ["americano-hot-shot-one"];
    const result = calculateTotals(catalog, [
      { menuId: "americano-hot", quantity: 1, optionIds: callerOptionIds },
    ]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.items[0]!.optionIds).toEqual(callerOptionIds);
      expect(result.data.items[0]!.optionIds).not.toBe(callerOptionIds);
      callerOptionIds.push("mutated");
      expect(result.data.items[0]!.optionIds).toEqual(["americano-hot-shot-one"]);
    }
  });

  describe("arithmetic safety contract", () => {
    const unsafeMenuPrice: OrderCatalogMenuItem = {
      id: "unsafe-menu-price",
      price: Number.MAX_SAFE_INTEGER + 1,
      soldOut: false,
      optionGroups: [],
    };

    const unsafeOptionPrice: OrderCatalogMenuItem = {
      id: "unsafe-option-price",
      price: 2000,
      soldOut: false,
      optionGroups: [
        {
          id: "unsafe-option-price-group",
          selection: "single",
          options: [{ id: "unsafe-option-price-opt", price: Number.MAX_SAFE_INTEGER + 1 }],
        },
      ],
    };

    const unsafeOptionSum: OrderCatalogMenuItem = {
      id: "unsafe-option-sum",
      price: 1000,
      soldOut: false,
      optionGroups: [
        {
          id: "unsafe-option-sum-group",
          selection: "multiple",
          options: [
            { id: "unsafe-option-sum-a", price: 5_000_000_000_000_000 },
            { id: "unsafe-option-sum-b", price: 5_000_000_000_000_000 },
          ],
        },
      ],
    };

    const unsafeUnitPrice: OrderCatalogMenuItem = {
      id: "unsafe-unit-price",
      price: Number.MAX_SAFE_INTEGER,
      soldOut: false,
      optionGroups: [
        {
          id: "unsafe-unit-price-group",
          selection: "single",
          options: [{ id: "unsafe-unit-price-opt", price: 1 }],
        },
      ],
    };

    const unsafeLineTotalMenu: OrderCatalogMenuItem = {
      id: "unsafe-line-total",
      price: 5_000_000_000_000_000,
      soldOut: false,
      optionGroups: [],
    };

    const unsafeOrderTotalMenuA: OrderCatalogMenuItem = {
      id: "unsafe-order-total-a",
      price: 5_000_000_000_000_000,
      soldOut: false,
      optionGroups: [],
    };
    const unsafeOrderTotalMenuB: OrderCatalogMenuItem = {
      id: "unsafe-order-total-b",
      price: 5_000_000_000_000_000,
      soldOut: false,
      optionGroups: [],
    };

    it.each([
      [
        "unsafe menu price with no options",
        new Map([[unsafeMenuPrice.id, unsafeMenuPrice]]),
        [{ menuId: unsafeMenuPrice.id, quantity: 1, optionIds: [] }],
      ],
      [
        "unsafe selected option price",
        new Map([[unsafeOptionPrice.id, unsafeOptionPrice]]),
        [
          {
            menuId: unsafeOptionPrice.id,
            quantity: 1,
            optionIds: ["unsafe-option-price-opt"],
          },
        ],
      ],
      [
        "two safe multiple-group option prices summing unsafe",
        new Map([[unsafeOptionSum.id, unsafeOptionSum]]),
        [
          {
            menuId: unsafeOptionSum.id,
            quantity: 1,
            optionIds: ["unsafe-option-sum-a", "unsafe-option-sum-b"],
          },
        ],
      ],
      [
        "safe menu price plus safe option price summing to unsafe unit price",
        new Map([[unsafeUnitPrice.id, unsafeUnitPrice]]),
        [
          {
            menuId: unsafeUnitPrice.id,
            quantity: 1,
            optionIds: ["unsafe-unit-price-opt"],
          },
        ],
      ],
      [
        "safe unit price times quantity producing unsafe line total",
        new Map([[unsafeLineTotalMenu.id, unsafeLineTotalMenu]]),
        [{ menuId: unsafeLineTotalMenu.id, quantity: 2, optionIds: [] }],
      ],
      [
        "two safe line totals summing to an unsafe order amount",
        new Map([
          [unsafeOrderTotalMenuA.id, unsafeOrderTotalMenuA],
          [unsafeOrderTotalMenuB.id, unsafeOrderTotalMenuB],
        ]),
        [
          { menuId: unsafeOrderTotalMenuA.id, quantity: 1, optionIds: [] },
          { menuId: unsafeOrderTotalMenuB.id, quantity: 1, optionIds: [] },
        ],
      ],
    ])("returns INTERNAL_ERROR with no message for %s", (_name, caseCatalog, items) => {
      const result = calculateTotals(
        caseCatalog as ReadonlyMap<string, OrderCatalogMenuItem>,
        items,
      );
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe("INTERNAL_ERROR");
        expect(result.error.message).toBeUndefined();
      }
    });
  });
});
