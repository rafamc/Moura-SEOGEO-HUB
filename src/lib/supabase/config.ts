export function getSupabasePublicEnv(): { url: string; anonKey: string } | null {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!url || !anonKey || url.includes("<seu-projeto>")) {
    return null;
  }
  return { url, anonKey };
}

export function getSupabaseServiceRoleKey(): string | null {
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!key || key.includes("<sua-service-role")) {
    return null;
  }
  return key;
}

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicEnv() !== null;
}

export function getAppUrl(fallbackOrigin?: string): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/$/, "");
  if (configured) return configured;
  if (fallbackOrigin) return fallbackOrigin.replace(/\/$/, "");
  return "http://localhost:3000";
}
