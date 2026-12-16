import { NextRequest, NextResponse } from "next/server";
import { resolvePublicOrigin } from "@/lib/request-origin";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import { getSupabaseServiceRoleKey } from "@/lib/supabase/config";
import type { BusinessVertical, UserRole } from "@/lib/types";

export const dynamic = "force-dynamic";

export interface SiteMemberView {
  site_id: string;
  user_id: string;
  access_level: "viewer" | "editor";
  created_at: string;
  email: string;
  full_name: string | null;
  role: UserRole;
}

export interface SiteAccessOverviewItem {
  id: string;
  slug: string;
  name: string;
  domain: string;
  site_type: "proprio" | "cliente";
  business_vertical: BusinessVertical;
  member_count: number;
}

/**
 * Gera um Magic Link que aponta direto para /auth/callback com token_hash.
 * O action_link padrão do Supabase devolve a sessão no #hash da URL, que o
 * servidor não enxerga; por isso montamos o link nós mesmos.
 */
async function buildMagicLink(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  email: string,
  origin: string
): Promise<string | null> {
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) return null;
  const params = new URLSearchParams({ token_hash: tokenHash, type: "magiclink" });
  return `${origin}/auth/callback?${params.toString()}`;
}

function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
}

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );

    const readClient = getSupabaseServiceRoleKey()
      ? createSupabaseAdminClient()
      : ctx.supabase;

    const [sitesRes, allMembersRes, siteMembersRes] = await Promise.all([
      readClient
        .from("sites")
        .select("id, slug, name, domain, site_type, business_vertical")
        .order("created_at", { ascending: true }),
      readClient.from("site_members").select("site_id, user_id"),
      readClient
        .from("site_members")
        .select("site_id, user_id, access_level, created_at")
        .eq("site_id", siteId)
        .order("created_at", { ascending: true }),
    ]);

    if (sitesRes.error) {
      return NextResponse.json({ error: sitesRes.error.message }, { status: 500 });
    }

    const memberCountBySite = new Map<string, number>();
    for (const row of (allMembersRes.data || []) as Array<{ site_id: string }>) {
      memberCountBySite.set(row.site_id, (memberCountBySite.get(row.site_id) ?? 0) + 1);
    }

    const sitesOverview: SiteAccessOverviewItem[] = (
      (sitesRes.data || []) as Array<{
        id: string;
        slug: string;
        name: string;
        domain: string;
        site_type: "proprio" | "cliente";
        business_vertical: BusinessVertical;
      }>
    ).map((s) => ({
      ...s,
      member_count: memberCountBySite.get(s.id) ?? 0,
    }));

    const memberRows = (siteMembersRes.data || []) as Array<{
      site_id: string;
      user_id: string;
      access_level: "viewer" | "editor";
      created_at: string;
    }>;

    const userIds = memberRows.map((m) => m.user_id);
    const profilesById = new Map<
      string,
      { id: string; email: string; full_name: string | null; role: UserRole }
    >();

    if (userIds.length > 0) {
      const { data: profiles } = await readClient
        .from("profiles")
        .select("id, email, full_name, role")
        .in("id", userIds);

      for (const p of (profiles || []) as Array<{
        id: string;
        email: string;
        full_name: string | null;
        role: UserRole;
      }>) {
        profilesById.set(p.id, p);
      }
    }

    const members: SiteMemberView[] = memberRows.map((m) => {
      const prof = profilesById.get(m.user_id);
      return {
        site_id: m.site_id,
        user_id: m.user_id,
        access_level: m.access_level,
        created_at: m.created_at,
        email: prof?.email || "(sem e-mail)",
        full_name: prof?.full_name ?? null,
        role: prof?.role ?? "client",
      };
    });

    return NextResponse.json({
      siteId,
      sitesOverview,
      members,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    if (!getSupabaseServiceRoleKey()) {
      return NextResponse.json(
        {
          error:
            "SUPABASE_SERVICE_ROLE_KEY não configurada no servidor. Ela é necessária para convidar/vincular clientes.",
        },
        { status: 500 }
      );
    }

    const body = (await request.json()) as {
      siteId?: string;
      email?: string;
      fullName?: string;
      accessLevel?: "viewer" | "editor";
      mode?: "invite" | "password";
      password?: string;
    };

    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);
    const email = (body.email || "").trim().toLowerCase();
    const fullName = (body.fullName || "").trim() || email.split("@")[0];
    const accessLevel: "viewer" | "editor" =
      body.accessLevel === "editor" ? "editor" : "viewer";
    const mode: "invite" | "password" =
      body.mode === "password" ? "password" : "invite";
    const password = (body.password || "").trim();

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: "Informe um e-mail válido para o cliente." },
        { status: 400 }
      );
    }
    if (mode === "password" && password.length < 8) {
      return NextResponse.json(
        { error: "A senha inicial precisa ter pelo menos 8 caracteres." },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();
    const origin = resolvePublicOrigin(request);
    const redirectTo = `${origin}/auth/callback`;

    // Check if user already exists in auth.users
    const { data: listData, error: listErr } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (listErr) {
      return NextResponse.json(
        { error: `Erro ao consultar usuários no Supabase Auth: ${listErr.message}` },
        { status: 500 }
      );
    }

    const existingAuthUser = (listData?.users || []).find(
      (u) => (u.email || "").trim().toLowerCase() === email
    );

    let userId: string;
    let deliveryNote = "";
    let magicLinkUrl: string | null = null;
    let createdNewUser = false;

    if (existingAuthUser) {
      userId = existingAuthUser.id;
      if (mode === "password") {
        const { error: updErr } = await admin.auth.admin.updateUserById(userId, {
          password,
          email_confirm: true,
          user_metadata: {
            ...(existingAuthUser.user_metadata || {}),
            full_name: fullName,
          },
        });
        if (updErr) {
          return NextResponse.json(
            { error: `Erro ao atualizar senha do usuário: ${updErr.message}` },
            { status: 500 }
          );
        }
        deliveryNote = `Usuário ${email} já existia: senha atualizada e acesso vinculado ao site.`;
      } else {
        // Generate an instant Magic Link that Rafael can send on WhatsApp if desired
        magicLinkUrl = await buildMagicLink(admin, email, origin);
        deliveryNote = `Usuário ${email} já existia e foi vinculado ao site. Você pode enviar o Magic Link abaixo ou pedir para entrar em ${origin}/login.`;
      }
    } else if (mode === "password") {
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (createErr || !created?.user) {
        return NextResponse.json(
          { error: createErr?.message || "Não foi possível criar o usuário cliente." },
          { status: 500 }
        );
      }
      userId = created.user.id;
      createdNewUser = true;
      deliveryNote = `Conta criada e confirmada para ${email}. Envie o endereço ${origin}/login e a senha inicial definida.`;
    } else {
      // Invite by email; if SMTP is rate-limited/unconfigured, fall back cleanly to createUser + Magic Link
      const { data: invited, error: inviteErr } = await admin.auth.admin.inviteUserByEmail(
        email,
        {
          data: { full_name: fullName },
          redirectTo,
        }
      );

      if (!inviteErr && invited?.user) {
        userId = invited.user.id;
        createdNewUser = true;
        // Also generate a direct link in case the email lands in spam
        magicLinkUrl = await buildMagicLink(admin, email, origin);
        deliveryNote = `Convite enviado para ${email} por e-mail! Se preferir, copie o Magic Link direto abaixo para enviar pelo WhatsApp.`;
      } else {
        // Fallback: create confirmed user and return direct Magic Link
        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          email,
          email_confirm: true,
          user_metadata: { full_name: fullName },
        });
        if (createErr || !created?.user) {
          return NextResponse.json(
            {
              error:
                inviteErr?.message ||
                createErr?.message ||
                "Não foi possível convidar o usuário.",
            },
            { status: 500 }
          );
        }
        userId = created.user.id;
        createdNewUser = true;
        magicLinkUrl = await buildMagicLink(admin, email, origin);
        deliveryNote = `Conta criada para ${email} (envio automático de e-mail indisponível: ${
          inviteErr?.message || "SMTP"
        }). Copie o Magic Link abaixo para enviar pelo WhatsApp.`;
      }
    }

    // Ensure profile row exists without downgrading an existing admin
    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id, role")
      .eq("id", userId)
      .maybeSingle();

    if (!existingProfile) {
      await admin.from("profiles").insert({
        id: userId,
        email,
        full_name: fullName,
        role: "client",
      });
    } else if (fullName) {
      await admin
        .from("profiles")
        .update({ full_name: fullName, updated_at: new Date().toISOString() })
        .eq("id", userId);
    }

    // Upsert membership in site_members
    const { error: memberErr } = await admin.from("site_members").upsert(
      {
        site_id: siteId,
        user_id: userId,
        access_level: accessLevel,
      },
      { onConflict: "site_id,user_id" }
    );

    if (memberErr) {
      return NextResponse.json(
        { error: `Erro ao vincular cliente ao site: ${memberErr.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      userId,
      email,
      createdNewUser,
      deliveryNote,
      magicLinkUrl,
      loginUrl: `${origin}/login`,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );
    const userId = (request.nextUrl.searchParams.get("userId") || "").trim();
    if (!userId) {
      return NextResponse.json({ error: "userId é obrigatório." }, { status: 400 });
    }

    const writeClient = getSupabaseServiceRoleKey()
      ? createSupabaseAdminClient()
      : ctx.supabase;

    const { error } = await writeClient
      .from("site_members")
      .delete()
      .eq("site_id", siteId)
      .eq("user_id", userId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
