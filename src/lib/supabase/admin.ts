import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicEnv, getSupabaseServiceRoleKey } from "./config";

/**
 * Server-only Supabase client with Service Role privileges.
 * MUST ONLY be used after explicitly authenticating the user and verifying
 * permissions (is_admin or has_site_access) in server routes (e.g. encrypted OAuth tokens).
 */
export function createSupabaseAdminClient() {
  const env = getSupabasePublicEnv();
  const serviceKey = getSupabaseServiceRoleKey();
  if (!env || !serviceKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY não configurada. Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY em .env.local."
    );
  }
  return createClient(env.url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
