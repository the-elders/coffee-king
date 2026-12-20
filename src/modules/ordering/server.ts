/** ordering 모듈의 서버 전용 진입점. 클라이언트 안전 index.ts에서는 닿지 않는다. */
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdminClient } from "@/shared/server/supabase/adminClient";
import type { Database, Json } from "@/shared/server/supabase/database.types";
import { createOrderRequestSchema, type CreateOrderRequest } from "./domain/order";
import type { CatalogReader, ServerCatalogMenu } from "./server/catalog";
import {
  createOrder,
  type CreateOrderDeps,
  type CreateOrderResult,
  type PersistLine,
  type PersistResult,
} from "./server/createOrder";

export { createOrder, createOrderRequestSchema };
export type { CatalogReader, CreateOrderDeps, CreateOrderRequest, CreateOrderResult, PersistLine };

export function createCatalogReader(): CatalogReader {
  const client = getSupabaseAdminClient() as SupabaseClient<Database>;
  return {
    async read(menuIds) {
      if (menuIds.length === 0) return [];
      const { data: menuRows, error: menuError } = await client
        .from("menus")
        .select("menu_id, name, price, is_sold_out")
        .in("menu_id", [...menuIds]);
      if (menuError) throw menuError;

      const { data: linkRows, error: linkError } = await client
        .from("menu_option_links")
        .select("menu_id, option_id")
        .in("menu_id", [...menuIds]);
      if (linkError) throw linkError;

      const optionIdsByMenu = new Map<string, string[]>();
      for (const link of linkRows ?? []) {
        const list = optionIdsByMenu.get(link.menu_id) ?? [];
        list.push(link.option_id);
        optionIdsByMenu.set(link.menu_id, list);
      }
      const allOptionIds = [...new Set((linkRows ?? []).map((link) => link.option_id))];

      let optionRows: {
        option_id: string;
        group_id: string;
        group_title: string;
        selection: string;
        label: string;
        price: number;
      }[] = [];
      if (allOptionIds.length > 0) {
        const { data, error } = await client
          .from("menu_options")
          .select("option_id, group_id, group_title, selection, label, price")
          .in("option_id", allOptionIds);
        if (error) throw error;
        optionRows = data ?? [];
      }
      const optionById = new Map(optionRows.map((option) => [option.option_id, option]));

      return (menuRows ?? []).map((menu): ServerCatalogMenu => ({
        id: menu.menu_id,
        name: menu.name,
        price: menu.price,
        soldOut: menu.is_sold_out,
        options: (optionIdsByMenu.get(menu.menu_id) ?? [])
          .map((optionId) => optionById.get(optionId))
          .filter((option): option is NonNullable<typeof option> => option !== undefined)
          .map((option) => ({
            id: option.option_id,
            groupId: option.group_id,
            groupTitle: option.group_title,
            selection: option.selection === "multiple" ? "multiple" : "single",
            label: option.label,
            price: option.price,
          })),
      }));
    },
  };
}

export function createOrderPersist(): CreateOrderDeps["persist"] {
  const client = getSupabaseAdminClient() as SupabaseClient<Database>;
  return async ({ orderId, amount, items, tokenHash, expiresAt }) => {
    const { data, error } = await client.rpc("create_order", {
      p_order_id: orderId,
      p_total_amount: amount,
      p_items: items as unknown as Json,
      p_token_hash: tokenHash,
      p_expires_at: expiresAt,
    });
    if (error) throw error;
    if (typeof data !== "object" || data === null || !("outcome" in data)) {
      throw new Error("create_order가 알 수 없는 모양을 돌려주었습니다");
    }
    const row = data as Record<string, unknown>;
    if (row.outcome === "created") {
      const result: PersistResult = { outcome: "created" };
      return typeof row.amount === "number" ? { ...result, amount: row.amount } : result;
    }
    if (row.outcome === "invalid" || row.outcome === "conflict") {
      return { outcome: row.outcome };
    }
    throw new Error(`create_order가 알 수 없는 outcome을 돌려주었습니다: ${String(row.outcome)}`);
  };
}

export function generateOrderId(): string {
  return `ck-${randomBytes(16).toString("hex")}`;
}

export function generateToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function createRealDeps(): CreateOrderDeps {
  return {
    catalog: createCatalogReader(),
    persist: createOrderPersist(),
    generateOrderId,
    generateToken,
    hashToken,
    now: () => new Date(),
  };
}
