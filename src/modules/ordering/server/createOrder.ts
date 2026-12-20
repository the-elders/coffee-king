/** 주문 생성 오케스트레이션. DB/시간/난수 의존성은 전부 주입받는 순수 함수. */
import type { ErrorCode } from "@/shared/domain/errors";
import { calculateTotals, type CreateOrderRequest } from "../domain/order";
import { toCatalogMap, type CatalogReader } from "./catalog";

export interface PersistOption {
  readonly option_id: string;
  readonly label: string;
  readonly price: number;
}

export interface PersistLine {
  readonly menu_ref: string;
  readonly menu_name: string;
  readonly base_unit_price: number;
  readonly option_unit_price: number;
  readonly unit_price: number;
  readonly quantity: number;
  readonly subtotal: number;
  readonly options: readonly PersistOption[];
}

export interface PersistResult {
  readonly outcome: "created" | "invalid" | "conflict";
  readonly amount?: number;
}

export interface CreateOrderDeps {
  catalog: CatalogReader;
  persist(args: {
    orderId: string;
    amount: number;
    items: PersistLine[];
    tokenHash: string;
    expiresAt: string;
  }): Promise<PersistResult>;
  generateOrderId(): string;
  generateToken(): string;
  hashToken(raw: string): string;
  now(): Date;
}

export type CreateOrderResult =
  | { ok: true; orderId: string; amount: number; token: string }
  | { ok: false; code: ErrorCode; message?: string };

const GUEST_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export async function createOrder(
  request: CreateOrderRequest,
  deps: CreateOrderDeps,
): Promise<CreateOrderResult> {
  const menus = await deps.catalog.read(request.items.map((item) => item.menuId));
  const catalogMap = toCatalogMap(menus);
  const totals = calculateTotals(catalogMap, request.items);
  if (!totals.ok) {
    return { ok: false, code: totals.error.code, message: totals.error.message };
  }

  const menuById = new Map(menus.map((menu) => [menu.id, menu]));
  const items: PersistLine[] = totals.data.items.map((line) => {
    const menu = menuById.get(line.menuId);
    if (!menu) {
      throw new Error(`카탈로그에 없는 메뉴로 줄을 만들 수 없습니다: ${line.menuId}`);
    }
    const selectedOptions = menu.options.filter((option) => line.optionIds.includes(option.id));
    const optionUnitPrice = selectedOptions.reduce((sum, option) => sum + option.price, 0);
    return {
      menu_ref: line.menuId,
      menu_name: menu.name,
      base_unit_price: menu.price,
      option_unit_price: optionUnitPrice,
      unit_price: line.unitPrice,
      quantity: line.quantity,
      subtotal: line.lineTotal,
      options: selectedOptions.map((option) => ({
        option_id: option.id,
        label: option.label,
        price: option.price,
      })),
    };
  });

  const orderId = deps.generateOrderId();
  const token = deps.generateToken();
  const tokenHash = deps.hashToken(token);
  const expiresAt = new Date(deps.now().getTime() + GUEST_TOKEN_TTL_MS).toISOString();

  const persisted = await deps.persist({
    orderId,
    amount: totals.data.amount,
    items,
    tokenHash,
    expiresAt,
  });

  if (persisted.outcome === "created") {
    return { ok: true, orderId, amount: totals.data.amount, token };
  }
  return { ok: false, code: "INTERNAL_ERROR" };
}
