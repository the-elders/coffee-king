// TODO(P0-12): 내 주문 목록 조회 구현 전 스텁(docs/04-api-contract.md)
// TODO(P0-03) TODO(P0-04) TODO(P0-09): 비회원 주문 생성 구현 전 스텁(docs/04-api-contract.md)
import { errorResponse } from "@/shared/server/http/respond";
import { withErrorHandling } from "@/shared/server/http/withErrorHandling";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

export const GET = withErrorHandling(() => errorResponse("NOT_IMPLEMENTED", "P0-12"));

export const POST = withMutationGuard(() => errorResponse("NOT_IMPLEMENTED", "P0-03,P0-04,P0-09"));
