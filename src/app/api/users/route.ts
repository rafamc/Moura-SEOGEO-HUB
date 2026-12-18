import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { authErrorResponse, requireAuth } from "@/lib/supabase/auth";
import { getSupabaseServiceRoleKey } from "@/lib/supabase/config";
import type { UserRole } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Gestão global de usuários (só admin master).
 * Criar usuário e vincular/desvincular de site continua em /api/sites/members;
 * aqui ficam a lista geral e a troca de senha.
 */

export interface UserSiteAccess {
  site_id: string;
  site_name: string;
  site_slug: string;
  access_level: "viewer" | "editor";
}

export interface HubUserView {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  created_at: string | null;
  last_sign_in_at: string | null;
  sites: UserSiteAccess[];
}

function serviceRoleMissing() {
  return NextResponse.json(
    {
      error:
        "SUPABASE_SERVICE_ROLE_KEY não configurada no servidor. Ela é necessária para gerenciar usuários.",
    },
    { status: 500 }
  );
}

export async function GET() {
  try {
    await requireAuth({ adminOnly: true });
    if (!getSupabaseServiceRoleKey()) return serviceRoleMissing();
    const admin = createSupabaseAdminClient();

    const [authRes, profilesRes, membersRes, sitesRes] = await Promise.all([
      admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      admin.from("profiles").select("id, email, full_name, role"),
      admin.from("site_members").select("site_id, user_id, access_level"),
      admin.from("sites").select("id, slug, name").order("created_at", { ascending: true }),
    ]);

    if (authRes.error) {
      return NextResponse.json({ error: authRes.error.message }, { status: 500 });
    }

    const sites = (sitesRes.data || []) as Array<{ id: string; slug: string; name: string }>;
    const siteById = new Map(sites.map((s) => [s.id, s]));
    const profileById = new Map(
      ((profilesRes.data || []) as Array<{
        id: string;
        email: string;
        full_name: string | null;
        role: UserRole;
      }>).map((p) => [p.id, p])
    );

    const sitesByUser = new Map<string, UserSiteAccess[]>();
    for (const m of (membersRes.data || []) as Array<{
      site_id: string;
      user_id: string;
      access_level: "viewer" | "editor";
    }>) {
      const site = siteById.get(m.site_id);
      if (!site) continue;
      const list = sitesByUser.get(m.user_id) ?? [];
      list.push({
        site_id: site.id,
        site_name: site.name,
        site_slug: site.slug,
        access_level: m.access_level,
      });
      sitesByUser.set(m.user_id, list);
    }

    const users: HubUserView[] = (authRes.data?.users || []).map((u) => {
      const prof = profileById.get(u.id);
      return {
        id: u.id,
        email: prof?.email || u.email || "(sem e-mail)",
        full_name:
          prof?.full_name ?? ((u.user_metadata?.full_name as string | undefined) || null),
        role: prof?.role === "admin" ? "admin" : "client",
        created_at: u.created_at ?? null,
        last_sign_in_at: u.last_sign_in_at ?? null,
        sites: sitesByUser.get(u.id) ?? [],
      };
    });

    // Admins primeiro, depois por e-mail
    users.sort((a, b) =>
      a.role === b.role ? a.email.localeCompare(b.email) : a.role === "admin" ? -1 : 1
    );

    return NextResponse.json({ users, sites });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Troca a senha de um usuário (o admin repassa a nova senha ao cliente). */
export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    if (!getSupabaseServiceRoleKey()) return serviceRoleMissing();

    const body = (await request.json()) as { userId?: string; password?: string };
    const userId = (body.userId || "").trim();
    const password = (body.password || "").trim();

    if (!userId) {
      return NextResponse.json({ error: "userId é obrigatório." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "A senha precisa ter pelo menos 8 caracteres." },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();

    // Por segurança, o painel não troca a senha de outro admin.
    if (userId !== ctx.userId) {
      const { data: target } = await admin
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();
      if (target?.role === "admin") {
        return NextResponse.json(
          { error: "Não é possível trocar a senha de outro administrador por aqui." },
          { status: 403 }
        );
      }
    }

    const { error } = await admin.auth.admin.updateUserById(userId, {
      password,
      email_confirm: true,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
