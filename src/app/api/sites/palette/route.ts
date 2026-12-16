import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import { readSitePalette } from "@/lib/verticals/content-template";

export const dynamic = "force-dynamic";

/**
 * PUT /api/sites/palette — grava a paleta do site ativo em sites.vertical_config.palette,
 * sem apagar as outras chaves do JSON (ctas, contact_events...).
 * Body: { siteId, palette: { primary, accent, dark, font? } | null } — null remove a paleta.
 */
export async function PUT(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as { siteId?: string; palette?: unknown };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);

    const palette = body.palette === null ? null : readSitePalette({ palette: body.palette });
    if (body.palette !== null && !palette) {
      return NextResponse.json(
        { error: "Paleta inválida. Use 3 cores no formato #RRGGBB (base, destaque e fundo escuro)." },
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
    const nextConfig: Record<string, unknown> = { ...current };
    if (palette) nextConfig.palette = palette;
    else delete nextConfig.palette;

    const { error } = await ctx.supabase
      .from("sites")
      .update({ vertical_config: nextConfig })
      .eq("id", siteId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, palette });
  } catch (err) {
    return authErrorResponse(err);
  }
}
