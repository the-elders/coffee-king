import {
  applySetCookies,
  createAdminAuthDeps,
  logoutAdmin,
  logoutRequestSchema,
} from "@/modules/admin-orders/server";
import { errorResponse, successResponse } from "@/shared/server/http/respond";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

async function handler(request: Request): Promise<Response> {
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = logoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_FAILED");
  }

  const result = await logoutAdmin(request.headers.get("cookie") ?? "", createAdminAuthDeps());
  if (!result.ok) {
    return errorResponse(result.error.code, result.error.message);
  }

  return applySetCookies(successResponse({}), result.data.setCookies);
}

export const POST = withMutationGuard(handler);
