import {
  applySetCookies,
  createAdminAuthDeps,
  createAdminMenuDeps,
  getAdminMenuList,
  requireAdmin,
} from "@/modules/admin-orders/server";
import { errorResponse, successResponse } from "@/shared/server/http/respond";
import { withErrorHandling } from "@/shared/server/http/withErrorHandling";

async function handler(request: Request): Promise<Response> {
  const auth = await requireAdmin(request.headers.get("cookie") ?? "", createAdminAuthDeps());
  if (!auth.ok) {
    return errorResponse(auth.error.code, auth.error.message);
  }

  const menuList = await getAdminMenuList(createAdminMenuDeps());
  return applySetCookies(successResponse(menuList), auth.data.setCookies);
}

export const GET = withErrorHandling(handler);
