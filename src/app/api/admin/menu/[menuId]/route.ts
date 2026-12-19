// TODO(P0-16): 관리자 품절 전환 구현 전 스텁(docs/04-api-contract.md)
import { errorResponse } from "@/shared/server/http/respond";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

export const PATCH = withMutationGuard(() => errorResponse("NOT_IMPLEMENTED", "P0-16"));
