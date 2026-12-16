import { NextRequest, NextResponse } from "next/server";
import { resolvePublicOrigin } from "@/lib/request-origin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const origin = resolvePublicOrigin(request);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const otpType = searchParams.get("type");
  const nextPath = searchParams.get("next") || "/";
  const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";

  // Magic Link gerado pelo admin no painel de membros: o link aponta direto
  // para cá com ?token_hash=...&type=magiclink (não depende do navegador do cliente).
  if (tokenHash && (otpType === "magiclink" || otpType === "invite" || otpType === "email")) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: otpType });
      if (!error) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
      console.error("[GET /auth/callback] verifyOtp:", error.message);
    } catch (err) {
      console.error("[GET /auth/callback]", err);
    }
    return NextResponse.redirect(`${origin}/login?error=link_expirado`);
  }

  if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
    } catch (err) {
      console.error("[GET /auth/callback]", err);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
