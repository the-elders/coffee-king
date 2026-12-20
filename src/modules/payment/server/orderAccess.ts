import { createHash } from "node:crypto";

export interface OrderAccessDb {
  hasValidGuestToken(orderId: string, tokenHash: string): Promise<boolean>;
}

function guestCookieName(orderId: string): string {
  return `__Secure-ck_guest_${orderId}`;
}

function readCookie(cookieHeader: string, name: string): string | null {
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim();
    }
  }
  return null;
}

export async function verifyGuestOrderAccess(
  cookieHeader: string | null,
  orderId: string,
  db: OrderAccessDb,
): Promise<boolean> {
  if (cookieHeader === null) return false;
  const tokenValue = readCookie(cookieHeader, guestCookieName(orderId));
  if (tokenValue === null) return false;
  const tokenHash = createHash("sha256").update(tokenValue).digest("hex");
  return db.hasValidGuestToken(orderId, tokenHash);
}
