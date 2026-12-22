import { NextRequest, NextResponse } from "next/server";
import { detectSitePlatform } from "@/lib/audit-security";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

/**
 * Selo "Detectado: <plataforma>" da /seguranca. Só leitura passiva (GET na Home e
 * poucas sondagens); nada é salvo no banco. Admin e cliente podem ver o selo.
 */
export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const siteId = await resolveAuthorizedSiteId(ctx, request.nextUrl.searchParams.get("siteId"));
    const { data: site } = await ctx.supabase.from("sites").select("domain").eq("id", siteId).maybeSingle();
    if (!site) return NextResponse.json({ error: "Site não encontrado." }, { status: 404 });
    const base = String(site.domain || "").replace(/\/$/, "");
    const info = await detectSitePlatform(base);
    return NextResponse.json(info);
  } catch (err) {
    return authErrorResponse(err);
  }
}
