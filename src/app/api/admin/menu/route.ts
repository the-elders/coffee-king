// TODO(P0-16): 관리자 메뉴 조회 구현 전 스텁(docs/04-api-contract.md)
import { errorResponse } from "@/shared/server/http/respond";
import { withErrorHandling } from "@/shared/server/http/withErrorHandling";

export const GET = withErrorHandling(() => errorResponse("NOT_IMPLEMENTED", "P0-16"));
