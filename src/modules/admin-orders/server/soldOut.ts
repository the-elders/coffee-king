/**
 * 관리자 메뉴 목록 조회·품절 전환 서버 로직(P0-16, docs/04-api-contract.md).
 */
import "server-only";
import { AppException } from "@/shared/domain/appException";
import type { Result } from "@/shared/domain/result";
import { getSupabaseAdminClient } from "@/shared/server/supabase/adminClient";
import type { SetSoldOutRequest, SetSoldOutResponse } from "../domain/soldOut";

export interface RawAdminMenuRow {
  menu_id: string;
  name: string;
  description: string;
  price: number;
  image_url: string | null;
  is_sold_out: boolean;
}

export interface AdminMenuListItem {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  soldOut: boolean;
}

export interface AdminMenuListPayload {
  menus: AdminMenuListItem[];
}

export interface AdminMenuDeps {
  listMenus(): Promise<RawAdminMenuRow[]>;
  updateSoldOut(
    menuId: string,
    soldOut: boolean,
  ): Promise<{ menu_id: string; is_sold_out: boolean } | null>;
}

export function createAdminMenuDeps(): AdminMenuDeps {
  return {
    async listMenus() {
      const adminClient = getSupabaseAdminClient();
      const { data, error } = await adminClient
        .from("menus")
        .select("menu_id, name, description, price, image_url, is_sold_out")
        .order("created_at", { ascending: true })
        .order("menu_id", { ascending: true });
      if (error) {
        throw new AppException("INTERNAL_ERROR", undefined, {
          cause: new Error(error.code ?? "admin_menu_read_failed"),
        });
      }
      return (data ?? []) as RawAdminMenuRow[];
    },

    async updateSoldOut(menuId, soldOut) {
      const adminClient = getSupabaseAdminClient();
      const { data, error } = await adminClient
        .from("menus")
        .update({ is_sold_out: soldOut })
        .eq("menu_id", menuId)
        .select("menu_id, is_sold_out")
        .maybeSingle();
      if (error) {
        throw new AppException("INTERNAL_ERROR", undefined, {
          cause: new Error(error.code ?? "admin_menu_update_failed"),
        });
      }
      return (data as { menu_id: string; is_sold_out: boolean } | null) ?? null;
    },
  };
}

export async function getAdminMenuList(deps: AdminMenuDeps): Promise<AdminMenuListPayload> {
  const rows = await deps.listMenus();
  return {
    menus: rows.map((row) => ({
      id: row.menu_id,
      name: row.name,
      description: row.description,
      price: row.price,
      imageUrl: row.image_url,
      soldOut: row.is_sold_out,
    })),
  };
}

export async function setAdminMenuSoldOut(
  menuId: string,
  request: SetSoldOutRequest,
  deps: AdminMenuDeps,
): Promise<Result<SetSoldOutResponse>> {
  const updated = await deps.updateSoldOut(menuId, request.soldOut);
  if (!updated) {
    return { ok: false, error: { code: "MENU_NOT_FOUND" } };
  }
  return {
    ok: true,
    data: {
      id: updated.menu_id,
      soldOut: updated.is_sold_out,
    },
  };
}
