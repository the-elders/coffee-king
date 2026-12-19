/**
 * service-role 전용 Supabase 클라이언트. 브라우저에 노출되지 않는다(server-only).
 */
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/shared/server/env";

let client: SupabaseClient | undefined;

export function getSupabaseAdminClient(): SupabaseClient {
  if (!client) {
    const env = getServerEnv();
    client = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: { persistSession: false },
    });
  }
  return client;
}
