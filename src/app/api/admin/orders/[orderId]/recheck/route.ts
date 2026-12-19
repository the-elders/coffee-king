// TODO(P0-07): 승인 확인 중 복구 구현 전 스텁(docs/04-api-contract.md). 민감 경로(CONTRIBUTING.md), 사람이 diff를 직접 읽는다.
// TODO(P1-01): 취소 처리 중 복구 구현 전 스텁(docs/04-api-contract.md)
import { errorResponse } from "@/shared/server/http/respond";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

export const POST = withMutationGuard(() => errorResponse("NOT_IMPLEMENTED", "P0-07,P1-01"));
