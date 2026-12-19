// TODO(P1-02): 회원 로그아웃 구현 전 스텁(docs/04-api-contract.md)
import { errorResponse } from "@/shared/server/http/respond";
import { withMutationGuard } from "@/shared/server/http/withMutationGuard";

export const POST = withMutationGuard(() => errorResponse("NOT_IMPLEMENTED", "P1-02"));
