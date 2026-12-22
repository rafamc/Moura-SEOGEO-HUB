import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { describeSendError } from "@/lib/access-email";
import { resolvePublicOrigin } from "@/lib/request-origin";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { authErrorResponse, requireAuth } from "@/lib/supabase/auth";
import { getSupabasePublicEnv, getSupabaseServiceRoleKey } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

/** Envia ao usuário um e-mail com link de acesso (só admin master). */
export async function POST(request: NextRequest) {
  try {
    await requireAuth({ adminOnly: true });
    const env = getSupabasePublicEnv();
    if (!env || !getSupabaseServiceRoleKey()) {
      return NextResponse.json({ error: "Supabase não configurado no servidor." }, { status: 500 });
    }

    const body = (await request.json()) as { userId?: string };
    const userId = (body.userId || "").trim();
    if (!userId) {
      return NextResponse.json({ error: "userId é obrigatório." }, { status: 400 });
    }

    // O e-mail vem do banco, nunca do navegador.
    const admin = createSupabaseAdminClient();
    const { data, error: userErr } = await admin.auth.admin.getUserById(userId);
    const email = data?.user?.email;
    if (userErr || !email) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    }

    // Cliente "limpo", sem cookies: não mexe na sessão do admin que clicou.
    const mailer = createClient(env.url, env.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await mailer.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${resolvePublicOrigin(request)}/auth/callback`,
      },
    });

    if (error) {
      console.error("[POST /api/users/send-access]", error.status, error.code);
      return NextResponse.json({ error: describeSendError(error) }, { status: 502 });
    }

    return NextResponse.json({ ok: true, email });
  } catch (err) {
    return authErrorResponse(err);
  }
}
