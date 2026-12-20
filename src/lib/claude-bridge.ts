import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildActionDedupeKey,
  buildStableFindingId,
  normalizeDomain,
  normalizeFindingUrl,
  slugifyAscii,
} from "./bridge-ids";
import { cleanPath } from "./url-normalizer";
import type {
  AuditFindingRecord,
  BridgeExportFinding,
  BridgeExportMetric,
  BridgeExportPayload,
  BridgeExportSite,
  BridgeFindingArea,
  BridgeImportActionPreview,
  BridgeImportApplyResult,
  BridgeImportEvaluationPreview,
  BridgeImportPreview,
  BridgeReturnAction,
  BridgeReturnEvaluation,
  BridgeReturnPayload,
  ClaudeActionRecord,
  ClaudeActionStatus,
  ClaudeBridgeLogRecord,
  ClaudeEvaluationRecord,
  ClaudeVeredito,
  SiteRecord,
} from "./types";

export {
  buildActionDedupeKey,
  buildStableFindingId,
  normalizeDomain,
  normalizeFindingUrl,
  slugifyAscii,
};

const ALLOWED_VEREDITOS = new Set<ClaudeVeredito>([
  "util",
  "ja_sabia",
  "ruido",
  "falso",
]);

const ALLOWED_ACTION_STATUSES = new Set<ClaudeActionStatus>([
  "aberta",
  "em_andamento",
  "concluida",
]);

const FINDING_STATUS_ORDER: Record<string, number> = {
  aberta: 0,
  em_correcao: 1,
  resolvida: 2,
};

const FINDING_SEVERITY_ORDER: Record<string, number> = {
  critico: 0,
  alto: 1,
  medio: 2,
  baixo: 3,
};

const ACTION_STATUS_ORDER: Record<string, number> = {
  aberta: 0,
  em_andamento: 1,
  concluida: 2,
};

