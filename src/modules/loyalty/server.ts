import "server-only";

export function isLoyaltyEnabled() {
  return process.env.FEATURE_LOYALTY === "1";
}
