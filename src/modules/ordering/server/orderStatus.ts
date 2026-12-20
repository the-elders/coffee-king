import { createHash } from "node:crypto";
import type { ErrorCode } from "@/shared/domain/errors";
import type { OrderStatus, PaymentStatus } from "@/shared/domain/status";

export type OrderStatusItem = {
  menuName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  options: { label: string; price: number }[];
};

export type OrderStatusRecord = {
  orderId: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus | null;
  displayNo: number | null;
  totalAmount: number;
  createdAt: string;
  estimatedReadyAt: string | null;
  items: OrderStatusItem[];
};

export interface OrderStatusDb {
  readGuestToken(orderId: string): Promise<{ tokenHash: string; expiresAt: string } | null>;
  readOrder(orderId: string): Promise<OrderStatusRecord | null>;
}

export type OrderStatusResult =
  { ok: true; data: OrderStatusRecord } | { ok: false; error: { code: ErrorCode } };

function readGuestTokenFromCookie(cookieHeader: string, orderId: string): string | null {
  const name = `__Secure-ck_guest_${orderId}`;
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue;
    return part.slice(separator + 1).trim();
  }
  return null;
}

export async function getOrderStatus(
  orderId: string,
  cookieHeader: string | null,
  db: OrderStatusDb,
  now: () => Date = () => new Date(),
): Promise<OrderStatusResult> {
  if (cookieHeader === null) return { ok: false, error: { code: "NOT_FOUND" } };
  const token = readGuestTokenFromCookie(cookieHeader, orderId);
  if (token === null) return { ok: false, error: { code: "NOT_FOUND" } };

  const guestToken = await db.readGuestToken(orderId);
  if (!guestToken) return { ok: false, error: { code: "NOT_FOUND" } };

  const tokenHash = createHash("sha256").update(token).digest("hex");
  if (tokenHash !== guestToken.tokenHash) return { ok: false, error: { code: "NOT_FOUND" } };
  if (new Date(guestToken.expiresAt).getTime() <= now().getTime()) {
    return { ok: false, error: { code: "TOKEN_EXPIRED" } };
  }

  const order = await db.readOrder(orderId);
  if (!order) return { ok: false, error: { code: "NOT_FOUND" } };
  return { ok: true, data: order };
}
