import { apiFetch } from "@/shared/domain/apiFetch";
import { menuListResponseSchema } from "../domain/menu";

export function getCustomerMenu() {
  return apiFetch("/api/menu", menuListResponseSchema);
}
