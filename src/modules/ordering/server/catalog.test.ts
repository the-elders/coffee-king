import { describe, expect, it } from "vitest";
import { toCatalogMap, type ServerCatalogMenu } from "./catalog";

describe("toCatalogMap", () => {
  it("groups a single option group's options together", () => {
    const menus: ServerCatalogMenu[] = [
      {
        id: "americano-hot",
        name: "아메리카노",
        price: 2000,
        soldOut: false,
        options: [
          {
            id: "shot-none",
            groupId: "shot",
            groupTitle: "샷 추가",
            selection: "single",
            label: "없음",
            price: 0,
          },
          {
            id: "shot-one",
            groupId: "shot",
            groupTitle: "샷 추가",
            selection: "single",
            label: "1샷",
            price: 500,
          },
        ],
      },
    ];
    const map = toCatalogMap(menus);
    expect(map.get("americano-hot")?.optionGroups).toEqual([
      {
        id: "shot",
        selection: "single",
        options: [
          { id: "shot-none", price: 0 },
          { id: "shot-one", price: 500 },
        ],
      },
    ]);
  });

  it("groups options from multiple groups separately", () => {
    const menus: ServerCatalogMenu[] = [
      {
        id: "latte",
        name: "라떼",
        price: 3500,
        soldOut: false,
        options: [
          {
            id: "shot-none",
            groupId: "shot",
            groupTitle: "샷 추가",
            selection: "single",
            label: "없음",
            price: 0,
          },
          {
            id: "syrup-vanilla",
            groupId: "syrup",
            groupTitle: "시럽",
            selection: "multiple",
            label: "바닐라",
            price: 300,
          },
        ],
      },
    ];
    const map = toCatalogMap(menus);
    expect(map.get("latte")?.optionGroups).toEqual([
      { id: "shot", selection: "single", options: [{ id: "shot-none", price: 0 }] },
      { id: "syrup", selection: "multiple", options: [{ id: "syrup-vanilla", price: 300 }] },
    ]);
  });

  it("passes through the sold-out flag and menu price with no options", () => {
    const menus: ServerCatalogMenu[] = [
      { id: "matcha-latte", name: "말차 라떼", price: 3800, soldOut: true, options: [] },
    ];
    const map = toCatalogMap(menus);
    expect(map.get("matcha-latte")).toEqual({
      id: "matcha-latte",
      price: 3800,
      soldOut: true,
      optionGroups: [],
    });
  });
});
