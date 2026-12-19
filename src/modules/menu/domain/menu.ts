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

export type SelectedOptions = Readonly<Record<string, readonly string[]>>;

export const MAX_MENU_QUANTITY = 20;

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
