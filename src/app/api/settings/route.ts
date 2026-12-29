import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import { cleanPath } from "@/lib/url-normalizer";
import { calcularImpacto, type DiaGsc } from "@/lib/marco-impact";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );

    const [
      siteRes,
      silosRes,
      annotationsRes,
      aliasesRes,
      targetQueriesRes,
      objectionsRes,
      taxonomyRes,
      importLogsRes,
    ] = await Promise.all([
      ctx.supabase.from("sites").select("*").eq("id", siteId).single(),
      ctx.supabase
        .from("silos")
        .select("*")
        .eq("site_id", siteId)
        .order("created_at", { ascending: true }),
      ctx.supabase
        .from("site_annotations")
        .select("*")
        .eq("site_id", siteId)
        .order("event_date", { ascending: false }),
      ctx.supabase
        .from("url_aliases")
        .select("*")
        .eq("site_id", siteId)
        .order("created_at", { ascending: false }),
      ctx.supabase
        .from("target_queries")
        .select("*")
        .eq("site_id", siteId)
        .order("created_at", { ascending: true }),
      ctx.supabase
        .from("whatsapp_objections")
        .select("*")
        .eq("site_id", siteId)
        .order("frequency", { ascending: false }),
      ctx.supabase
        .from("controlled_taxonomy")
        .select("*")
        .eq("site_id", siteId)
        .order("type", { ascending: true })
        .order("name", { ascending: true }),
      ctx.supabase
        .from("import_logs")
        .select("*")
        .eq("site_id", siteId)
        .order("imported_at", { ascending: false })
        .limit(20),
    ]);

    const silos = (silosRes.data || []) as Array<{ id: string; name: string }>;
    const siloNameById = new Map(silos.map((s) => [s.id, s.name]));

    const targetQueries = (targetQueriesRes.data || []).map((tq) => ({
      ...tq,
      silo_name: tq.silo_id ? siloNameById.get(tq.silo_id) ?? null : null,
    }));

    const objections = (objectionsRes.data || []).map((wo) => ({
      ...wo,
      silo_name: wo.silo_id ? siloNameById.get(wo.silo_id) ?? null : null,
    }));

    // Série diária para o "antes e depois" dos marcos; sem dado real, usa o demo (como o Painel).
    const lerSerie = (isDemo: boolean) =>
      ctx.supabase
        .from("gsc_daily_metrics")
        .select("*")
        .eq("site_id", siteId)
        .eq("is_demo", isDemo)
        .order("metric_date", { ascending: true });
    let serie = (await lerSerie(false)).data ?? [];
    if (serie.length === 0) serie = (await lerSerie(true)).data ?? [];
    const annotations = (annotationsRes.data || []).map((ann) => ({
      ...ann,
      // Marco de página: os números vêm de /api/marcos, ao vivo.
      impacto: ann.page_path ? undefined : calcularImpacto(String(ann.event_date), serie as DiaGsc[]),
    }));

    return NextResponse.json({
      site: siteRes.data,
      silos: silosRes.data || [],
      annotations,
      aliases: aliasesRes.data || [],
      targetQueries,
      objections,
      taxonomy: taxonomyRes.data || [],
      importLogs: importLogsRes.data || [],
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as Record<string, unknown>;
    const entity = String(body.entity || "");
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      body.siteId ? String(body.siteId) : null
    );

    if (entity === "annotation") {
      const pagina = String(body.page_path || "").trim();
      const { data, error } = await ctx.supabase
        .from("site_annotations")
        .insert({
          site_id: siteId,
          event_date: String(body.event_date || ""),
          category: String(body.category || "seo"),
          title: String(body.title || "").trim(),
          description: String(body.description || "").trim(),
          impact_note: body.impact_note ? String(body.impact_note).trim() : null,
          // Só vai quando preenchido: marco do site inteiro funciona mesmo sem a migration 0019.
          ...(pagina && { page_path: cleanPath(pagina) }),
        })
        .select("id")
        .single();
      if (error?.code === "PGRST204") {
        return NextResponse.json({ error: "Falta rodar a migration 0019 no Supabase." }, { status: 500 });
      }
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, id: data.id });
    }

    if (entity === "alias") {
      const oldPath = cleanPath(String(body.old_path || ""));
      const newPath = cleanPath(String(body.new_path || ""));
      const mergeMetrics = Boolean(body.merge_metrics);
      const { data, error } = await ctx.supabase
        .from("url_aliases")
        .upsert(
          {
            site_id: siteId,
            old_path: oldPath,
            new_path: newPath,
            merge_metrics: mergeMetrics,
            note: body.note ? String(body.note).trim() : null,
          },
          { onConflict: "site_id,old_path" }
        )
        .select("id")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, id: data.id });
    }

    if (entity === "target_query") {
      const query = String(body.query || "").trim();
      if (!query) return NextResponse.json({ error: "Consulta obrigatória." }, { status: 400 });
      const { data, error } = await ctx.supabase
        .from("target_queries")
        .upsert(
          {
            site_id: siteId,
            query,
            silo_id: body.silo_id ? String(body.silo_id) : null,
            target_url: body.target_url ? cleanPath(String(body.target_url)) : null,
          },
          { onConflict: "site_id,query" }
        )
        .select("id")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, id: data.id });
    }

    if (entity === "objection") {
      const objection = String(body.objection || "").trim();
      if (!objection) {
        return NextResponse.json({ error: "Objeção obrigatória." }, { status: 400 });
      }
      const { data, error } = await ctx.supabase
        .from("whatsapp_objections")
        .insert({
          site_id: siteId,
          objection,
          silo_id: body.silo_id ? String(body.silo_id) : null,
          frequency: Number(body.frequency || 1),
          pauta_idea: body.pauta_idea ? String(body.pauta_idea).trim() : null,
        })
        .select("id")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, id: data.id });
    }

    if (entity === "taxonomy") {
      const name = String(body.name || "").trim();
      const type = body.type === "tag" ? "tag" : "category";
      if (!name) return NextResponse.json({ error: "Nome obrigatório." }, { status: 400 });
      const slug = name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const { data, error } = await ctx.supabase
        .from("controlled_taxonomy")
        .upsert(
          {
            site_id: siteId,
            type,
            name,
            slug,
            silo_id: body.silo_id ? String(body.silo_id) : null,
          },
          { onConflict: "site_id,type,slug" }
        )
        .select("id")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, id: data.id });
    }

    return NextResponse.json({ error: `Entidade desconhecida: ${entity}` }, { status: 400 });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const entity = request.nextUrl.searchParams.get("entity") || "";
    const id = request.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID inválido." }, { status: 400 });

    const tableMap: Record<string, string> = {
      annotation: "site_annotations",
      alias: "url_aliases",
      target_query: "target_queries",
      objection: "whatsapp_objections",
      taxonomy: "controlled_taxonomy",
    };
    const table = tableMap[entity];
    if (!table) return NextResponse.json({ error: "Entidade inválida." }, { status: 400 });

    const { error } = await ctx.supabase.from(table).delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