function toIsoOrNull(rawDate: string | null | undefined): string | null {
  if (!rawDate || !rawDate.trim()) return null;
  const trimmed = rawDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T00:00:00.000Z`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function isValidIsoDateYmd(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function classifyFindingArea(
  category: string,
  url: string,
  title: string
): BridgeFindingArea {
  const hay = `${category} ${url} ${title}`.toLowerCase();
  if (
    /geo|llms\.txt|json-ld|schema|faqpage|crawler|gptbot|claudebot|perplexity/i.test(
      category
    ) ||
    /\/llms\.txt|application\/ld\+json|faqpage/i.test(hay)
  ) {
    return "geo";
  }
  if (
    /coleta|ga4|gtm|convers|cta|comercial|whatsapp|lead|pre[çc]o/i.test(category) ||
    /coleta ga4|clique_whatsapp|pre[çc]o no ar/i.test(hay)
  ) {
    return "conversao";
  }
  return "seo";
}

function buildVerificationHint(
  category: string,
  fullUrl: string,
  title: string
): string {
  const cat = category.toLowerCase();
  const hay = `${cat} ${fullUrl} ${title}`.toLowerCase();

  if (cat.includes("json-ld") || cat.includes("schema") || hay.includes("ld+json")) {
    return `Executar curl -s "${fullUrl}?_chk=1" e inspecionar todos os blocos <script type="application/ld+json"> no Rich Results Test ou validador JSON.`;
  }
  if (hay.includes("/llms.txt") || cat.includes("llms")) {
    return `Abrir ${fullUrl} no navegador ou executar curl -s "${fullUrl}?_chk=1" e conferir quais páginas estão listadas em destaque.`;
  }
  if (hay.includes("/robots.txt") || cat.includes("crawler")) {
    return `Executar curl -s "${fullUrl}?_chk=1" e conferir as regras User-agent/Disallow para GPTBot, ClaudeBot, PerplexityBot e Google-Extended.`;
  }
  if (hay.includes("sitemap") || cat.includes("indexa")) {
    return `Abrir ${fullUrl} (ou executar curl -s "${fullUrl}?_chk=1") e verificar os sub-sitemaps listados, checando se attachment-sitemap.xml ainda aparece.`;
  }
  if (cat.includes("coleta") || cat.includes("ga4") || hay.includes("ga4")) {
    return `Abrir ${fullUrl} em aba anônima (deslogado), abrir DevTools → Rede filtrando por "gtag|gtm|collect" e validar clique_whatsapp no GA4 DebugView.`;
  }
  if (cat.includes("comercial") || hay.includes("preço") || hay.includes("preco")) {
    return `Abrir ${fullUrl} no navegador e conferir os valores publicados na tabela de planos frente às faixas vigentes da proposta comercial.`;
  }
  if (cat.includes("cta") || cat.includes("convers")) {
    return `Abrir ${fullUrl} no navegador, revisar o texto de cada botão/CTA e validar o destino (href) de todos os links de orçamento e WhatsApp.`;
  }
  if (cat.includes("taxonomia")) {
    return `Abrir WordPress → Posts → Categorias e Tags (ou consultar /wp-json/wp/v2/categories e /tags) e comparar com o vocabulário controlado dos silos.`;
  }
  if (cat.includes("links")) {
    return `Inspecionar o HTML de ${fullUrl} (curl -s "${fullUrl}?_chk=1") buscando atributos href externos, quebrados ou de ambiente de rascunho.`;
  }
  return `Executar curl -sI "${fullUrl}?_chk=1" e inspecionar o HTML inicial (<h1>, links e estrutura do DOM) via DevTools ou View Source.`;
}

function buildContactImpact(
  category: string,
  area: BridgeFindingArea,
  title: string,
  details: string
): string {
  const hay = `${category} ${title} ${details}`.toLowerCase();

  if (hay.includes("rascunho") && (hay.includes("json-ld") || hay.includes("ld+json"))) {
    return "Bloco JSON-LD com rascunho interno exposto compromete credibilidade técnica, impede rich results/citações em IAs e prejudica a qualificação de cliques até a página de orçamento.";
  }
  if (hay.includes("claudeusercontent") || category.toLowerCase().includes("links")) {
    return "Link apontando para ambiente externo/rascunho quebra o caminho de conversão e faz visitantes interessados perderem o acesso à página de orçamento.";
  }
  if (
    hay.includes("json-ld") ||
    hay.includes("ld+json") ||
    hay.includes("schema") ||
    hay.includes("faqpage")
  ) {
    return "JSON-LD inválido ou fora de padrão impede rich results no Google e reduz a compreensão da oferta por mecanismos de IA, diminuindo cliques qualificados que viram pedidos de orçamento.";
  }
  if (hay.includes("llms.txt")) {
    return "Destacar páginas jurídicas em vez das páginas comerciais e do diagnóstico grátis reduz a chance de modelos de IA citarem e encaminharem potenciais clientes para páginas de contato.";
  }
  if (hay.includes("crawler") || hay.includes("robots.txt")) {
    return "Bloquear crawlers de IA ou impedir o rastreamento corta a descoberta do conteúdo em respostas generativas e reduz visitas qualificadas de busca.";
  }
  if (hay.includes("ga4") || hay.includes("gtm") || hay.includes("coleta")) {
    return "Sem disparo confiável do GA4/GTM para visitantes não logados, não há atribuição real de quais artigos e páginas geram clique_whatsapp, formulários e oportunidades comerciais.";
  }
  if (hay.includes("preço") || hay.includes("preco") || category.toLowerCase().includes("comercial")) {
    return "Preço desatualizado no ar cria ancoragem errada antes da conversa, atrai pedidos desalinhados do ticket real ou gera perda de confiança no momento do orçamento pelo WhatsApp.";
  }
  if (hay.includes("cta") || area === "conversao") {
    return "CTA com texto trocado ou desalinhado da intenção do leitor gera atrito na etapa de decisão e reduz a taxa de cliques para orçamento ou WhatsApp.";
  }
  if (hay.includes("attachment-sitemap") || hay.includes("sitemap")) {
    return "Excesso de URLs rasas de anexo no sitemap desperdiça orçamento de rastreamento e atrasa a indexação de páginas comerciais e artigos estratégicos que captam leads.";
  }
  if (hay.includes("taxonomia") || hay.includes("tags")) {
    return "Categorias sobrepostas e excesso de tags dispersam autoridade interna entre silos e dificultam a jornada do visitante orgânico até as páginas de serviço.";
  }
  if (hay.includes("h1")) {
    return "Ausência de H1 claro no DOM inicial enfraquece a relevância da página comercial no Google e prejudica a leitura imediata da oferta por quem chega para pedir orçamento.";
  }
  if (hay.includes("footer-widgets")) {
    return "Container de rodapé vazio desperdiça área de navegação secundária para links comerciais, orçamento e WhatsApp no fim da leitura.";
  }
  if (area === "geo") {
    return "Falha de estrutura GEO reduz a visibilidade e citação do site em mecanismos generativos, diminuindo visitas qualificadas com intenção de contratação.";
  }
  return "Problema técnico de SEO reduz a visibilidade orgânica da página e diminui o fluxo de visitantes qualificados até os canais de contato.";
}

async function buildRealMetricsForSite(
  supabase: SupabaseClient,
  site: SiteRecord
): Promise<BridgeExportMetric[]> {
  const siteId = site.id;

  // STRICT RULE: ONLY query is_demo = false. Completely ignore demo rows!
  const [
    dailyRes,
    currQueryRes,
    targetQueriesRes,
    currPageRes,
    prevPageRes,
    ga4ContactRes,
    ga4AiRes,
    postsCountRes,
    findingsRes,
  ] = await Promise.all([
    supabase
      .from("gsc_daily_metrics")
      .select("metric_date, clicks")
      .eq("site_id", siteId)
      .eq("is_demo", false),
    supabase
      .from("gsc_query_metrics")
      .select("query, clicks, position, is_brand")
      .eq("site_id", siteId)
      .eq("period_label", "current")
      .eq("is_demo", false),
    supabase.from("target_queries").select("query").eq("site_id", siteId),
    supabase
      .from("gsc_page_metrics")
      .select("page_path, clicks, impressions, is_first_impression")
      .eq("site_id", siteId)
      .eq("period_label", "current")
      .eq("is_demo", false),
    supabase
      .from("gsc_page_metrics")
      .select("page_path, clicks, impressions")
      .eq("site_id", siteId)
      .eq("period_label", "previous")
      .eq("is_demo", false),
    supabase
      .from("ga4_contact_events")
      .select("landing_page, event_count")
      .eq("site_id", siteId)
      .eq("period_label", "current")
      .eq("is_demo", false),
    supabase
      .from("ga4_ai_sessions")
      .select("sessions")
      .eq("site_id", siteId)
      .eq("period_label", "current")
      .eq("is_demo", false),
    supabase
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("site_id", siteId)
      .eq("post_type", "post")
      .eq("status", "published"),
    supabase.from("audit_findings").select("status").eq("site_id", siteId),
  ]);

  // 1. Cliques orgânicos (28d)
  const dailyAgg = new Map<string, number>();
  for (const r of (dailyRes.data || []) as Array<{ metric_date: string; clicks: number }>) {
    dailyAgg.set(r.metric_date, (dailyAgg.get(r.metric_date) ?? 0) + Number(r.clicks || 0));
  }
  const latest28Dates = Array.from(dailyAgg.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 28);
  const organicClicks28d: number | null =
    latest28Dates.length > 0
      ? latest28Dates.reduce((acc, [, clicks]) => acc + clicks, 0)
      : null;

  // 2, 3, 4. GSC Query metrics (is_demo = false)
  const currQueries = (currQueryRes.data || []) as Array<{
    query: string;
    clicks: number;
    position: number;
    is_brand: boolean;
  }>;
  let nonBrandSharePct: number | null = null;
  let opportunityQueriesCount: number | null = null;
  let trackedTargetQueriesCount: number | null = null;

  if (currQueries.length > 0) {
    let brandClicks = 0;
    let nonBrandClicks = 0;
    let oppCount = 0;
    const querySet = new Set<string>();

    for (const r of currQueries) {
      if (r.is_brand) brandClicks += Number(r.clicks || 0);
      else {
        nonBrandClicks += Number(r.clicks || 0);
        if (r.position >= 8 && r.position <= 20) oppCount++;
      }
      querySet.add(r.query.trim().toLowerCase());
    }
    const totalQClicks = brandClicks + nonBrandClicks;
    nonBrandSharePct =
      totalQClicks > 0 ? Math.round((nonBrandClicks / totalQClicks) * 1000) / 10 : null;
    opportunityQueriesCount = oppCount;

    const targetQueries = (targetQueriesRes.data || []) as Array<{ query: string }>;
    const matchedTargets = new Set<string>();
    for (const tq of targetQueries) {
      const key = tq.query.trim().toLowerCase();
      if (querySet.has(key)) matchedTargets.add(key);
    }
    trackedTargetQueriesCount = matchedTargets.size;
  }

  // 5, 6, 7. GSC Page metrics (is_demo = false)
  const currPageAgg = new Map<
    string,
    { clicks: number; impressions: number; isFirst: boolean }
  >();
  for (const r of (currPageRes.data || []) as Array<{
    page_path: string;
    clicks: number;
    impressions: number;
    is_first_impression: boolean;
  }>) {
    const p = cleanPath(r.page_path);
    const cur = currPageAgg.get(p) ?? { clicks: 0, impressions: 0, isFirst: false };
    cur.clicks += Number(r.clicks || 0);
    cur.impressions += Number(r.impressions || 0);
    if (r.is_first_impression) cur.isFirst = true;
    currPageAgg.set(p, cur);
  }
  const currPages = Array.from(currPageAgg.entries())
    .map(([page_path, v]) => ({ page_path, ...v }))
    .sort((a, b) => b.impressions - a.impressions);

  const prevPageAgg = new Map<string, { clicks: number; impressions: number }>();
  for (const r of (prevPageRes.data || []) as Array<{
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

  let highImpressionAvgCtrPct: number | null = null;
  let risingPagesCount: number | null = null;
  let firstImpressionPagesCount: number | null = null;

  if (currPages.length > 0) {
    const top10 = currPages.slice(0, 10);
    const sumImp = top10.reduce((acc, r) => acc + r.impressions, 0);
    const sumClk = top10.reduce((acc, r) => acc + r.clicks, 0);
    highImpressionAvgCtrPct =
      sumImp > 0 ? Math.round((sumClk / sumImp) * 10000) / 100 : null;

    if (prevPageAgg.size > 0) {
      let risers = 0;
      for (const r of currPages) {
        const prevClicks = prevPageAgg.get(r.page_path)?.clicks ?? 0;
        if (r.clicks > prevClicks) risers++;
      }
      risingPagesCount = risers;
    }

    firstImpressionPagesCount = currPages.filter((r) => {
      const prev = prevPageAgg.get(r.page_path);
      return r.isFirst || (prevPageAgg.size > 0 && (!prev || prev.impressions === 0));
    }).length;
  }

  // 8, 9. GA4 Contact events (is_demo = false)
  const contactRows = (ga4ContactRes.data || []) as Array<{
    landing_page: string;
    event_count: number;
  }>;
  const contactEventsTotal: number | null =
    contactRows.length > 0
      ? contactRows.reduce((acc, r) => acc + Number(r.event_count || 0), 0)
      : null;
  const contactLandingPagesCount: number | null =
    contactRows.length > 0
      ? new Set(contactRows.filter((r) => r.event_count > 0).map((r) => r.landing_page)).size
      : null;

  // 10. GA4 AI sessions (is_demo = false)
  const aiRows = (ga4AiRes.data || []) as Array<{ sessions: number }>;
  const aiSessionsTotal: number | null =
    aiRows.length > 0
      ? aiRows.reduce((acc, r) => acc + Number(r.sessions || 0), 0)
      : null;

  // 11. Real measured inventory: published posts
  const publishedPostsCount: number | null =
    (postsCountRes.count ?? 0) > 0 ? (postsCountRes.count ?? 0) : null;

  // 12. Real measured audit findings (open)
  const findingsList = (findingsRes.data || []) as Array<{ status: string }>;
  const openFindingsCount: number | null =
    findingsList.length > 0
      ? findingsList.filter((f) => f.status !== "resolvida").length
      : null;

  return [
    {
      nome: "Cliques orgânicos (28d)",
      valor: organicClicks28d,
      unidade: "cliques",
      periodo: "28d",
      origem: "api",
      fonte: "Google Search Console",
    },
    {
      nome: "Participação de cliques sem marca",
      valor: nonBrandSharePct,
      unidade: "%",
      periodo: "28d",
      origem: "api",
      fonte: "Google Search Console",
    },
    {
      nome: "Consultas em oportunidade (pos. 8 a 20)",
      valor: opportunityQueriesCount,
      unidade: "consultas",
      periodo: "28d",
      origem: "api",
      fonte: "Google Search Console",
    },
    {
      nome: "Consultas-alvo com posição registrada",
      valor: trackedTargetQueriesCount,
      unidade: "consultas",
      periodo: "28d",
      origem: "api",
      fonte: "Google Search Console",
    },
    {
      nome: "CTR médio em páginas de alta impressão",
      valor: highImpressionAvgCtrPct,
      unidade: "%",
      periodo: "28d",
      origem: "api",
      fonte: "Google Search Console",
    },
    {
      nome: "Páginas em alta de cliques (vs período anterior)",
      valor: risingPagesCount,
      unidade: "paginas",
      periodo: "28d",
      origem: "api",
      fonte: "Google Search Console",
    },
    {
      nome: "Páginas com primeira impressão",
      valor: firstImpressionPagesCount,
      unidade: "paginas",
      periodo: "28d",
      origem: "api",
      fonte: "Google Search Console",
    },
    {
      nome: "Eventos de contato (GA4)",
      valor: contactEventsTotal,
      unidade: "eventos",
      periodo: "28d",
      origem: "api",
      fonte: "Google Analytics 4",
    },
    {
      nome: "Páginas de entrada com evento de contato",
      valor: contactLandingPagesCount,
      unidade: "paginas",
      periodo: "28d",
      origem: "api",
      fonte: "Google Analytics 4",
    },
    {
      nome: "Sessões vindas de IAs (GEO)",
      valor: aiSessionsTotal,
      unidade: "sessoes",
      periodo: "28d",
      origem: "api",
      fonte: "Google Analytics 4",
    },
    {
      nome: "Posts publicados no inventário",
      valor: publishedPostsCount,
      unidade: "posts",
      periodo: "atual",
      origem: "medido",
      fonte: "Inventário WordPress",
    },
    {
      nome: "Achados abertos na auditoria SEO/GEO",
      valor: openFindingsCount,
      unidade: "achados",
      periodo: "atual",
      origem: "medido",
      fonte: "Auditor HTTP/DOM",
    },
  ];
}

export async function buildClaudeExportPayload(
  supabase: SupabaseClient,
  options: { siteId?: string | "all" } = {}
): Promise<BridgeExportPayload> {
  let sites: SiteRecord[] = [];
  if (options.siteId === "all" || options.siteId === undefined) {
    const { data, error } = await supabase
      .from("sites")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    sites = (data || []) as unknown as SiteRecord[];
  } else {
    const { data, error } = await supabase
      .from("sites")
      .select("*")
      .eq("id", options.siteId)
      .maybeSingle();
    if (error || !data) {
      throw new Error(`Site ID ${options.siteId} não encontrado.`);
    }
    sites = [data as unknown as SiteRecord];
  }

  const exportedSites: BridgeExportSite[] = await Promise.all(
    sites.map(async (site) => {
      const dominio = normalizeDomain(site.domain || site.slug);
      const baseOrigin = (site.domain || `https://${dominio}`).replace(/\/$/, "");

      const [findingsRes, metrics] = await Promise.all([
        supabase.from("audit_findings").select("*").eq("site_id", site.id),
        buildRealMetricsForSite(supabase, site),
      ]);

      const findingsRows = ((findingsRes.data || []) as AuditFindingRecord[]).sort((a, b) => {
        const sDiff =
          (FINDING_STATUS_ORDER[a.status] ?? 9) - (FINDING_STATUS_ORDER[b.status] ?? 9);
        if (sDiff !== 0) return sDiff;
        const sevDiff =
          (FINDING_SEVERITY_ORDER[a.severity] ?? 9) -
          (FINDING_SEVERITY_ORDER[b.severity] ?? 9);
        if (sevDiff !== 0) return sevDiff;
        return (a.detected_at || "").localeCompare(b.detected_at || "");
      });

      let latestDt: string | null = null;
      for (const f of findingsRows) {
        const dt = f.updated_at || f.detected_at;
        if (dt && (!latestDt || dt > latestDt)) latestDt = dt;
      }

      const achados: BridgeExportFinding[] = findingsRows.map((f) => {
        const normalizedPath = normalizeFindingUrl(f.url);
        const fullUrl = `${baseOrigin}${normalizedPath}`;
        const area = f.area || classifyFindingArea(f.category, normalizedPath, f.title);

        return {
          id: f.stable_id || buildStableFindingId(dominio, normalizedPath, f.category, f.title),
          area,
          titulo: f.title,
          url: fullUrl,
          evidencia: f.details,
          origem: "medido",
          como_conferir: buildVerificationHint(f.category, fullUrl, f.title),
          impacto_no_contato: buildContactImpact(f.category, area, f.title, f.details),
          sugestao:
            f.recommendation && f.recommendation.trim().length > 0
              ? f.recommendation.trim()
              : "Corrigir o achado no WordPress e reexecutar a auditoria ao vivo.",
        };
      });

      return {
        dominio,
        analisado_em: toIsoOrNull(latestDt),
        metricas: metrics,
        achados,
      };
    })
  );

  return {
    formato: "moura-ponte",
    versao: 1,
    app: "seo-geo",
    gerado_em: new Date().toISOString(),
    sites: exportedSites,
  };
}

