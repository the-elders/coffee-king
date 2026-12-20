import { afterEach, describe, expect, it, vi } from "vitest";

const { getMenuList } = vi.hoisted(() => ({ getMenuList: vi.fn() }));

vi.mock("@/modules/menu/server", () => ({ getMenuList }));

import { GET } from "./route";

afterEach(() => getMenuList.mockReset());

describe("GET /api/menu (P0-01)", () => {
  it("returns the Supabase menu payload in the standard no-store envelope", async () => {
    const payload = {
      menus: [
        {
          id: "americano-ice",
          name: "Iced Americano",
          description: "Coffee",
          price: 2000,
          imageUrl: null,
          soldOut: false,
          optionGroups: [
            {
              id: "americano-ice-shot",
              title: "Extra shot",
              selection: "single",
              options: [{ id: "americano-ice-shot-none", label: "None", price: 0 }],
            },
          ],
        },
      ],
    };
    getMenuList.mockResolvedValue(payload);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ data: payload });
    expect(getMenuList).toHaveBeenCalledOnce();
  });

  it("returns an API error when the menu query fails", async () => {
    getMenuList.mockRejectedValue(new Error("database unavailable"));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await GET();

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: { code: "INTERNAL_ERROR" } });
    log.mockRestore();
  });
});
