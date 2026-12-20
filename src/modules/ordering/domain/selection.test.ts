import { describe, expect, it } from "vitest";
import { isCatalogSelectionValid, type OrderCatalogMenuItem } from "./order";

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
    {
      id: "americano-hot-toppings",
      selection: "multiple",
      options: [
        { id: "americano-hot-topping-a", price: 100 },
        { id: "americano-hot-topping-b", price: 200 },
      ],
    },
  ],
};

describe("isCatalogSelectionValid", () => {
  it("accepts a known option id belonging to a multiple group", () => {
    expect(
      isCatalogSelectionValid(americanoHot, ["americano-hot-shot-none", "americano-hot-topping-a"]),
    ).toBe(true);
  });

  it("rejects an unknown option id not belonging to any group", () => {
    expect(isCatalogSelectionValid(americanoHot, ["not-a-real-option"])).toBe(false);
  });

  it("accepts a multiple group with zero selected options", () => {
    const menu: OrderCatalogMenuItem = {
      id: "menu-multi",
      price: 1000,
      soldOut: false,
      optionGroups: [
        {
          id: "toppings",
          selection: "multiple",
          options: [
            { id: "topping-a", price: 100 },
            { id: "topping-b", price: 200 },
          ],
        },
      ],
    };
    expect(isCatalogSelectionValid(menu, [])).toBe(true);
  });

  it("requires exactly one choice in a single group", () => {
    expect(isCatalogSelectionValid(americanoHot, ["americano-hot-shot-none"])).toBe(true);
    expect(isCatalogSelectionValid(americanoHot, [])).toBe(false);
    expect(
      isCatalogSelectionValid(americanoHot, ["americano-hot-shot-none", "americano-hot-shot-one"]),
    ).toBe(false);
  });

  it("rejects a duplicated option id within a multiple group", () => {
    expect(
      isCatalogSelectionValid(americanoHot, [
        "americano-hot-shot-none",
        "americano-hot-topping-a",
        "americano-hot-topping-a",
      ]),
    ).toBe(false);
  });
});