export function hashPayload(payload: unknown): string {
  const serialized = typeof payload === "string" ? payload : JSON.stringify(payload);
  return crypto.createHash("sha256").update(serialized, "utf8").digest("hex");
}

export async function logBridgeActivity(
  supabase: SupabaseClient,
  direction: "export" | "import",
  filename: string,
  payload: unknown,
  summary: Record<string, unknown>
): Promise<void> {
  await supabase.from("claude_bridge_imports").insert({
    direction,
    filename,
    payload_hash: hashPayload(payload),
    summary_json: summary,
  });
}

function parseAndValidateReturnPayload(rawInput: unknown): {
  valid: boolean;
  errors: string[];
  payload: BridgeReturnPayload | null;
} {
  const errors: string[] = [];
  let parsed: unknown = rawInput;

  if (typeof rawInput === "string") {
    try {
      parsed = JSON.parse(rawInput);
    } catch (err) {
      return {
        valid: false,
        errors: [
          `JSON inválido: ${err instanceof Error ? err.message : "erro de sintaxe"}`,
        ],
        payload: null,
      };
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      valid: false,
      errors: ["O payload precisa ser um objeto JSON válido."],
      payload: null,
    };
  }

  const obj = parsed as Record<string, unknown>;

  if (obj.formato !== "moura-ponte-retorno") {
    errors.push(
      `Campo "formato" inválido: esperado "moura-ponte-retorno", recebido ${JSON.stringify(obj.formato)}.`
    );
  }
  if (obj.versao !== 1) {
    errors.push(
      `Campo "versao" inválido: esperado 1, recebido ${JSON.stringify(obj.versao)}.`
    );
  }
  if (obj.app !== "seo-geo") {
    errors.push(
      `Campo "app" inválido: esperado "seo-geo", recebido ${JSON.stringify(obj.app)}.`
    );
  }

  if (obj.gerado_em !== undefined && typeof obj.gerado_em !== "string") {
    errors.push('Campo "gerado_em" deve ser uma string ISO quando informado.');
  }

  const validEvaluations: BridgeReturnEvaluation[] = [];
  if (!Array.isArray(obj.avaliacoes)) {
    errors.push('Campo "avaliacoes" é obrigatório e deve ser um array.');
  } else {
    obj.avaliacoes.forEach((item, idx) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        errors.push(`avaliacoes[${idx}] deve ser um objeto.`);
        return;
      }
      const rec = item as Record<string, unknown>;
      const achadoId = typeof rec.achado_id === "string" ? rec.achado_id.trim() : "";
      const veredito = typeof rec.veredito === "string" ? rec.veredito.trim() : "";
      const nota =
        rec.nota === undefined || rec.nota === null
          ? ""
          : typeof rec.nota === "string"
            ? rec.nota.trim()
            : null;

      if (!achadoId) {
        errors.push(`avaliacoes[${idx}].achado_id é obrigatório e não pode ser vazio.`);
      }
      if (!ALLOWED_VEREDITOS.has(veredito as ClaudeVeredito)) {
        errors.push(
          `avaliacoes[${idx}].veredito inválido (${JSON.stringify(rec.veredito)}). Valores permitidos: util, ja_sabia, ruido, falso.`
        );
      }
      if (nota === null) {
        errors.push(`avaliacoes[${idx}].nota deve ser texto (string).`);
      }

      if (
        achadoId &&
        ALLOWED_VEREDITOS.has(veredito as ClaudeVeredito) &&
        nota !== null
      ) {
        validEvaluations.push({
          achado_id: achadoId,
          veredito: veredito as ClaudeVeredito,
          nota,
        });
      }
    });
  }

  const validActions: BridgeReturnAction[] = [];
  if (!Array.isArray(obj.acoes)) {
    errors.push('Campo "acoes" é obrigatório e deve ser um array.');
  } else {
    obj.acoes.forEach((item, idx) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        errors.push(`acoes[${idx}] deve ser um objeto.`);
        return;
      }
      const rec = item as Record<string, unknown>;
      const dominio = typeof rec.dominio === "string" ? normalizeDomain(rec.dominio) : "";
      const acao = typeof rec.acao === "string" ? rec.acao.trim() : "";
      const data = typeof rec.data === "string" ? rec.data.trim() : "";

      if (!dominio || dominio === "site-desconhecido") {
        errors.push(`acoes[${idx}].dominio é obrigatório.`);
      }
      if (!acao) {
        errors.push(`acoes[${idx}].acao é obrigatório e não pode ser vazio.`);
      }
      if (!isValidIsoDateYmd(data)) {
        errors.push(
          `acoes[${idx}].data inválida (${JSON.stringify(rec.data)}). Use formato AAAA-MM-DD.`
        );
      }

      if (dominio && dominio !== "site-desconhecido" && acao && isValidIsoDateYmd(data)) {
        validActions.push({ dominio, acao, data });
      }
    });
  }

  if (errors.length > 0) {
    return { valid: false, errors, payload: null };
  }

  return {
    valid: true,
    errors: [],
    payload: {
      formato: "moura-ponte-retorno",
      versao: 1,
      app: "seo-geo",
      gerado_em: typeof obj.gerado_em === "string" ? obj.gerado_em : undefined,
      avaliacoes: validEvaluations,
      acoes: validActions,
    },
  };
}

