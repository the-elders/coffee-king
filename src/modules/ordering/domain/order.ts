import { z } from "zod";
import type { Result } from "@/shared/domain/result";

const nonEmptyId = z.string().min(1);
const optionIds = z
  .array(nonEmptyId)
  .refine((ids) => new Set(ids).size === ids.length, { message: "duplicate option ids" });

export const createOrderRequestSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            menuId: nonEmptyId,
            quantity: z.number().int().min(1).max(20),
            optionIds,
          })
          .strict(),
      )
      .min(1)
      .max(20),
  })
  .strict();
export type CreateOrderRequest = z.infer<typeof createOrderRequestSchema>;

export const createOrderResponseSchema = z
  .object({
    orderId: nonEmptyId,
    amount: z.number().int().positive().safe(),
  })
  .strict();
export type CreateOrderResponse = z.infer<typeof createOrderResponseSchema>;

export interface OrderCatalogOption {
  readonly id: string;
  readonly price: number;
}

export interface OrderCatalogOptionGroup {
  readonly id: string;
  readonly selection: "single" | "multiple";
  readonly options: readonly OrderCatalogOption[];
}

export interface OrderCatalogMenuItem {
  readonly id: string;
  readonly price: number;
  readonly soldOut: boolean;
  readonly optionGroups: readonly OrderCatalogOptionGroup[];
}

export function isCatalogSelectionValid(
  menu: OrderCatalogMenuItem,
  optionIds: readonly string[],
): boolean {
  const allOptionIds = new Set(
    menu.optionGroups.flatMap((group) => group.options.map((option) => option.id)),
  );
  if (optionIds.some((id) => !allOptionIds.has(id))) return false;
  if (new Set(optionIds).size !== optionIds.length) return false;
  for (const group of menu.optionGroups) {
    if (group.selection !== "single") continue;
    const chosen = optionIds.filter((id) => group.options.some((option) => option.id === id));
    if (chosen.length !== 1) return false;
  }
  return true;
}

export interface OrderTotalLine {
  readonly menuId: string;
  readonly quantity: number;
  readonly optionIds: string[];
  readonly unitPrice: number;
  readonly lineTotal: number;
}

export interface OrderTotals {
  readonly items: OrderTotalLine[];
  readonly amount: number;
}

export interface OrderLineInput {
  readonly menuId: string;
  readonly quantity: number;
  readonly optionIds: readonly string[];
}

export function calculateTotals(
  catalog: ReadonlyMap<string, OrderCatalogMenuItem>,
  items: readonly OrderLineInput[],
): Result<OrderTotals> {
  if (items.length === 0) {
    return { ok: false, error: { code: "EMPTY_ORDER" } };
  }
  if (items.some((item) => !catalog.has(item.menuId))) {
    return { ok: false, error: { code: "MENU_NOT_FOUND" } };
  }
  for (const item of items) {
    if (!isCatalogSelectionValid(catalog.get(item.menuId)!, item.optionIds)) {
      return { ok: false, error: { code: "INVALID_OPTION" } };
    }
  }
  const soldOutItem = items.find((item) => catalog.get(item.menuId)!.soldOut);
  if (soldOutItem) {
    return { ok: false, error: { code: "MENU_SOLD_OUT", message: soldOutItem.menuId } };
  }
  const lines: OrderTotalLine[] = [];
  for (const item of items) {
    const menu = catalog.get(item.menuId)!;
    if (!Number.isSafeInteger(menu.price) || menu.price <= 0) {
      return { ok: false, error: { code: "INTERNAL_ERROR" } };
    }
    const selectedOptions = menu.optionGroups
      .flatMap((group) => group.options)
      .filter((option) => item.optionIds.includes(option.id));
    if (selectedOptions.some((option) => !Number.isSafeInteger(option.price) || option.price < 0)) {
      return { ok: false, error: { code: "INTERNAL_ERROR" } };
    }
    const optionTotal = selectedOptions.reduce((sum, option) => sum + option.price, 0);
    if (!Number.isSafeInteger(optionTotal)) {
      return { ok: false, error: { code: "INTERNAL_ERROR" } };
    }
    const unitPrice = menu.price + optionTotal;
    if (!Number.isSafeInteger(unitPrice)) {
      return { ok: false, error: { code: "INTERNAL_ERROR" } };
    }
    const lineTotal = unitPrice * item.quantity;
    if (!Number.isSafeInteger(lineTotal)) {
      return { ok: false, error: { code: "INTERNAL_ERROR" } };
    }
    lines.push({
      menuId: item.menuId,
      quantity: item.quantity,
      optionIds: [...item.optionIds],
      unitPrice,
      lineTotal,
    });
  }
  const amount = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  if (!Number.isSafeInteger(amount)) {
    return { ok: false, error: { code: "INTERNAL_ERROR" } };
  }
  return { ok: true, data: { items: lines, amount } };
}
