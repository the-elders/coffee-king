// TODO(P0-14): 관리자 상태 전이 구현 전 스텁(docs/04-api-contract.md)
import { errorResponse } from "@/shared/server/http/respond";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

export const POST = withMutationGuard(() => errorResponse("NOT_IMPLEMENTED", "P0-14"));
