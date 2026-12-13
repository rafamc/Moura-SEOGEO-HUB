import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "./server";
import { createSupabaseAdminClient } from "./admin";
import { getSupabaseServiceRoleKey, isSupabaseConfigured } from "./config";
import type { ProfileRecord, UserRole } from "@/lib/types";

export interface AuthContext {
  userId: string;
  email: string;
  role: UserRole;
  profile: ProfileRecord;
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function getOptionalAuthContext(): Promise<AuthContext | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  let { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, created_at")
    .eq("id", user.id)
    .maybeSingle();

  // Bootstrap admin promotion if BOOTSTRAP_ADMIN_EMAIL matches and service role is available
  const bootstrapAdmin = (process.env.BOOTSTRAP_ADMIN_EMAIL || "").trim().toLowerCase();
  const userEmail = (user.email || "").trim().toLowerCase();

  if ((!profile || (bootstrapAdmin && userEmail === bootstrapAdmin && profile.role !== "admin")) && getSupabaseServiceRoleKey()) {
    try {
      const admin = createSupabaseAdminClient();
      const targetRole: UserRole =
        bootstrapAdmin && userEmail === bootstrapAdmin ? "admin" : ((profile?.role as UserRole) || "client");
      const { data: upserted } = await admin
        .from("profiles")
        .upsert(
          {
            id: user.id,
            email: user.email || "",
            full_name:
              (user.user_metadata?.full_name as string | undefined) ||
              (user.user_metadata?.name as string | undefined) ||
              (user.email || "").split("@")[0] ||
              "Usuário",
            role: targetRole,
          },
          { onConflict: "id" }
        )
        .select("id, email, full_name, role, created_at")
        .single();
      if (upserted) profile = upserted;
    } catch {
      // Fall back to existing profile if service role upsert fails
    }
  }

  const resolvedProfile: ProfileRecord = profile
    ? {
        id: profile.id,
        email: profile.email,
        full_name: profile.full_name,
        role: profile.role === "admin" ? "admin" : "client",
        created_at: profile.created_at,
      }
    : {
        id: user.id,
        email: user.email || "",
        full_name: (user.email || "").split("@")[0] || "Usuário",
        role: "client",
        created_at: new Date().toISOString(),
      };

  return {
    userId: user.id,
    email: resolvedProfile.email,
    role: resolvedProfile.role,
    profile: resolvedProfile,
    supabase,
  };
}

export async function requireAuth(options?: { adminOnly?: boolean }): Promise<AuthContext> {
  if (!isSupabaseConfigured()) {
    throw new AuthError(
      "Supabase não configurado. Defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY em .env.local.",
      503
    );
  }
  const ctx = await getOptionalAuthContext();
  if (!ctx) {
    throw new AuthError("Autenticação necessária. Faça login em /login.", 401);
  }
  if (options?.adminOnly && ctx.role !== "admin") {
    throw new AuthError("Acesso restrito ao administrador.", 403);
  }
  return ctx;
}

export async function resolveAuthorizedSiteId(
  ctx: AuthContext,
  rawSiteId?: string | null
): Promise<string> {
  const { data: sites, error } = await ctx.supabase
    .from("sites")
    .select("id, slug")
    .order("created_at", { ascending: true });

  if (error) {
    throw new AuthError(`Erro ao consultar sites autorizados: ${error.message}`, 500);
  }
  if (!sites || sites.length === 0) {
    throw new AuthError(
      ctx.role === "admin"
        ? "Nenhum site cadastrado no Supabase. Execute a migration 0003_seed_pilots.sql."
        : "Sua conta ainda não está vinculada a nenhum site. Peça ao administrador para vincular seu acesso.",
      404
    );
  }

  if (rawSiteId) {
    const trimmed = rawSiteId.trim();
    const match = sites.find((s) => s.id === trimmed || s.slug === trimmed);
    if (match) return match.id;
    throw new AuthError("Site não encontrado ou sem permissão de acesso.", 403);
  }

  // Sem siteId: nunca cair no "primeiro site da lista" (vazaria dados de outro cliente).
  // Só é seguro quando o usuário enxerga exatamente um site.
  if (sites.length === 1) return sites[0].id;
  throw new AuthError("Informe o siteId do site ativo (parâmetro siteId).", 400);
}

export function authErrorResponse(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error("[API Error]", err);
  return NextResponse.json(
    { error: err instanceof Error ? err.message : "Erro interno do servidor." },
    { status: 500 }
  );
}
