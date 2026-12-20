import type { MenuListResponse } from "./menu";

export interface MenuRow {
  menu_id: string;
  name: string;
  description: string;
  price: number;
  image_url: string | null;
  is_sold_out: boolean;
}

export interface MenuOptionLinkRow {
  menu_id: string;
  option_id: string;
}

export interface MenuOptionRow {
  option_id: string;
  group_id: string;
  group_title: string;
  selection: string;
  label: string;
  price: number;
}

export function mapMenuRows(
  menuRows: readonly MenuRow[],
  linkRows: readonly MenuOptionLinkRow[],
  optionRows: readonly MenuOptionRow[],
): MenuListResponse {
  const optionsById = new Map(optionRows.map((option) => [option.option_id, option]));
  const linksByMenuId = new Map<string, string[]>();
  for (const link of linkRows) {
    const optionIds = linksByMenuId.get(link.menu_id) ?? [];
    optionIds.push(link.option_id);
    linksByMenuId.set(link.menu_id, optionIds);
  }

  return {
    menus: menuRows.map((menu) => {
      const groups = new Map<
        string,
        {
          id: string;
          title: string;
          selection: "single" | "multiple";
          options: { id: string; label: string; price: number }[];
        }
      >();
      for (const optionId of linksByMenuId.get(menu.menu_id) ?? []) {
        const option = optionsById.get(optionId);
        if (!option) throw new Error(`Linked menu option is missing: ${optionId}`);
        if (option.selection !== "single" && option.selection !== "multiple") {
          throw new Error(`Unsupported menu option selection: ${optionId}`);
        }
        const group = groups.get(option.group_id) ?? {
          id: option.group_id,
          title: option.group_title,
          selection: option.selection,
          options: [],
        };
        if (group.title !== option.group_title || group.selection !== option.selection) {
          throw new Error(`Menu option group is inconsistent: ${option.group_id}`);
        }
        group.options.push({ id: option.option_id, label: option.label, price: option.price });
        groups.set(option.group_id, group);
      }

      return {
        id: menu.menu_id,
        name: menu.name,
        description: menu.description,
        price: menu.price,
        imageUrl: menu.image_url,
        soldOut: menu.is_sold_out,
        optionGroups: [...groups.values()],
      };
    }),
  };
}
