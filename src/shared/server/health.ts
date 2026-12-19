/**
 * GET /api/health의 DB 연결 확인(docs/04-api-contract.md). health_check() RPC로 실제 Postgres에 묻는다.
 */
import "server-only";
import { getSupabaseAdminClient } from "@/shared/server/supabase/adminClient";

export async function checkDatabaseHealth(): Promise<boolean> {
  const { data, error } = await getSupabaseAdminClient().rpc("health_check");
  return (error === null || error === undefined) && data === true;
}
