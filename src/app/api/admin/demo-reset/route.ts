// TODO(P0-21): 관리자 시연 초기화 구현 전 스텁(docs/04-api-contract.md)
import { errorResponse } from "@/shared/server/http/respond";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

export const POST = withMutationGuard(() => errorResponse("NOT_IMPLEMENTED", "P0-21"));
