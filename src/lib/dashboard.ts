import type { SupabaseClient } from "@supabase/supabase-js";
import { getIntegrationSummaryForSite, normalizeGa4Checklist } from "./integrations";
import type {
  DashboardPayload,
  EditorialPautaRecord,
  SiteAnnotationRecord,
  SiteRecord,
} from "./types";
import { cleanPath } from "./url-normalizer";
import { contactKind } from "./contact-events";
import { calcularImpacto, type DiaGsc } from "./marco-impact";

const CONTACT_LABELS: Record<string, string> = {
  clique_whatsapp: "Cliques no WhatsApp",
  link_whatsapp: "Cliques em link de WhatsApp (medidos pelo GA4)",
  generate_lead: "Formulários / Diagnóstico (generate_lead)",
  lead_contato_site: "Contato do Site (lead_contato_site)",
  analisador_start: "Diagnóstico Grátis Iniciado (analisador_start)",
  analisador_complete: "Diagnóstico Grátis Concluído (analisador_complete)",
};

export async function getDashboardPayload(
  supabase: SupabaseClient,
  siteId: string
): Promise<DashboardPayload> {
  const { data: sitesData, error: sitesErr } = await supabase
    .from("sites")
    .select("*")
    .order("created_at", { ascending: true });

  if (sitesErr || !sitesData || sitesData.length === 0) {
    throw new Error(sitesErr?.message || "Nenhum site encontrado.");
  }

  const sites = sitesData as unknown as SiteRecord[];
  const site = sites.find((s) => s.id === siteId) ?? sites[0];
  const ga4Checklist = normalizeGa4Checklist(site.ga4_checklist);

  const countTable = async (table: string, isDemo: boolean): Promise<number> => {
    const { count } = await supabase
      .from(table)
      .select("id", { count: "exact", head: true })
      .eq("site_id", site.id)
      .eq("is_demo", isDemo);
    return count ?? 0;
  };

  const [
    realDaily,
    realPage,
    realQuery,
    realContact,
    realAi,
    demoDaily,
    demoPage,
    demoQuery,
    demoContact,
    demoAi,
  ] = await Promise.all([
    countTable("gsc_daily_metrics", false),
    countTable("gsc_page_metrics", false),
    countTable("gsc_query_metrics", false),
    countTable("ga4_contact_events", false),
    countTable("ga4_ai_sessions", false),
    countTable("gsc_daily_metrics", true),
    countTable("gsc_page_metrics", true),
    countTable("gsc_query_metrics", true),
    countTable("ga4_contact_events", true),
    countTable("ga4_ai_sessions", true),
  ]);

  const realCount = realDaily + realPage + realQuery + realContact + realAi;
  const demoCount = demoDaily + demoPage + demoQuery + demoContact + demoAi;

  const hasRealData = realCount > 0;
  const activeDemoFlag = hasRealData ? false : demoCount > 0;
  const isDemoData = !hasRealData && demoCount > 0;
  const hasMetrics = hasRealData || isDemoData;

  const today = new Date();
  const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  // Parallel fetch of site metadata, editorial, audit, integrations, and metric rows
  const [
    annotationsRes,
    silosRes,
    postsRes,
    pautasRes,
    auditRes,
    integrationsSummary,
    targetQueriesRes,
    dailyMetricsRes,
    currQueryMetricsRes,
    prevQueryMetricsRes,
    currPageMetricsRes,
    prevPageMetricsRes,
    contactEventsRes,
    aiSessionsRes,
    searchAppearanceRes,
  ] = await Promise.all([
    supabase
      .from("site_annotations")
      .select("*")
      .eq("site_id", site.id)
      .order("event_date", { ascending: true }),
    supabase.from("silos").select("id, name, role").eq("site_id", site.id),
    supabase
      .from("posts")
      .select("slug, title, published_at, silo_id")
      .eq("site_id", site.id)
      .eq("post_type", "post")
      .order("published_at", { ascending: false }),
    supabase
      .from("editorial_pautas")
      .select("*")
      .eq("site_id", site.id)
      .neq("status", "publicada"),
    supabase
      .from("audit_findings")
      .select("severity")
      .eq("site_id", site.id)
      .neq("status", "resolvida"),
    getIntegrationSummaryForSite(supabase, site.id),
    supabase
      .from("target_queries")
      .select("id, query, target_url, silo_id")
      .eq("site_id", site.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("gsc_daily_metrics")
      .select("*")
      .eq("site_id", site.id)
      .eq("is_demo", activeDemoFlag)
      .order("metric_date", { ascending: true }),
    supabase
      .from("gsc_query_metrics")
      .select("query, clicks, impressions, ctr, position, is_brand")
      .eq("site_id", site.id)
      .eq("period_label", "current")
      .eq("is_demo", activeDemoFlag),
    supabase
      .from("gsc_query_metrics")
      .select("query, position")
      .eq("site_id", site.id)
      .eq("period_label", "previous")
      .eq("is_demo", activeDemoFlag),
    supabase
      .from("gsc_page_metrics")
      .select("page_path, clicks, impressions, position, is_first_impression")
      .eq("site_id", site.id)
      .eq("period_label", "current")
      .eq("is_demo", activeDemoFlag),
    supabase
      .from("gsc_page_metrics")
      .select("page_path, clicks, impressions")
      .eq("site_id", site.id)
      .eq("period_label", "previous")
      .eq("is_demo", activeDemoFlag),
    supabase
      .from("ga4_contact_events")
      .select("event_date, event_name, landing_page, event_count")
      .eq("site_id", site.id)
      .eq("period_label", "current")
      .eq("is_demo", activeDemoFlag),
    supabase
      .from("ga4_ai_sessions")
      .select("source_name, sessions, contact_events")
      .eq("site_id", site.id)
      .eq("period_label", "current")
      .eq("is_demo", activeDemoFlag),
    supabase
      .from("gsc_search_appearance")
      .select("appearance_type, clicks, impressions")
      .eq("site_id", site.id)
      .eq("period_label", "current")
      .eq("is_demo", activeDemoFlag),
  ]);

  const annotations = (annotationsRes.data || []) as SiteAnnotationRecord[];
  const siloNameById = new Map<string, string>();
  for (const s of (silosRes.data || []) as Array<{ id: string; name: string }>) {
    siloNameById.set(s.id, s.name);
  }

  // Editorial cadence
  const postsRows = (postsRes.data || []) as Array<{
    slug: string;
    title: string;
    published_at: string;
    silo_id: string | null;
  }>;
  const latestPost = postsRows[0];
  let daysSinceLastPost: number | null = null;
  if (latestPost?.published_at) {
    const lastDt = new Date(`${latestPost.published_at.slice(0, 10)}T12:00:00Z`);
    if (!Number.isNaN(lastDt.getTime())) {
      daysSinceLastPost = Math.max(
        0,
        Math.round((today.getTime() - lastDt.getTime()) / (1000 * 60 * 60 * 24))
      );
    }
  }
  const postsLast30Days = postsRows.filter(
    (p) => p.published_at && p.published_at >= thirtyDaysAgo
  ).length;

  const openPautas = (pautasRes.data || []) as EditorialPautaRecord[];
  const upcomingPlanned = openPautas
    .filter((p) => p.scheduled_date !== null)
    .sort((a, b) => (a.scheduled_date || "").localeCompare(b.scheduled_date || ""))
    .slice(0, 4)
    .map((p) => ({
      ...p,
      silo_name: p.silo_id ? siloNameById.get(p.silo_id) ?? null : null,
    }));
  const ideasCount = openPautas.filter((p) => p.scheduled_date === null).length;

  // Audit summary
  const auditSummary = {
    critico: 0,
    alto: 0,
    medio: 0,
    baixo: 0,
    totalOpen: 0,
  };
  for (const row of (auditRes.data || []) as Array<{ severity: string }>) {
    if (row.severity === "critico") auditSummary.critico += 1;
    else if (row.severity === "alto") auditSummary.alto += 1;
    else if (row.severity === "medio") auditSummary.medio += 1;
    else if (row.severity === "baixo") auditSummary.baixo += 1;
    auditSummary.totalOpen += 1;
  }

  // Post lookup by normalized path
  const postMap = new Map<string, { title: string; siloName: string | null }>();
  for (const row of postsRows) {
    postMap.set(cleanPath(row.slug), {
      title: row.title,
      siloName: row.silo_id ? siloNameById.get(row.silo_id) ?? null : null,
    });
  }

  // 1. Cliques orgânicos (time series aggregated by metric_date)
  const dailyAgg = new Map<string, number>();
  for (const r of (dailyMetricsRes.data || []) as Array<{
    metric_date: string;
    clicks: number;
  }>) {
    dailyAgg.set(r.metric_date, (dailyAgg.get(r.metric_date) ?? 0) + Number(r.clicks || 0));
  }
  const dailyRows = Array.from(dailyAgg.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, clicks]) => ({ date, clicks }));

  const last30Daily = dailyRows.slice(-30);
  const prev30Daily = dailyRows.length >= 60 ? dailyRows.slice(-60, -30) : [];
  const totalOrganicClicks = last30Daily.reduce((acc, r) => acc + r.clicks, 0);
  const previousOrganicClicks =
    prev30Daily.length > 0 ? prev30Daily.reduce((acc, r) => acc + r.clicks, 0) : null;

  // 2. Cliques sem marca vs com marca
  const currQueryRowsRaw = (currQueryMetricsRes.data || []) as Array<{
    query: string;
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
    is_brand: boolean;
  }>;

  let brandClicks = 0;
  let nonBrandClicks = 0;
  for (const r of currQueryRowsRaw) {
    if (r.is_brand) brandClicks += Number(r.clicks || 0);
    else nonBrandClicks += Number(r.clicks || 0);
  }
  const totalQueryClicks = brandClicks + nonBrandClicks;
  const brandSplit = {
    nonBrandClicks,
    brandClicks,
    nonBrandPct:
      totalQueryClicks > 0 ? Math.round((nonBrandClicks / totalQueryClicks) * 1000) / 10 : 0,
    brandPct:
      totalQueryClicks > 0 ? Math.round((brandClicks / totalQueryClicks) * 1000) / 10 : 0,
  };

  // 3. Consultas em posição 8 a 20 (faixa 4-20 para toggle 8-20 vs 4-15)
  const targetQueryDefs = (targetQueriesRes.data || []) as Array<{
    id: string;
    query: string;
    target_url: string | null;
    silo_id: string | null;
  }>;
  const targetUrlLookup = new Map<string, string>();
  for (const tq of targetQueryDefs) {
    if (tq.target_url) {
      targetUrlLookup.set(tq.query.trim().toLowerCase(), tq.target_url);
    }
  }

  const opportunityQueries = currQueryRowsRaw
    .filter((q) => !q.is_brand && q.position >= 4 && q.position <= 20)
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 30)
    .map((q) => {
      const qKey = q.query.trim().toLowerCase();
      let suggestedUrl: string | null = targetUrlLookup.get(qKey) ?? null;
      if (!suggestedUrl) {
        const tokens = qKey.split(/\s+/).filter((t) => t.length >= 4);
        for (const [slug, meta] of postMap.entries()) {
          const hay = `${slug} ${meta.title}`.toLowerCase();
          if (
            tokens.length > 0 &&
            tokens.filter((t) => hay.includes(t)).length >= Math.min(2, tokens.length)
          ) {
            suggestedUrl = slug;
            break;
          }
        }
      }
      return {
        query: q.query,
        clicks: Number(q.clicks || 0),
        impressions: Number(q.impressions || 0),
        ctr: Number(q.ctr || 0),
        position: Number(q.position || 0),
        suggestedUrl,
      };
    });

  // 4. Posição das consultas-alvo
  const currQMap = new Map<
    string,
    { clicks: number; impressions: number; position: number }
  >();
  for (const r of currQueryRowsRaw) {
    currQMap.set(r.query.trim().toLowerCase(), {
      clicks: Number(r.clicks || 0),
      impressions: Number(r.impressions || 0),
      position: Number(r.position || 0),
    });
  }
  const prevQMap = new Map<string, number>();
  for (const r of (prevQueryMetricsRes.data || []) as Array<{
    query: string;
    position: number;
  }>) {
    prevQMap.set(r.query.trim().toLowerCase(), Number(r.position || 0));
  }

  const targetQueriesTracking = targetQueryDefs.map((tq) => {
    const key = tq.query.trim().toLowerCase();
    const curr = currQMap.get(key);
    const prevPos = prevQMap.get(key);
    return {
      id: tq.id,
      query: tq.query,
      siloName: tq.silo_id ? siloNameById.get(tq.silo_id) ?? null : null,
      targetUrl: tq.target_url,
      position: curr ? curr.position : null,
      previousPosition: prevPos ?? null,
      clicks: curr ? curr.clicks : null,
      impressions: curr ? curr.impressions : null,
    };
  });

  // 5. CTR em páginas com alta impressão (aggregated by page_path)
  const currPageAgg = new Map<
    string,
    {
      clicks: number;
      impressions: number;
      posSum: number;
      posCount: number;
      isFirstImpression: boolean;
    }
  >();
  for (const r of (currPageMetricsRes.data || []) as Array<{
    page_path: string;
    clicks: number;
    impressions: number;
    position: number;
    is_first_impression: boolean;
  }>) {
    const p = cleanPath(r.page_path);
    const cur = currPageAgg.get(p) ?? {
      clicks: 0,
      impressions: 0,
      posSum: 0,
      posCount: 0,
      isFirstImpression: false,
    };
    cur.clicks += Number(r.clicks || 0);
    cur.impressions += Number(r.impressions || 0);
    cur.posSum += Number(r.position || 0);
    cur.posCount += 1;
    if (r.is_first_impression) cur.isFirstImpression = true;
    currPageAgg.set(p, cur);
  }

  const currPageRows = Array.from(currPageAgg.entries())
    .map(([page_path, v]) => ({
      page_path,
      clicks: v.clicks,
      impressions: v.impressions,
      position: v.posCount > 0 ? v.posSum / v.posCount : 0,
      is_first_impression: v.isFirstImpression,
    }))
    .sort((a, b) => b.impressions - a.impressions);

  const prevPageAgg = new Map<string, { clicks: number; impressions: number }>();
  for (const r of (prevPageMetricsRes.data || []) as Array<{
    page_path: string;
    clicks: number;
    impressions: number;
  }>) {
    const p = cleanPath(r.page_path);
    const cur = prevPageAgg.get(p) ?? { clicks: 0, impressions: 0 };
    cur.clicks += Number(r.clicks || 0);
    cur.impressions += Number(r.impressions || 0);
    prevPageAgg.set(p, cur);
  }

  const highImpressionCtrPages = currPageRows.slice(0, 10).map((r) => {
    const meta = postMap.get(r.page_path);
    return {
      pagePath: r.page_path,
      postTitle: meta?.title ?? null,
      siloName: meta?.siloName ?? null,
      impressions: r.impressions,
      clicks: r.clicks,
      ctr: r.impressions > 0 ? r.clicks / r.impressions : 0,
      position: Math.round(r.position * 10) / 10,
    };
  });

  // 6. Maiores altas e quedas por página
  const allPaths = new Set<string>([...currPageAgg.keys(), ...prevPageAgg.keys()]);
  const movers = Array.from(allPaths)
    .map((p) => {
      const currClicks = currPageAgg.get(p)?.clicks ?? 0;
      const previousClicks = prevPageAgg.get(p)?.clicks ?? 0;
      const deltaClicks = currClicks - previousClicks;
      const deltaPct =
        previousClicks > 0 ? Math.round((deltaClicks / previousClicks) * 1000) / 10 : null;
      const meta = postMap.get(p);
      return {
        pagePath: p,
        postTitle: meta?.title ?? null,
        currentClicks: currClicks,
        previousClicks,
        deltaClicks,
        deltaPct,
      };
    })
    .filter((m) => m.previousClicks > 0 || m.currentClicks > 0);

  const risers = movers
    .filter((m) => m.deltaClicks > 0)
    .sort((a, b) => b.deltaClicks - a.deltaClicks)
    .slice(0, 6);

  const fallers = movers
    .filter((m) => m.deltaClicks < 0)
    .sort((a, b) => a.deltaClicks - b.deltaClicks)
    .slice(0, 6);

  // 7. Páginas com primeira impressão
  const hasPrevPages = prevPageAgg.size > 0;
  const firstImpressionPages = currPageRows
    .filter((r) => {
      const prev = prevPageAgg.get(r.page_path);
      return r.is_first_impression || (hasPrevPages && (!prev || prev.impressions === 0));
    })
    .map((r) => {
      const meta = postMap.get(r.page_path);
      return {
        pagePath: r.page_path,
        postTitle: meta?.title ?? null,
        siloName: meta?.siloName ?? null,
        impressions: r.impressions,
        clicks: r.clicks,
        position: Math.round(r.position * 10) / 10,
      };
    })
    .sort((a, b) => b.impressions - a.impressions);

  // 8. Eventos de contato (GA4) & 9. Contato por página de entrada
  const contactRows = (contactEventsRes.data || []) as Array<{
    event_date: string;
    event_name: string;
    landing_page: string;
    event_count: number;
  }>;

  const contactByEventMap = new Map<string, number>();
  const contactSeriesMap = new Map<string, number>();
  const landingAgg = new Map<
    string,
    { cliqueWhatsapp: number; formulario: number; total: number }
  >();

  for (const r of contactRows) {
    const cnt = Number(r.event_count || 0);
    contactByEventMap.set(r.event_name, (contactByEventMap.get(r.event_name) ?? 0) + cnt);
    contactSeriesMap.set(r.event_date, (contactSeriesMap.get(r.event_date) ?? 0) + cnt);

    const lp = cleanPath(r.landing_page);
    const current = landingAgg.get(lp) ?? {
      cliqueWhatsapp: 0,
      formulario: 0,
      total: 0,
    };
    const kind = contactKind(r.event_name);
    if (kind === "whatsapp") current.cliqueWhatsapp += cnt;
    else if (kind === "formulario") current.formulario += cnt;
    current.total += cnt;
    landingAgg.set(lp, current);
  }

  const trackedEventOrder = ["clique_whatsapp", "generate_lead", "lead_contato_site"];
  const byEvent = trackedEventOrder.map((ev) => ({
    eventName: ev,
    label: CONTACT_LABELS[ev] || ev,
    count: contactByEventMap.get(ev) ?? 0,
  }));
  for (const [evName, cnt] of contactByEventMap.entries()) {
    if (!trackedEventOrder.includes(evName)) {
      byEvent.push({
        eventName: evName,
        label: CONTACT_LABELS[evName] || evName,
        count: cnt,
      });
    }
  }
  const totalContacts = byEvent.reduce((acc, e) => acc + e.count, 0);

  const contactSeries = Array.from(contactSeriesMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  const contactsByLandingPage = Array.from(landingAgg.entries())
    .map(([landingPage, vals]) => {
      const meta = postMap.get(landingPage);
      return {
        landingPage,
        postTitle: meta?.title ?? null,
        siloName: meta?.siloName ?? null,
        ...vals,
      };
    })
    .sort((a, b) => b.total - a.total);

  // 10. Sessões vindas de IAs (GEO) + optional Search Appearance
  const aiAgg = new Map<string, { sessions: number; contactEvents: number }>();
  for (const r of (aiSessionsRes.data || []) as Array<{
    source_name: string;
    sessions: number;
    contact_events: number;
  }>) {
    const cur = aiAgg.get(r.source_name) ?? { sessions: 0, contactEvents: 0 };
    cur.sessions += Number(r.sessions || 0);
    cur.contactEvents += Number(r.contact_events || 0);
    aiAgg.set(r.source_name, cur);
  }
  const aiRows = Array.from(aiAgg.entries())
    .map(([sourceName, v]) => ({ sourceName, ...v }))
    .sort((a, b) => b.sessions - a.sessions);

  const appAgg = new Map<string, { clicks: number; impressions: number }>();
  for (const r of (searchAppearanceRes.data || []) as Array<{
    appearance_type: string;
    clicks: number;
    impressions: number;
  }>) {
    const cur = appAgg.get(r.appearance_type) ?? { clicks: 0, impressions: 0 };
    cur.clicks += Number(r.clicks || 0);
    cur.impressions += Number(r.impressions || 0);
    appAgg.set(r.appearance_type, cur);
  }
  const searchAppearanceRows = Array.from(appAgg.entries())
    .map(([appearanceType, v]) => ({ appearanceType, ...v }))
    .sort((a, b) => b.impressions - a.impressions);

  return {
    site,
    sites,
    ga4Checklist,
    hasMetrics,
    isDemoData,
    hasRealData,
    annotations: annotations.map((ann) => ({
      ...ann,
      impacto: ann.page_path
        ? undefined
        : calcularImpacto(ann.event_date, (dailyMetricsRes.data || []) as DiaGsc[]),
    })),
    cadence: {
      lastPublishedDate: latestPost?.published_at ?? null,
      lastPublishedTitle: latestPost?.title ?? null,
      daysSinceLastPost,
      postsLast30Days,
      targetPerWeek: site.cadence_days ? site.cadence_days.split(",").length : 2,
      cadenceLabel:
        site.cadence_days === "ter,qui" ? "Terça e Quinta" : site.cadence_days || "Semanal",
      upcomingPlanned,
      ideasCount,
    },
    auditSummary,
    integrationsSummary,
    metrics: {
      // O banco guarda ~16 meses (para os marcos); o gráfico segue mostrando 60 dias.
      organicClicksSeries: activeDemoFlag ? dailyRows : dailyRows.slice(-60),
      totalOrganicClicks,
      previousOrganicClicks,
      brandSplit,
      opportunityQueries,
      targetQueriesTracking,
      highImpressionCtrPages,
      pageMovers: { risers, fallers },
      firstImpressionPages,
      contactEvents: {
        total: totalContacts,
        byEvent,
        series: contactSeries,
      },
      contactsByLandingPage,
      aiSessions: {
        totalSessions: aiRows.reduce((acc, r) => acc + r.sessions, 0),
        totalContacts: aiRows.reduce((acc, r) => acc + r.contactEvents, 0),
        bySource: aiRows,
        searchAppearance: searchAppearanceRows,
      },
    },
  };
}
