import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import { isValidCtaUrl, MAX_SITE_CTAS, readSiteCtas } from "@/lib/site-ctas";

export const dynamic = "force-dynamic";

/**
 * PUT /api/sites/ctas — substitui a lista de CTAs do site ativo.
 * Grava em sites.vertical_config.ctas sem apagar as outras chaves do JSON
 * (ex.: contact_events usados pelo GA4).
 */
export async function PUT(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as { siteId?: string; ctas?: unknown };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);

    const ctas = readSiteCtas({ ctas: body.ctas });
    if (Array.isArray(body.ctas) && body.ctas.length > MAX_SITE_CTAS) {
      return NextResponse.json({ error: `Máximo de ${MAX_SITE_CTAS} CTAs por site.` }, { status: 400 });
    }
    const badUrl = ctas.find((c) => !isValidCtaUrl(c.url));
    if (badUrl) {
      return NextResponse.json(
        { error: `URL inválida no CTA "${badUrl.label}". Use https://…, /caminho/, mailto: ou tel:.` },
        { status: 400 }
      );
    }

    const { data: site, error: readErr } = await ctx.supabase
      .from("sites")
      .select("vertical_config")
      .eq("id", siteId)
      .single();
    if (readErr || !site) {
      return NextResponse.json({ error: readErr?.message || "Site não encontrado." }, { status: 404 });
    }

    const current =
      site.vertical_config && typeof site.vertical_config === "object"
        ? (site.vertical_config as Record<string, unknown>)
        : {};
    const nextConfig = { ...current, ctas };

    const { error } = await ctx.supabase
      .from("sites")
      .update({ vertical_config: nextConfig })
      .eq("id", siteId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, ctas });
  } catch (err) {
    return authErrorResponse(err);
  }
}
