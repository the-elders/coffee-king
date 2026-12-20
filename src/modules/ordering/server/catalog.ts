/** DB 카탈로그 행을 calculateTotals가 쓰는 도메인 맵으로 바꾼다. */
import type { OrderCatalogMenuItem, OrderCatalogOptionGroup } from "../domain/order";

export interface ServerCatalogMenuOption {
  readonly id: string;
  readonly groupId: string;
  readonly groupTitle: string;
  readonly selection: "single" | "multiple";
  readonly label: string;
  readonly price: number;
}

export interface ServerCatalogMenu {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly soldOut: boolean;
  readonly options: readonly ServerCatalogMenuOption[];
}

export interface CatalogReader {
  read(menuIds: readonly string[]): Promise<ServerCatalogMenu[]>;
}

export function toCatalogMap(
  menus: readonly ServerCatalogMenu[],
): ReadonlyMap<string, OrderCatalogMenuItem> {
  const map = new Map<string, OrderCatalogMenuItem>();
  for (const menu of menus) {
    const groupsById = new Map<
      string,
      { id: string; selection: "single" | "multiple"; options: { id: string; price: number }[] }
    >();
    for (const option of menu.options) {
      const group = groupsById.get(option.groupId) ?? {
        id: option.groupId,
        selection: option.selection,
        options: [],
      };
      group.options.push({ id: option.id, price: option.price });
      groupsById.set(option.groupId, group);
    }
    const optionGroups: OrderCatalogOptionGroup[] = [...groupsById.values()];
    map.set(menu.id, { id: menu.id, price: menu.price, soldOut: menu.soldOut, optionGroups });
  }
  return map;
}
