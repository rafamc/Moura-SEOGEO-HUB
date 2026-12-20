import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import { cleanPath } from "@/lib/url-normalizer";
import type { ServiceItemRecord, ServicosResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

interface GscRow {
  page_path: string;
  clicks: number | null;
  impressions: number | null;
  ctr: number | null;
  position: number | null;
}

/**
 * Itens do site que NÃO são post de blog (serviços, páginas, outros post types),
 * cruzados com o Search Console por página.
 *
 * Analogia WP: é um "WP_Query com post_type != 'post'" + um JOIN com a tabela de métricas
 * pela URL (a ligação é o caminho normalizado, igual ao slug salvo no sync).
 *
 * Só usa métricas REAIS (is_demo = false): serviço com número de demonstração enganaria o cliente.
 */
export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );

    const [siteRes, itemsRes, currentRes, previousRes, silosRes] = await Promise.all([
      ctx.supabase.from("sites").select("id, name, domain, sync_post_types").eq("id", siteId).single(),
      ctx.supabase
        .from("posts")
        .select("id, wp_id, post_type, title, slug, status, published_at, synced_at, target_silo_id")
        .eq("site_id", siteId)
        .neq("post_type", "post")
        .order("title", { ascending: true }),
      ctx.supabase
        .from("gsc_page_metrics")
        .select("page_path, clicks, impressions, ctr, position")
        .eq("site_id", siteId)
        .eq("period_label", "current")
        .eq("is_demo", false),
      ctx.supabase
        .from("gsc_page_metrics")
        .select("page_path, clicks, impressions, ctr, position")
        .eq("site_id", siteId)
        .eq("period_label", "previous")
        .eq("is_demo", false),
      ctx.supabase.from("silos").select("id, name").eq("site_id", siteId).order("name"),
    ]);

    const current = (currentRes.data || []) as GscRow[];
    const previous = (previousRes.data || []) as GscRow[];
    const hasGsc = current.length > 0;

    // page_path do GSC já vem normalizado (barra no fim, minúsculo); cleanPath garante o mesmo formato.
    const currentByPath = new Map(current.map((r) => [cleanPath(r.page_path), r]));
    const previousByPath = new Map(previous.map((r) => [cleanPath(r.page_path), r]));

    // Índice "último pedaço da URL" -> caminhos do Google. Serve para achar o serviço que o Google
    // lista com outro caminho (ex.: /calibracao-x/ no WP, /servicos/calibracao-x/ no Google).
    const lastSeg = (p: string) => p.split("/").filter(Boolean).pop() ?? "";
    const rawItems = (itemsRes.data || []) as Array<Record<string, unknown>>;
    const itemPaths = new Set(rawItems.map((p) => cleanPath(String(p.slug))));
    const orphanBySeg = new Map<string, string>();
    for (const r of current) {
      const cp = cleanPath(r.page_path);
      if (!itemPaths.has(cp) && lastSeg(cp)) orphanBySeg.set(lastSeg(cp), cp);
    }

    const items: ServiceItemRecord[] = (
      (itemsRes.data || []) as Array<Record<string, unknown>>
    ).map((p) => {
      const path = cleanPath(String(p.slug));
      const cur = currentByPath.get(path);
      const prev = previousByPath.get(path);
      const alt = !cur ? orphanBySeg.get(lastSeg(path)) ?? null : null;
      return {
        id: String(p.id),
        wp_id: p.wp_id !== null && p.wp_id !== undefined ? Number(p.wp_id) : null,
        post_type: String(p.post_type),
        title: String(p.title),
        path,
        status: String(p.status),
        published_at: p.published_at ? String(p.published_at) : null,
        synced_at: p.synced_at ? String(p.synced_at) : null,
        // null = a página não apareceu no GSC no período (diferente de "0 cliques").
        gsc: cur
          ? {
              clicks: Math.round(cur.clicks ?? 0),
              impressions: Math.round(cur.impressions ?? 0),
              ctr: Number(cur.ctr ?? 0),
              position: Number(cur.position ?? 0),
              previous_clicks: prev ? Math.round(prev.clicks ?? 0) : null,
              previous_impressions: prev ? Math.round(prev.impressions ?? 0) : null,
            }
          : null,
        google_alt_path: alt,
        target_silo_id: p.target_silo_id ? String(p.target_silo_id) : null,
      };
    });

    const body: ServicosResponse = {
      site: siteRes.data
        ? {
            id: String(siteRes.data.id),
            name: String(siteRes.data.name),
            domain: String(siteRes.data.domain),
            sync_post_types: Array.isArray(siteRes.data.sync_post_types)
              ? (siteRes.data.sync_post_types as string[])
              : ["post"],
          }
        : null,
      items,
      silos: ((silosRes.data || []) as Array<{ id: string; name: string }>).map((s) => ({
        id: String(s.id),
        name: String(s.name),
      })),
      hasGsc,
    };
    return NextResponse.json(body);
  } catch (err) {
    return authErrorResponse(err);
  }
}

/**
 * Define (ou limpa) o "Silo de destino" de um serviço/página.
 * Só mexe em target_silo_id: nunca em silo_id, para o serviço não contar como post do silo.
 */
export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as {
      siteId?: string;
      id?: string;
      target_silo_id?: string | null;
    };
    if (!body.id) return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);
    const siloId = body.target_silo_id || null;

    // O silo precisa ser do mesmo site (nunca ligar a um silo de outro cliente).
    if (siloId) {
      const { data: silo } = await ctx.supabase
        .from("silos")
        .select("id")
        .eq("id", siloId)
        .eq("site_id", siteId)
        .maybeSingle();
      if (!silo) return NextResponse.json({ error: "Silo não pertence a este site." }, { status: 400 });
    }

    const { error } = await ctx.supabase
      .from("posts")
      .update({ target_silo_id: siloId })
      .eq("id", body.id)
      .eq("site_id", siteId)
      .neq("post_type", "post");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
