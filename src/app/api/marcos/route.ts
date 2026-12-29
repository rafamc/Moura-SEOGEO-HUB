import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";
import { lerSeriesPorPagina } from "@/lib/google-apis";
import { calcularImpacto, type MarcoImpacto } from "@/lib/marco-impact";
import { caminhosDaPagina, cleanPath } from "@/lib/url-normalizer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** "Antes e depois" dos marcos ligados a uma página: lido no Google na hora, nada é gravado. */
export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(ctx, request.nextUrl.searchParams.get("siteId"));

    const [marcosRes, aliasesRes, paginasRes] = await Promise.all([
      ctx.supabase.from("site_annotations").select("*").eq("site_id", siteId),
      ctx.supabase.from("url_aliases").select("old_path, new_path, merge_metrics").eq("site_id", siteId),
      ctx.supabase
        .from("gsc_page_metrics")
        .select("page_path")
        .eq("site_id", siteId)
        .eq("period_label", "current")
        .eq("is_demo", false)
        .order("impressions", { ascending: false })
        .limit(500),
    ]);
    const erroBanco = marcosRes.error || aliasesRes.error || paginasRes.error;
    if (erroBanco) throw new Error(erroBanco.message);

    const paginas = [...new Set((paginasRes.data ?? []).map((p) => String(p.page_path)))];
    const marcos = (marcosRes.data ?? []).filter((m) => m.page_path);
    if (marcos.length === 0) return NextResponse.json({ paginas, impactos: {}, erro: null });

    const caminhos = new Map<string, string[]>();
    for (const m of marcos) {
      const pagina = String(m.page_path);
      caminhos.set(pagina, caminhosDaPagina(pagina, aliasesRes.data ?? []));
    }

    const google = await lerSeriesPorPagina(ctx.supabase, siteId, caminhos);
    if ("erro" in google) return NextResponse.json({ paginas, impactos: {}, erro: google.erro });

    const impactos: Record<string, MarcoImpacto> = {};
    for (const m of marcos) {
      impactos[String(m.id)] = calcularImpacto(
        String(m.event_date),
        google.series.get(String(m.page_path)) ?? [],
        google.cobertura
      );
    }
    return NextResponse.json({ paginas, impactos, erro: null });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Liga (ou desliga, com página vazia) um marco já cadastrado a uma página. */
export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as { siteId?: string; id?: string; page_path?: string };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);
    if (!body.id) return NextResponse.json({ error: "ID inválido." }, { status: 400 });

    const pagina = String(body.page_path ?? "").trim();
    const { data, error } = await ctx.supabase
      .from("site_annotations")
      .update({ page_path: pagina ? cleanPath(pagina) : null })
      .eq("id", body.id)
      .eq("site_id", siteId)
      .select("id");
    if (error) {
      const semColuna = error.code === "PGRST204";
      return NextResponse.json(
        { error: semColuna ? "Falta rodar a migration 0019 no Supabase." : error.message },
        { status: 500 }
      );
    }
    if (!data?.length) return NextResponse.json({ error: "Marco não encontrado." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