async function buildCurrentFindingsIndex(supabase: SupabaseClient) {
  const [sitesRes, findingsRes] = await Promise.all([
    supabase.from("sites").select("id, slug, domain"),
    supabase.from("audit_findings").select("id, site_id, stable_id, category, url, title"),
  ]);

  const siteById = new Map<string, { slug: string; domain: string }>();
  for (const s of (sitesRes.data || []) as Array<{ id: string; slug: string; domain: string }>) {
    siteById.set(s.id, { slug: s.slug, domain: s.domain });
  }

  const byStableId = new Map<
    string,
    {
      findingId: string;
      siteId: string;
      dominio: string;
      title: string;
      url: string;
    }
  >();

  for (const r of (findingsRes.data || []) as Array<{
    id: string;
    site_id: string;
    stable_id: string;
    category: string;
    url: string;
    title: string;
  }>) {
    const s = siteById.get(r.site_id);
    const dominio = normalizeDomain(s?.domain || s?.slug || "");
    const stableId = r.stable_id || buildStableFindingId(dominio, r.url, r.category, r.title);
    byStableId.set(stableId, {
      findingId: r.id,
      siteId: r.site_id,
      dominio,
      title: r.title,
      url: r.url,
    });
  }
  return byStableId;
}

export async function previewClaudeImport(
  supabase: SupabaseClient,
  rawInput: unknown
): Promise<BridgeImportPreview> {
  const validation = parseAndValidateReturnPayload(rawInput);
  if (!validation.valid || !validation.payload) {
    return {
      valid: false,
      errors: validation.errors,
      sourceGeneratedAt: null,
      summary: {
        avaliacoesTotal: 0,
        avaliacoesNovas: 0,
        avaliacoesAtualizacoes: 0,
        avaliacoesDuplicadas: 0,
        avaliacoesNaoEncontradas: 0,
        acoesTotal: 0,
        acoesNovas: 0,
        acoesDuplicadas: 0,
      },
      avaliacoes: [],
      acoes: [],
    };
  }

  const payload = validation.payload;
  const [findingsIndex, existingEvalsRes, existingActionsRes, sitesRes] = await Promise.all([
    buildCurrentFindingsIndex(supabase),
    supabase.from("claude_evaluations").select("achado_id, veredito, nota"),
    supabase.from("claude_actions").select("dedupe_key"),
    supabase.from("sites").select("id, slug, domain"),
  ]);

  const existingEvalMap = new Map(
    ((existingEvalsRes.data || []) as Array<{
      achado_id: string;
      veredito: ClaudeVeredito;
      nota: string;
    }>).map((r) => [r.achado_id, { veredito: r.veredito, nota: r.nota }])
  );

  const existingActionKeys = new Set(
    ((existingActionsRes.data || []) as Array<{ dedupe_key: string }>).map(
      (r) => r.dedupe_key
    )
  );

  const siteIdByDomain = new Map<string, string>();
  for (const s of (sitesRes.data || []) as Array<{
    id: string;
    slug: string;
    domain: string;
  }>) {
    siteIdByDomain.set(normalizeDomain(s.domain || s.slug), s.id);
    siteIdByDomain.set(normalizeDomain(s.slug), s.id);
  }

  const batchEvalState = new Map(existingEvalMap);
  const batchActionKeys = new Set(existingActionKeys);

  const evalPreviews: BridgeImportEvaluationPreview[] = [];
  let avaliacoesNovas = 0;
  let avaliacoesAtualizacoes = 0;
  let avaliacoesDuplicadas = 0;
  let avaliacoesNaoEncontradas = 0;

  for (const ev of payload.avaliacoes) {
    const matched = findingsIndex.get(ev.achado_id);
    if (!matched) avaliacoesNaoEncontradas++;

    const current = batchEvalState.get(ev.achado_id);
    let action: "nova" | "atualizacao" | "duplicada";
    let previousVeredito: ClaudeVeredito | null = null;

    if (!current) {
      action = "nova";
      avaliacoesNovas++;
      batchEvalState.set(ev.achado_id, { veredito: ev.veredito, nota: ev.nota });
    } else if (current.veredito === ev.veredito && current.nota === ev.nota) {
      action = "duplicada";
      previousVeredito = current.veredito;
      avaliacoesDuplicadas++;
    } else {
      action = "atualizacao";
      previousVeredito = current.veredito;
      avaliacoesAtualizacoes++;
      batchEvalState.set(ev.achado_id, { veredito: ev.veredito, nota: ev.nota });
    }

    evalPreviews.push({
      achado_id: ev.achado_id,
      veredito: ev.veredito,
      nota: ev.nota,
      matched: Boolean(matched),
      dominio: matched?.dominio ?? null,
      findingTitle: matched?.title ?? null,
      findingUrl: matched?.url ?? null,
      action,
      previousVeredito,
    });
  }

  const actionPreviews: BridgeImportActionPreview[] = [];
  let acoesNovas = 0;
  let acoesDuplicadas = 0;

  for (const act of payload.acoes) {
    const dedupeKey = buildActionDedupeKey(act.dominio, act.data, act.acao);
    const isDuplicate = batchActionKeys.has(dedupeKey);
    if (isDuplicate) {
      acoesDuplicadas++;
    } else {
      acoesNovas++;
      batchActionKeys.add(dedupeKey);
    }

    actionPreviews.push({
      dominio: act.dominio,
      acao: act.acao,
      data: act.data,
      siteId: siteIdByDomain.get(normalizeDomain(act.dominio)) ?? null,
      dedupeKey,
      action: isDuplicate ? "duplicada" : "nova",
    });
  }

  return {
    valid: true,
    errors: [],
    sourceGeneratedAt: payload.gerado_em ?? null,
    summary: {
      avaliacoesTotal: evalPreviews.length,
      avaliacoesNovas,
      avaliacoesAtualizacoes,
      avaliacoesDuplicadas,
      avaliacoesNaoEncontradas,
      acoesTotal: actionPreviews.length,
      acoesNovas,
      acoesDuplicadas,
    },
    avaliacoes: evalPreviews,
    acoes: actionPreviews,
  };
}

