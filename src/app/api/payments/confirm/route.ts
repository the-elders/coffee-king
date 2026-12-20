import {
  confirmPayment,
  createConfirmDb,
  createOrderAccessDb,
  getPaymentProvider,
  verifyGuestOrderAccess,
} from "@/modules/payment/server";
import { confirmPaymentRequestSchema } from "@/modules/payment";
import { errorResponse, successResponse } from "@/shared/server/http/respond";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

async function handler(request: Request): Promise<Response> {
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = confirmPaymentRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("VALIDATION_FAILED");
  }

  const authorized = await verifyGuestOrderAccess(
    request.headers.get("cookie"),
    parsed.data.orderId,
    createOrderAccessDb(),
  );
  if (!authorized) {
    return errorResponse("NOT_FOUND");
  }

  const outcome = await confirmPayment(parsed.data, {
    db: createConfirmDb(),
    provider: getPaymentProvider(),
  });

  if (outcome.ok) {
    return successResponse(
      { paymentStatus: outcome.paymentStatus, orderNumber: outcome.orderNumber },
      { status: 200 },
    );
  }
  return errorResponse(outcome.code);
}

export const POST = withMutationGuard(handler, { unexpectedCode: "PAYMENT_UNKNOWN" });
