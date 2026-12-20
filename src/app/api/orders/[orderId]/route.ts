import { getOrderStatus } from "@/modules/ordering/server";
import { errorResponse, successResponse } from "@/shared/server/http/respond";
import { withErrorHandling } from "@/shared/server/http/withErrorHandling";

type Context = { params: Promise<{ orderId: string }> };

export const GET = withErrorHandling(async (request: Request, context: Context) => {
  const { orderId } = await context.params;
  const result = await getOrderStatus(orderId, request.headers.get("cookie"));
  if (!result.ok) return errorResponse(result.error.code);
  return successResponse(result.data);
});
