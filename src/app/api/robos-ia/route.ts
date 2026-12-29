import { NextRequest, NextResponse } from "next/server";
import { normalizeDomain } from "@/lib/bridge-ids";
import { resumirRobos } from "@/lib/robos-ia";
import { DIAS_NA_TELA, ErroRobos, gravarRobos, lerRobos } from "@/lib/robos-ia-server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function erro(err: unknown) {
  if (err instanceof ErroRobos) return NextResponse.json({ error: err.message }, { status: err.status });
  return authErrorResponse(err);
}

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(ctx, request.nextUrl.searchParams.get("siteId"));
    const de = new Date(Date.now() - DIAS_NA_TELA * 24 * 3_600_000).toISOString();
    const [linhas, conector] = await Promise.all([
      lerRobos(ctx.supabase, siteId, de),
      ctx.supabase.from("site_connectors").select("connector_version, revoked_at").eq("site_id", siteId).maybeSingle(),
    ]);
    const versao = conector.data && !conector.data.revoked_at ? conector.data.connector_version : null;
    return NextResponse.json({ resumo: resumirRobos(linhas), versaoConector: versao ?? null });
  } catch (err) {
    return erro(err);
  }
}

/** Importação do CSV da Hostinger: chegam só as linhas dos robôs, já filtradas no navegador. */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as { siteId?: string; hosts?: unknown; visitas?: unknown };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);
    const { data: site, error } = await ctx.supabase.from("sites").select("domain").eq("id", siteId).single();
    if (error) throw new Error(error.message);
    const dominio = normalizeDomain(String(site.domain));
    const hosts = Array.isArray(body.hosts) ? body.hosts.map((h) => normalizeDomain(String(h))) : [];
    if (!hosts.includes(dominio)) {
      return NextResponse.json({ error: `Este arquivo não é de ${dominio}. Confira o site escolhido no Hub.` }, { status: 409 });
    }
    const gravadas = await gravarRobos(createSupabaseAdminClient(), siteId, "log", body.visitas);
    return NextResponse.json({ ok: true, gravadas });
  } catch (err) {
    return erro(err);
  }
}
