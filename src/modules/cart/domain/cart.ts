import { z } from "zod";

export const MAX_CART_ITEMS = 20;
export const MAX_CART_QUANTITY = 20;
const id = z.string().trim().min(1).max(128);
export const cartEntrySchema = z.object({
  menuId: id,
  optionIds: z
    .array(id)
    .max(40)
    .refine((ids) => new Set(ids).size === ids.length),
  quantity: z.number().int().min(1).max(MAX_CART_QUANTITY),
});
export type CartEntry = z.infer<typeof cartEntrySchema>;
export const cartKey = (entry: Pick<CartEntry, "menuId" | "optionIds">) =>
  JSON.stringify([entry.menuId, [...entry.optionIds].sort()]);

const storedCartSchema = z.object({
  version: z.literal(1),
  items: z
    .array(cartEntrySchema)
    .max(MAX_CART_ITEMS)
    .refine((items) => new Set(items.map(cartKey)).size === items.length),
});

export function readCart(value: string | null): { ok: true; items: CartEntry[] } | { ok: false } {
  if (value === null) return { ok: true, items: [] };
  try {
    const parsed = storedCartSchema.safeParse(JSON.parse(value));
    return parsed.success ? { ok: true, items: parsed.data.items } : { ok: false };
  } catch {
    return { ok: false };
  }
}

export function writeCart(items: readonly CartEntry[]): string {
  return JSON.stringify(storedCartSchema.parse({ version: 1, items }));
}

export function addCartEntry(items: readonly CartEntry[], input: CartEntry): CartEntry[] | null {
  const parsed = cartEntrySchema.safeParse(input);
  if (!parsed.success) return null;
  const entry = { ...parsed.data, optionIds: [...parsed.data.optionIds].sort() };
  const key = cartKey(entry);
  const existing = items.find((item) => cartKey(item) === key);
  if (existing) {
    if (existing.quantity + entry.quantity > MAX_CART_QUANTITY) return null;
    return items.map((item) =>
      cartKey(item) === key ? { ...item, quantity: item.quantity + entry.quantity } : item,
    );
  }
  return items.length < MAX_CART_ITEMS ? [...items, entry] : null;
}

export function changeCartQuantity(items: readonly CartEntry[], key: string, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_CART_QUANTITY) return null;
  return items.map((item) => (cartKey(item) === key ? { ...item, quantity } : item));
}
