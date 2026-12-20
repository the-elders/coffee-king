import { z } from "zod";

export type MenuOptionSelection = "single" | "multiple";

export interface MenuOption {
  id: string;
  label: string;
  price: number;
}

export interface MenuOptionGroup {
  id: string;
  title: string;
  selection: MenuOptionSelection;
  options: readonly MenuOption[];
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string | null;
  soldOut: boolean;
  optionGroups: readonly MenuOptionGroup[];
}

export type MenuLoadState = "loading" | "empty" | "error" | "success";

export const menuListResponseSchema = z
  .object({
    menus: z.array(
      z
        .object({
          id: z.string().min(1),
          name: z.string(),
          description: z.string(),
          price: z.number().int().positive(),
          imageUrl: z.string().nullable(),
          soldOut: z.boolean(),
          optionGroups: z.array(
            z.object({
              id: z.string().min(1),
              title: z.string(),
              selection: z.enum(["single", "multiple"]),
              options: z.array(
                z.object({
                  id: z.string().min(1),
                  label: z.string(),
                  price: z.number().int().nonnegative(),
                }),
              ),
            }),
          ),
        })
        .strict(),
    ),
  })
  .strict();

export type MenuListResponse = z.infer<typeof menuListResponseSchema>;

export type SelectedOptions = Readonly<Record<string, readonly string[]>>;

export const MAX_MENU_QUANTITY = 20;

export function isMenuSelectionValid(menu: MenuItem, selections: SelectedOptions): boolean {
  if (Object.keys(selections).some((id) => !menu.optionGroups.some((group) => group.id === id)))
    return false;
  return menu.optionGroups.every((group) => {
    const ids = selections[group.id] ?? [];
    return (
      (group.selection !== "single" || ids.length === 1) &&
      new Set(ids).size === ids.length &&
      ids.every((id) => group.options.some((option) => option.id === id))
    );
  });
}

export function getDefaultOptionSelections(menu: MenuItem): SelectedOptions {
  return Object.fromEntries(
    menu.optionGroups.map((group) => [
      group.id,
      group.selection === "single" && group.options[0] ? [group.options[0].id] : [],
    ]),
  );
}

export function getMenuUnitPrice(menu: MenuItem, selections: SelectedOptions): number {
  const selectedOptionIds = new Set(Object.values(selections).flat());
  const optionTotal = menu.optionGroups
    .flatMap((group) => group.options)
    .filter((option) => selectedOptionIds.has(option.id))
    .reduce((total, option) => total + option.price, 0);

  return menu.price + optionTotal;
}

export function calculateMenuTotal(
  menu: MenuItem,
  selections: SelectedOptions,
  quantity: number,
): number {
  return getMenuUnitPrice(menu, selections) * quantity;
}
