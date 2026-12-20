import { z } from "zod";
import { apiFetch } from "@/shared/domain/apiFetch";

const customerMembershipSchema = z.object({ coupons: z.array(z.unknown()) });

export function getCustomerMembership() {
  return apiFetch("/api/member/stamps", customerMembershipSchema, {
    credentials: "same-origin",
    cache: "no-store",
  });
}
