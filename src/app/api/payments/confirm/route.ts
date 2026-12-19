// TODO(P0-05) TODO(P0-06) TODO(P0-07) TODO(P0-08): 결제 승인 구현 전 스텁(docs/04-api-contract.md)
import { errorResponse } from "@/shared/server/http/respond";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

export const POST = withMutationGuard(
  () => errorResponse("NOT_IMPLEMENTED", "P0-05,P0-06,P0-07,P0-08"),
  { unexpectedCode: "PAYMENT_UNKNOWN" },
);
