import { getMenuUnitPrice, isMenuSelectionValid } from "@/modules/menu";
import type { MenuItem, SelectedOptions } from "@/modules/menu";
import type { CartEntry } from "../domain/cart";

export function describeCart(items: readonly CartEntry[], menus: readonly MenuItem[]) {
  return items.map((entry) => {
    const menu = menus.find((item) => item.id === entry.menuId);
    const selections: SelectedOptions = menu
      ? Object.fromEntries(
          menu.optionGroups.map((group) => [
            group.id,
            group.options
              .filter((option) => entry.optionIds.includes(option.id))
              .map((option) => option.id),
          ]),
        )
      : {};
    const knownIds =
      menu?.optionGroups.flatMap((group) => group.options.map((option) => option.id)) ?? [];
    const invalid =
      !menu ||
      !isMenuSelectionValid(menu, selections) ||
      entry.optionIds.some((id) => !knownIds.includes(id));
    const options =
      menu?.optionGroups.flatMap((group) =>
        group.options
          .filter((option) => entry.optionIds.includes(option.id))
          .map((option) => ({ ...option, group: group.title })),
      ) ?? [];
    const unitPrice = !invalid && menu ? getMenuUnitPrice(menu, selections) : 0;
    return { entry, menu, options, invalid, unitPrice, subtotal: unitPrice * entry.quantity };
  });
}

export const priceLabel = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;
