import type { SupabaseClient } from "@supabase/supabase-js";
import { isBrandQuery } from "./url-normalizer";
import { insertGscDaily } from "./gsc-daily";

/**
 * Loads an EXPLICITLY FICTIONAL demonstration dataset (is_demo = true)
 * ONLY when the admin clicks "Carregar dataset de demonstração (fictício)".
 * Never overwrites real CSV/API rows (is_demo = false).
 */
export async function loadDemoDataset(
  supabase: SupabaseClient,
  siteId: string
): Promise<{ rowsInserted: number }> {
  const { data: site } = await supabase
    .from("sites")
    .select("brand_regex")
    .eq("id", siteId)
    .maybeSingle();

  const brandRegex =
    (site as { brand_regex?: string } | null)?.brand_regex ||
    "rafael\\s*moura|moura\\s*digital";

  await clearDemoDataset(supabase, siteId);

  // 1. Daily organic clicks
  const dailyRows: Array<Record<string, unknown>> = [];
  const startDate = new Date("2026-08-10T12:00:00Z");
  const endDate = new Date("2026-12-07T12:00:00Z");
  let dayIndex = 0;
  for (let d = new Date(startDate); d <= endDate; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    const dow = d.getUTCDay();
    const weekendDip = dow === 0 || dow === 6 ? 0.65 : 1.0;
    const growthTrend = 24 + dayIndex * 0.24;
    const migrationFactor =
      iso >= "2026-11-16" && iso <= "2026-11-22"
        ? 0.84
        : iso > "2026-11-22"
          ? 1.12
          : 1.0;
    const deterministicWave = ((dayIndex * 7) % 9) - 4;
    const clicks = Math.max(
      8,
      Math.round(growthTrend * weekendDip * migrationFactor + deterministicWave)
    );
    const impressions = clicks * 26 + ((dayIndex * 13) % 45);
    dailyRows.push({
      site_id: siteId,
      metric_date: iso,
      clicks,
      impressions,
      position: Math.round((14 - dayIndex * 0.04 + deterministicWave * 0.15) * 100) / 100,
      is_demo: true,
    });
    dayIndex++;
  }

  // 2. GSC Page metrics
  const demoPages: Array<{
    path: string;
    currClicks: number;
    currImp: number;
    currPos: number;
    prevClicks: number;
    prevImp: number;
    prevPos: number;
    firstImp?: boolean;
  }> = [
    { path: "/blog/quanto-custa-criar-site/", currClicks: 312, currImp: 11400, currPos: 4.8, prevClicks: 248, prevImp: 9600, prevPos: 5.9 },
    { path: "/blog/manutencao-wordpress-o-que-esta-incluso-quanto-custa/", currClicks: 184, currImp: 6200, currPos: 5.2, prevClicks: 141, prevImp: 5100, prevPos: 6.4 },
    { path: "/blog/orcamento-de-site-7-perguntas-antes-de-fechar/", currClicks: 96, currImp: 4120, currPos: 8.1, prevClicks: 0, prevImp: 0, prevPos: 0, firstImp: true },
    { path: "/blog/briefing-de-site-o-que-entregar-antes-do-layout/", currClicks: 58, currImp: 2890, currPos: 9.6, prevClicks: 0, prevImp: 0, prevPos: 0, firstImp: true },
    { path: "/blog/avaliacoes-no-google-como-pedir-e-responder/", currClicks: 44, currImp: 1940, currPos: 10.2, prevClicks: 0, prevImp: 0, prevPos: 0, firstImp: true },
    { path: "/blog/como-aparecer-google-maps-frente-concorrente/", currClicks: 162, currImp: 8900, currPos: 6.8, prevClicks: 138, prevImp: 8100, prevPos: 7.5 },
    { path: "/blog/wix-ou-wordpress-qual-escolher/", currClicks: 119, currImp: 9850, currPos: 9.4, prevClicks: 158, prevImp: 10200, prevPos: 7.9 },
    { path: "/blog/site-lento-prejuizo-como-resolver/", currClicks: 88, currImp: 5400, currPos: 8.7, prevClicks: 121, prevImp: 6100, prevPos: 7.2 },
    { path: "/diagnostico-de-site-gratis/", currClicks: 134, currImp: 3250, currPos: 4.1, prevClicks: 92, prevImp: 2400, prevPos: 5.5 },
    { path: "/manutencao-wordpress/", currClicks: 109, currImp: 4800, currPos: 7.3, prevClicks: 126, prevImp: 4950, prevPos: 6.9 },
    { path: "/blog/tipos-de-site-e-quanto-custa-cada-um/", currClicks: 147, currImp: 7600, currPos: 6.1, prevClicks: 110, prevImp: 6400, prevPos: 7.8 },
    { path: "/blog/desenvolvedor-senior-vs-agencia-sites/", currClicks: 71, currImp: 3180, currPos: 7.4, prevClicks: 95, prevImp: 3700, prevPos: 6.3 },
    { path: "/blog/analisador-de-seo-como-ler-o-relatorio/", currClicks: 39, currImp: 1620, currPos: 11.4, prevClicks: 0, prevImp: 0, prevPos: 0, firstImp: true },
    { path: "/web-designer-sul-de-minas-gerais/", currClicks: 64, currImp: 1450, currPos: 3.4, prevClicks: 59, prevImp: 1380, prevPos: 3.7 },
  ];

  const pageRows: Array<Record<string, unknown>> = [];
  for (const p of demoPages) {
    const currCtr = p.currImp > 0 ? p.currClicks / p.currImp : 0;
    pageRows.push({
      site_id: siteId,
      period_label: "current",
      period_start: "2026-11-08",
      period_end: "2026-12-07",
      page_path: p.path,
      clicks: p.currClicks,
      impressions: p.currImp,
      ctr: currCtr,
      position: p.currPos,
      is_first_impression: Boolean(p.firstImp),
      is_demo: true,
    });
    if (!p.firstImp && p.prevImp > 0) {
      pageRows.push({
        site_id: siteId,
        period_label: "previous",
        period_start: "2026-10-09",
        period_end: "2026-11-07",
        page_path: p.path,
        clicks: p.prevClicks,
        impressions: p.prevImp,
        ctr: p.prevClicks / p.prevImp,
        position: p.prevPos,
        is_first_impression: false,
        is_demo: true,
      });
    }
  }

  // 3. GSC Query metrics
  const demoQueries: Array<{ q: string; c: number; i: number; pos: number; prevPos?: number }> = [
    { q: "rafael moura", c: 148, i: 410, pos: 1.2, prevPos: 1.3 },
    { q: "rafael moura sites", c: 62, i: 145, pos: 1.1, prevPos: 1.2 },
    { q: "moura digital", c: 39, i: 112, pos: 1.8, prevPos: 2.0 },
    { q: "quanto custa criar um site", c: 184, i: 6420, pos: 5.1, prevPos: 6.8 },
    { q: "orcamento de site", c: 68, i: 3180, pos: 8.6, prevPos: 12.4 },
    { q: "manutencao wordpress", c: 91, i: 4150, pos: 9.2, prevPos: 8.5 },
    { q: "briefing de site", c: 41, i: 2210, pos: 11.3, prevPos: 16.0 },
    { q: "como aparecer no google maps", c: 112, i: 5900, pos: 7.4, prevPos: 8.1 },
    { q: "web designer sul de minas", c: 47, i: 690, pos: 3.1, prevPos: 3.6 },
    { q: "diagnostico de site gratis", c: 78, i: 1840, pos: 4.5, prevPos: 6.2 },
    { q: "desenvolvedor wordpress senior", c: 34, i: 1490, pos: 12.8, prevPos: 14.1 },
    { q: "quanto custa manter um site wordpress", c: 29, i: 2640, pos: 10.4 },
    { q: "site institucional ou landing page diferenca", c: 24, i: 2390, pos: 11.8 },
    { q: "migrar wix para wordpress", c: 31, i: 2150, pos: 13.2 },
    { q: "quanto tempo leva para criar um site", c: 37, i: 1980, pos: 9.7 },
    { q: "avaliacoes google meu negocio como pedir", c: 18, i: 1710, pos: 14.6 },
    { q: "remover malware wordpress", c: 22, i: 1640, pos: 15.9 },
    { q: "meu site tem visitas mas nao vende", c: 16, i: 1320, pos: 12.1 },
  ];

  const queryRows: Array<Record<string, unknown>> = [];
  for (const item of demoQueries) {
    const brand = isBrandQuery(item.q, brandRegex);
    const ctr = item.i > 0 ? item.c / item.i : 0;
    queryRows.push({
      site_id: siteId,
      period_label: "current",
      query: item.q,
      clicks: item.c,
      impressions: item.i,
      ctr,
      position: item.pos,
      is_brand: brand,
      is_demo: true,
    });
    if (item.prevPos !== undefined) {
      queryRows.push({
        site_id: siteId,
        period_label: "previous",
        query: item.q,
        clicks: Math.round(item.c * 0.85),
        impressions: Math.round(item.i * 0.9),
        ctr,
        position: item.prevPos,
        is_brand: brand,
        is_demo: true,
      });
    }
  }

  // 4. Search Appearance
  const searchAppRows = [
    { site_id: siteId, period_label: "current", appearance_type: "AI Overviews (Visão Geral criada por IA)", clicks: 48, impressions: 1920, is_demo: true },
    { site_id: siteId, period_label: "current", appearance_type: "AI Mode (Modo IA)", clicks: 14, impressions: 530, is_demo: true },
  ];

  // 5. GA4 Contact Events
  const contactFixtures: Array<[string, string, string, number]> = [
    ["2026-11-12", "clique_whatsapp", "/blog/quanto-custa-criar-site/", 5],
    ["2026-11-15", "generate_lead", "/diagnostico-de-site-gratis/", 3],
    ["2026-11-18", "clique_whatsapp", "/manutencao-wordpress/", 4],
    ["2026-11-20", "lead_contato_site", "/contato/orcamento/", 2],
    ["2026-11-22", "clique_whatsapp", "/blog/manutencao-wordpress-o-que-esta-incluso-quanto-custa/", 4],
    ["2026-11-25", "clique_whatsapp", "/blog/orcamento-de-site-7-perguntas-antes-de-fechar/", 3],
    ["2026-11-27", "generate_lead", "/diagnostico-de-site-gratis/", 4],
    ["2026-11-29", "clique_whatsapp", "/blog/quanto-custa-criar-site/", 6],
    ["2026-12-01", "lead_contato_site", "/como-posso-te-ajudar/", 3],
    ["2026-12-03", "clique_whatsapp", "/web-designer-sul-de-minas-gerais/", 3],
    ["2026-12-05", "clique_whatsapp", "/blog/briefing-de-site-o-que-entregar-antes-do-layout/", 2],
    ["2026-12-07", "generate_lead", "/contato/briefing/", 2],
  ];
  const contactRows = contactFixtures.map(([date, eventName, page, count]) => ({
    site_id: siteId,
    period_label: "current",
    event_date: date,
    event_name: eventName,
    landing_page: page,
    event_count: count,
    is_demo: true,
  }));

  // 6. GA4 AI Sessions
  const aiRows = [
    { site_id: siteId, period_label: "current", source_name: "chatgpt.com", sessions: 46, contact_events: 3, is_demo: true },
    { site_id: siteId, period_label: "current", source_name: "perplexity.ai", sessions: 21, contact_events: 2, is_demo: true },
    { site_id: siteId, period_label: "current", source_name: "claude.ai", sessions: 12, contact_events: 1, is_demo: true },
    { site_id: siteId, period_label: "current", source_name: "gemini.google.com", sessions: 15, contact_events: 1, is_demo: true },
    { site_id: siteId, period_label: "current", source_name: "copilot.microsoft.com", sessions: 6, contact_events: 0, is_demo: true },
  ];

  const results = await Promise.all([
    insertGscDaily(supabase, dailyRows),
    supabase.from("gsc_page_metrics").insert(pageRows),
    supabase.from("gsc_query_metrics").insert(queryRows),
    supabase.from("gsc_search_appearance").insert(searchAppRows),
    supabase.from("ga4_contact_events").insert(contactRows),
    supabase.from("ga4_ai_sessions").insert(aiRows),
  ]);

  for (const r of results) {
    if (r.error) {
      throw new Error(`Erro ao carregar dados demo: ${r.error.message}`);
    }
  }

  const rowsInserted =
    dailyRows.length +
    pageRows.length +
    queryRows.length +
    searchAppRows.length +
    contactRows.length +
    aiRows.length;

  await supabase.from("import_logs").insert({
    site_id: siteId,
    source_type: "demo_bundle",
    filename: "dataset-demonstracao-ficticio.json",
    rows_imported: rowsInserted,
    period_label: "current",
    is_demo: true,
  });

  return { rowsInserted };
}

export async function clearDemoDataset(
  supabase: SupabaseClient,
  siteId: string
): Promise<void> {
  const tables = [
    "gsc_daily_metrics",
    "gsc_page_metrics",
    "gsc_query_metrics",
    "gsc_search_appearance",
    "ga4_contact_events",
    "ga4_ai_sessions",
    "import_logs",
  ];
  await Promise.all(
    tables.map((t) =>
      supabase.from(t).delete().eq("site_id", siteId).eq("is_demo", true)
    )
  );
}
