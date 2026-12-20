import {
  advanceAdminOrderStatus,
  advanceOrderRequestSchema,
  applySetCookies,
  createAdminAuthDeps,
  createAdminBoardDeps,
  orderIdParamSchema,
  requireAdmin,
} from "@/modules/admin-orders/server";
import { errorResponse, successResponse } from "@/shared/server/http/respond";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

async function handler(
  request: Request,
  context: { params: Promise<{ orderId: string }> },
): Promise<Response> {
  const auth = await requireAdmin(request.headers.get("cookie") ?? "", createAdminAuthDeps());
  if (!auth.ok) {
    return errorResponse(auth.error.code, auth.error.message);
  }

  const { orderId: rawOrderId } = await context.params;
  const parsedId = orderIdParamSchema.safeParse(rawOrderId);
  if (!parsedId.success) {
    return applySetCookies(errorResponse("VALIDATION_FAILED"), auth.data.setCookies);
  }

  const body: unknown = await request.json().catch(() => undefined);
  const parsedBody = advanceOrderRequestSchema.safeParse(body);
  if (!parsedBody.success) {
    return applySetCookies(errorResponse("VALIDATION_FAILED"), auth.data.setCookies);
  }

  const result = await advanceAdminOrderStatus(
    parsedId.data,
    parsedBody.data,
    createAdminBoardDeps(),
  );
  if (!result.ok) {
    return applySetCookies(
      errorResponse(result.error.code, result.error.message),
      auth.data.setCookies,
    );
  }

  return applySetCookies(successResponse(result.data), auth.data.setCookies);
}

export const POST = withMutationGuard(handler);
