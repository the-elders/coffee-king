import {
  applySetCookies,
  createAdminAuthDeps,
  createAdminBoardDeps,
  getAdminBoardOrders,
  requireAdmin,
} from "@/modules/admin-orders/server";
import { errorResponse, successResponse } from "@/shared/server/http/respond";
import { withErrorHandling } from "@/shared/server/http/withErrorHandling";

async function handler(request: Request): Promise<Response> {
  const auth = await requireAdmin(request.headers.get("cookie") ?? "", createAdminAuthDeps());
  if (!auth.ok) {
    return errorResponse(auth.error.code, auth.error.message);
  }

  const board = await getAdminBoardOrders(createAdminBoardDeps());
  return applySetCookies(successResponse(board), auth.data.setCookies);
}

export const GET = withErrorHandling(handler);
