// TODO(P0-12): 내 주문 목록 조회 구현 전 스텁(docs/04-api-contract.md)
import { createOrder, createOrderRequestSchema, createRealDeps } from "@/modules/ordering/server";
import { errorResponse, successResponse } from "@/shared/server/http/respond";
import { withErrorHandling } from "@/shared/server/http/withErrorHandling";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

export const GET = withErrorHandling(() => errorResponse("NOT_IMPLEMENTED", "P0-12"));

function guestCookie(orderId: string, token: string, path: string): string {
  return `__Secure-ck_guest_${orderId}=${token}; HttpOnly; Secure; SameSite=Lax; Max-Age=86400; Path=${path}`;
}

async function handler(request: Request): Promise<Response> {
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = createOrderRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_FAILED");
  }

  const result = await createOrder(parsed.data, createRealDeps());
  if (!result.ok) {
    return errorResponse(result.code, result.message);
  }

  const response = successResponse(
    { orderId: result.orderId, amount: result.amount },
    { status: 201 },
  );
  response.headers.append("Set-Cookie", guestCookie(result.orderId, result.token, "/api/orders"));
  response.headers.append("Set-Cookie", guestCookie(result.orderId, result.token, "/api/payments"));
  return response;
}

export const POST = withMutationGuard(handler);
