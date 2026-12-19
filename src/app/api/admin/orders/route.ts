// TODO(P0-14): 관리자 주문판 조회 구현 전 스텁(docs/04-api-contract.md)
// TODO(P0-15): 새 주문 소리 알림, 미접수 건수 강조, 화면 꺼짐 방지 구현 전 스텁(docs/04-api-contract.md)
import { errorResponse } from "@/shared/server/http/respond";
import { withErrorHandling } from "@/shared/server/http/withErrorHandling";

export const GET = withErrorHandling(() => errorResponse("NOT_IMPLEMENTED", "P0-14,P0-15"));
