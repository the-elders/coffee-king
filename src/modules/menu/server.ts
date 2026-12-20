import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/shared/server/supabase/adminClient";
import type { Database } from "@/shared/server/supabase/database.types";
import { mapMenuRows, type MenuOptionRow, type MenuRow } from "./domain/menuList";

export async function getMenuList() {
  const client = getSupabaseAdminClient() as SupabaseClient<Database>;
  const { data: menuRows, error: menuError } = await client
    .from("menus")
    .select("menu_id, name, description, price, image_url, is_sold_out")
    .order("created_at", { ascending: true })
    .order("menu_id", { ascending: true });
  if (menuError) throw menuError;

  const { data: linkRows, error: linkError } = await client
    .from("menu_option_links")
    .select("menu_id, option_id")
    .order("menu_id", { ascending: true })
    .order("option_id", { ascending: true });
  if (linkError) throw linkError;

  const optionIds = [...new Set((linkRows ?? []).map((link) => link.option_id))];
  let optionRows: MenuOptionRow[] = [];
  if (optionIds.length > 0) {
    const { data, error } = await client
      .from("menu_options")
      .select("option_id, group_id, group_title, selection, label, price")
      .in("option_id", optionIds);
    if (error) throw error;
    optionRows = (data ?? []) as MenuOptionRow[];
  }

  return mapMenuRows((menuRows ?? []) as MenuRow[], linkRows ?? [], optionRows);
}
