import { createHash } from "node:crypto";
import type { OrderStatus, PaymentStatus } from "@/shared/domain/status";

/** 한 번에 조회하는 주문 수 상한. 쿠키가 많아도 DB 조회가 무한정 커지지 않게 한다. */
export const MY_ORDERS_LIMIT = 20;

const COOKIE_PREFIX = "__Secure-ck_guest_";

export type MyOrderSummary = {
  orderId: string;
  displayNo: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  createdAt: string;
};

export type MyOrderRow = {
  orderId: string;
  displayNo: number | null;
  orderStatus: OrderStatus | null;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  createdAt: string;
};

export interface MyOrdersDb {
  readGuestTokens(
    orderIds: string[],
  ): Promise<{ orderId: string; tokenHash: string; expiresAt: string }[]>;
  readOrders(orderIds: string[]): Promise<MyOrderRow[]>;
}

function readOrderCookies(cookieHeader: string): Map<string, string> {
  const result = new Map<string, string>();
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const name = part.slice(0, separator).trim();
    if (!name.startsWith(COOKIE_PREFIX)) continue;
    const orderId = name.slice(COOKIE_PREFIX.length);
    if (orderId.length === 0 || orderId.length > 64 || result.has(orderId)) continue;
    result.set(orderId, part.slice(separator + 1).trim());
  }
  return result;
}

/**
 * 쿠키에 담긴 주문 전용 토큰을 하나씩 검증해 통과한 주문만 돌려준다(P0-12).
 * 토큰이 맞지 않거나 만료됐거나 없는 주문은 조용히 뺀다(존재 여부를 알리지 않는다).
 * 결제 전(orderStatus·displayNo 없음)인 주문은 목록에 넣지 않는다. 최신순.
 */
export async function listMyOrders(
  cookieHeader: string | null,
  db: MyOrdersDb,
  now: () => Date = () => new Date(),
): Promise<MyOrderSummary[]> {
  if (cookieHeader === null) return [];
  const cookies = readOrderCookies(cookieHeader);
  const candidateIds = [...cookies.keys()].slice(0, MY_ORDERS_LIMIT);
  if (candidateIds.length === 0) return [];

  const tokens = await db.readGuestTokens(candidateIds);
  const nowMs = now().getTime();
  const authorizedIds = tokens
    .filter((token) => {
      const raw = cookies.get(token.orderId);
      if (raw === undefined) return false;
      const hash = createHash("sha256").update(raw).digest("hex");
      return hash === token.tokenHash && new Date(token.expiresAt).getTime() > nowMs;
    })
    .map((token) => token.orderId);
  if (authorizedIds.length === 0) return [];

  const rows = await db.readOrders(authorizedIds);
  return rows
    .flatMap((row): MyOrderSummary[] =>
      row.orderStatus === null || row.displayNo === null
        ? []
        : [{ ...row, orderStatus: row.orderStatus, displayNo: row.displayNo }],
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
