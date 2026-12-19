import "server-only";
import { getServerEnv } from "@/shared/server/env";

export function isFakeCheckoutEnabled() {
  return getServerEnv().isFakePaymentEnabled;
}