export async function applyClaudeImport(
  supabase: SupabaseClient,
  rawInput: unknown,
  filename = "moura-ponte-retorno.json"
): Promise<BridgeImportApplyResult> {
  const preview = await previewClaudeImport(supabase, rawInput);
  if (!preview.valid) {
    return {
      ...preview,
      applied: false,
      appliedCounts: {
        evaluationsInserted: 0,
        evaluationsUpdated: 0,
        evaluationsSkipped: 0,
        actionsInserted: 0,
        actionsSkipped: 0,
      },
    };
  }

  const nowIso = new Date().toISOString();

  let evaluationsInserted = 0;
  let evaluationsUpdated = 0;
  let evaluationsSkipped = 0;
  let actionsInserted = 0;
  let actionsSkipped = 0;

  const evalUpsertMap = new Map<string, Record<string, unknown>>();
  for (const ev of preview.avaliacoes) {
    if (ev.action === "nova") {
      evalUpsertMap.set(ev.achado_id, {
        achado_id: ev.achado_id,
        veredito: ev.veredito,
        nota: ev.nota,
        source_generated_at: preview.sourceGeneratedAt,
        imported_at: nowIso,
        updated_at: nowIso,
      });
      evaluationsInserted++;
    } else if (ev.action === "atualizacao") {
      evalUpsertMap.set(ev.achado_id, {
        achado_id: ev.achado_id,
        veredito: ev.veredito,
        nota: ev.nota,
        source_generated_at: preview.sourceGeneratedAt,
        updated_at: nowIso,
      });
      evaluationsUpdated++;
    } else {
      evaluationsSkipped++;
    }
  }

  if (evalUpsertMap.size > 0) {
    const { error: evalErr } = await supabase
      .from("claude_evaluations")
      .upsert(Array.from(evalUpsertMap.values()), { onConflict: "achado_id" });
    if (evalErr) {
      throw new Error(`Erro ao salvar avaliações do Claude: ${evalErr.message}`);
    }
  }

  const newActions = preview.acoes.filter((a) => a.action === "nova");
  actionsSkipped = preview.acoes.length - newActions.length;

  if (newActions.length > 0) {
    const actionRows = newActions.map((act) => ({
      site_id: act.siteId,
      dominio: act.dominio,
      acao: act.acao,
      action_date: act.data,
      status: "aberta",
      dedupe_key: act.dedupeKey,
      source_generated_at: preview.sourceGeneratedAt,
      imported_at: nowIso,
    }));

    const { data: insertedActions, error: actErr } = await supabase
      .from("claude_actions")
      .upsert(actionRows, { onConflict: "dedupe_key", ignoreDuplicates: true })
      .select("id");

    if (actErr) {
      throw new Error(`Erro ao salvar ações do Claude: ${actErr.message}`);
    }
    actionsInserted = insertedActions?.length ?? newActions.length;
  }

  const appliedCounts = {
    evaluationsInserted,
    evaluationsUpdated,
    evaluationsSkipped,
    actionsInserted,
    actionsSkipped,
  };

  await logBridgeActivity(supabase, "import", filename, rawInput, {
    ...preview.summary,
    ...appliedCounts,
  });

  return {
    ...preview,
    applied: true,
    appliedCounts,
  };
}

