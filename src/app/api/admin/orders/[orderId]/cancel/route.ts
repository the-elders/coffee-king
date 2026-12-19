// TODO(P1-01): 관리자 주문 취소 구현 전 스텁(docs/04-api-contract.md). 민감 경로(CONTRIBUTING.md), 사람이 diff를 직접 읽는다.
import { errorResponse } from "@/shared/server/http/respond";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

export const POST = withMutationGuard(() => errorResponse("NOT_IMPLEMENTED", "P1-01"));
