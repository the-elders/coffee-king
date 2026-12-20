import {
  applySetCookies,
  createAdminAuthDeps,
  loginAdmin,
  loginRequestSchema,
} from "@/modules/admin-orders/server";
import { errorResponse, successResponse } from "@/shared/server/http/respond";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

async function handler(request: Request): Promise<Response> {
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = loginRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_FAILED");
  }

  const result = await loginAdmin(
    parsed.data,
    request.headers.get("cookie") ?? "",
    createAdminAuthDeps(),
  );
  if (!result.ok) {
    return errorResponse(result.error.code, result.error.message);
  }

  return applySetCookies(successResponse({}), result.data.setCookies);
}

export const POST = withMutationGuard(handler);
