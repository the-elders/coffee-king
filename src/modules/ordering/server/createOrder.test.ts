import { describe, expect, it, vi } from "vitest";
import type { CreateOrderRequest } from "../domain/order";
import type { CatalogReader, ServerCatalogMenu } from "./catalog";
import { createOrder, type CreateOrderDeps, type PersistResult } from "./createOrder";

const AMERICANO: ServerCatalogMenu = {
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
};

function fakeCatalog(menus: ServerCatalogMenu[]): CatalogReader {
  return { read: vi.fn(async () => menus) };
}

function fakeDeps(overrides: Partial<CreateOrderDeps> = {}): CreateOrderDeps {
  return {
    catalog: fakeCatalog([AMERICANO]),
    persist: vi.fn(async () => ({ outcome: "created", amount: 0 }) as PersistResult),
    generateOrderId: () => "order-1",
    generateToken: () => "token-1",
    hashToken: (raw: string) => `hash-${raw}`,
    now: () => new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

const REQUEST: CreateOrderRequest = {
  items: [{ menuId: "americano-hot", quantity: 2, optionIds: ["shot-one"] }],
};

describe("createOrder happy path", () => {
  it("builds the exact persist snapshot, calls persist with a 24h expiry, and returns token+amount", async () => {
    const persist = vi.fn(async () => ({ outcome: "created", amount: 5000 }) as PersistResult);
    const deps = fakeDeps({ persist });
    const result = await createOrder(REQUEST, deps);
    expect(result).toEqual({ ok: true, orderId: "order-1", amount: 5000, token: "token-1" });
    expect(persist).toHaveBeenCalledWith({
      orderId: "order-1",
      amount: 5000,
      items: [
        {
          menu_ref: "americano-hot",
          menu_name: "아메리카노",
          base_unit_price: 2000,
          option_unit_price: 500,
          unit_price: 2500,
          quantity: 2,
          subtotal: 5000,
          options: [{ option_id: "shot-one", label: "1샷", price: 500 }],
        },
      ],
      tokenHash: "hash-token-1",
      expiresAt: "2026-01-02T00:00:00.000Z",
    });
  });
});

describe("createOrder calculateTotals failure passthrough", () => {
  it("empty items -> EMPTY_ORDER", async () => {
    const deps = fakeDeps();
    const result = await createOrder({ items: [] } as unknown as CreateOrderRequest, deps);
    expect(result).toEqual({ ok: false, code: "EMPTY_ORDER", message: undefined });
  });

  it("unknown menu -> MENU_NOT_FOUND", async () => {
    const deps = fakeDeps({ catalog: fakeCatalog([]) });
    const result = await createOrder(REQUEST, deps);
    expect(result).toEqual({ ok: false, code: "MENU_NOT_FOUND", message: undefined });
  });

  it("missing required single-group selection -> INVALID_OPTION", async () => {
    const deps = fakeDeps();
    const result = await createOrder(
      { items: [{ menuId: "americano-hot", quantity: 1, optionIds: [] }] },
      deps,
    );
    expect(result).toEqual({ ok: false, code: "INVALID_OPTION", message: undefined });
  });

  it("sold-out menu -> MENU_SOLD_OUT with message=menuId", async () => {
    const deps = fakeDeps({ catalog: fakeCatalog([{ ...AMERICANO, soldOut: true }]) });
    const result = await createOrder(
      { items: [{ menuId: "americano-hot", quantity: 1, optionIds: ["shot-none"] }] },
      deps,
    );
    expect(result).toEqual({ ok: false, code: "MENU_SOLD_OUT", message: "americano-hot" });
  });
});

describe("createOrder persist failure passthrough", () => {
  it.each(["conflict", "invalid"] as const)(
    "persist outcome %s -> INTERNAL_ERROR",
    async (outcome) => {
      const persist = vi.fn(async () => ({ outcome }) as PersistResult);
      const deps = fakeDeps({ persist });
      const result = await createOrder(REQUEST, deps);
      expect(result).toEqual({ ok: false, code: "INTERNAL_ERROR" });
    },
  );
});
