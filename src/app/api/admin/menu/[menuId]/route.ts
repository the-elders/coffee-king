import {
  applySetCookies,
  createAdminAuthDeps,
  createAdminMenuDeps,
  menuIdParamSchema,
  requireAdmin,
  setAdminMenuSoldOut,
  setSoldOutRequestSchema,
} from "@/modules/admin-orders/server";
import { errorResponse, successResponse } from "@/shared/server/http/respond";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

async function handler(
  request: Request,
  context: { params: Promise<{ menuId: string }> },
): Promise<Response> {
  const auth = await requireAdmin(request.headers.get("cookie") ?? "", createAdminAuthDeps());
  if (!auth.ok) {
    return errorResponse(auth.error.code, auth.error.message);
  }

  const { menuId: rawMenuId } = await context.params;
  const parsedId = menuIdParamSchema.safeParse(rawMenuId);
  if (!parsedId.success) {
    return applySetCookies(errorResponse("VALIDATION_FAILED"), auth.data.setCookies);
  }

  const body: unknown = await request.json().catch(() => undefined);
  const parsedBody = setSoldOutRequestSchema.safeParse(body);
  if (!parsedBody.success) {
    return applySetCookies(errorResponse("VALIDATION_FAILED"), auth.data.setCookies);
  }

  const result = await setAdminMenuSoldOut(parsedId.data, parsedBody.data, createAdminMenuDeps());
  if (!result.ok) {
    return applySetCookies(
      errorResponse(result.error.code, result.error.message),
      auth.data.setCookies,
    );
  }

  return applySetCookies(successResponse(result.data), auth.data.setCookies);
}

export const PATCH = withMutationGuard(handler);
