import { describe, expect, it } from "vitest";
import { menuFixture } from "./menuFixture";
import { mapMenuRows } from "./menuList";

describe("mapMenuRows (P0-01)", () => {
  it("maps seeded IDs, prices, sold-out state, images and option groups to the customer contract", () => {
    const result = mapMenuRows(
      [
        {
          menu_id: "americano-ice",
          name: "Iced Americano",
          description: "Cold coffee",
          price: 2000,
          image_url: "/images/americano-ice.png",
          is_sold_out: false,
        },
        {
          menu_id: "matcha-latte",
          name: "Matcha Latte",
          description: "Matcha and milk",
          price: 3500,
          image_url: null,
          is_sold_out: true,
        },
      ],
      [
        { menu_id: "americano-ice", option_id: "americano-ice-shot-none" },
        { menu_id: "americano-ice", option_id: "americano-ice-shot-one" },
      ],
      [
        {
          option_id: "americano-ice-shot-none",
          group_id: "americano-ice-shot",
          group_title: "Extra shot",
          selection: "single",
          label: "None",
          price: 0,
        },
        {
          option_id: "americano-ice-shot-one",
          group_id: "americano-ice-shot",
          group_title: "Extra shot",
          selection: "single",
          label: "One",
          price: 500,
        },
      ],
    );

    expect(result.menus).toMatchObject([
      {
        id: "americano-ice",
        price: 2000,
        imageUrl: "/images/americano-ice.png",
        soldOut: false,
        optionGroups: [
          {
            id: "americano-ice-shot",
            options: [
              { id: "americano-ice-shot-none", price: 0 },
              { id: "americano-ice-shot-one", price: 500 },
            ],
          },
        ],
      },
      { id: "matcha-latte", price: 3500, imageUrl: null, soldOut: true, optionGroups: [] },
    ]);

    const fixtureMenu = menuFixture.find((menu) => menu.id === "americano-ice");
    expect(result.menus[0]?.id).toBe(fixtureMenu?.id);
    expect(result.menus[0]?.price).toBe(fixtureMenu?.price);
    expect(result.menus[0]?.optionGroups[0]?.options.map((option) => option.id)).toEqual(
      fixtureMenu?.optionGroups[0]?.options.map((option) => option.id),
    );
  });

  it("fails the API response mapping if a linked option is missing", () => {
    expect(() =>
      mapMenuRows(
        [
          {
            menu_id: "americano-ice",
            name: "Iced Americano",
            description: "Cold coffee",
            price: 2000,
            image_url: null,
            is_sold_out: false,
          },
        ],
        [{ menu_id: "americano-ice", option_id: "missing-option" }],
        [],
      ),
    ).toThrow("Linked menu option is missing");
  });
});
