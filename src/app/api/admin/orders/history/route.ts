// TODO(P1-03): 관리자 당일 완료·취소 목록 구현 전 스텁(docs/04-api-contract.md)
import { errorResponse } from "@/shared/server/http/respond";
import { withErrorHandling } from "@/shared/server/http/withErrorHandling";

export const GET = withErrorHandling(() => errorResponse("NOT_IMPLEMENTED", "P1-03"));