export async function getBridgeState(
  supabase: SupabaseClient,
  siteId?: string | "all"
): Promise<{
  evaluations: ClaudeEvaluationRecord[];
  evaluationsByAchadoId: Record<string, ClaudeEvaluationRecord>;
  actions: ClaudeActionRecord[];
  history: ClaudeBridgeLogRecord[];
}> {
  const [evalsRes, historyRes] = await Promise.all([
    supabase
      .from("claude_evaluations")
      .select("*")
      .order("updated_at", { ascending: false }),
    supabase
      .from("claude_bridge_imports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  const evaluations = (evalsRes.data || []) as ClaudeEvaluationRecord[];
  const evaluationsByAchadoId: Record<string, ClaudeEvaluationRecord> = {};
  for (const ev of evaluations) {
    evaluationsByAchadoId[ev.achado_id] = ev;
  }

  let rawActions: ClaudeActionRecord[] = [];
  if (siteId && siteId !== "all") {
    const { data: site } = await supabase
      .from("sites")
      .select("id, slug, domain")
      .eq("id", siteId)
      .maybeSingle();

    if (site) {
      const domain = normalizeDomain(site.domain || site.slug);
      const { data: actData } = await supabase
        .from("claude_actions")
        .select("*")
        .or(`site_id.eq.${site.id},dominio.ilike.${domain}`);
      rawActions = (actData || []) as ClaudeActionRecord[];
    }
  } else {
    const { data: actData } = await supabase.from("claude_actions").select("*");
    rawActions = (actData || []) as ClaudeActionRecord[];
  }

  const actions = rawActions.sort((a, b) => {
    const sDiff =
      (ACTION_STATUS_ORDER[a.status] ?? 9) - (ACTION_STATUS_ORDER[b.status] ?? 9);
    if (sDiff !== 0) return sDiff;
    return (b.action_date || "").localeCompare(a.action_date || "");
  });

  const history = (historyRes.data || []) as ClaudeBridgeLogRecord[];

  return {
    evaluations,
    evaluationsByAchadoId,
    actions,
    history,
  };
}

export async function updateClaudeActionStatus(
  supabase: SupabaseClient,
  id: string,
  status: ClaudeActionStatus
): Promise<ClaudeActionRecord | null> {
  if (!ALLOWED_ACTION_STATUSES.has(status)) {
    throw new Error("Status inválido. Use aberta, em_andamento ou concluida.");
  }
  const { data, error } = await supabase
    .from("claude_actions")
    .update({ status })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new Error(`Erro ao atualizar status da ação: ${error.message}`);
  }
  return (data as ClaudeActionRecord) ?? null;
}
