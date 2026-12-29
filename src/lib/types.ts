
import type { MarcoImpacto } from "./marco-impact";export type ViewMode = "estrategica" | "cliente";

export type UserRole = "admin" | "client";

export type BusinessVertical =
  | "portfolio_senior"
  | "clinica_especialista"
  | "b2b_servicos_produtos"
  | "midia_editorial"
  | "diretorio_marketplace";

export interface ProfileRecord {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  created_at: string;
}

export interface GoogleOAuthConnectionStatus {
  connected: boolean;
  googleEmail: string | null;
  status: "connected" | "revoked" | "error" | null;
  lastError: string | null;
  lastSyncedAt: string | null;
  scopes: string[];
  oauthConfigured: boolean;
  /** Saúde por conector (null = migração 0004 ainda não aplicada ou nunca sincronizou). */
  ga4LastOkAt?: string | null;
  ga4LastError?: string | null;
  gscLastOkAt?: string | null;
  gscLastError?: string | null;
  /** Quando a conta foi (re)conectada (null = conexão antiga ou migração 0008 pendente). */
  connectedAt?: string | null;
}

export interface DiscoveredGa4Property {
  propertyId: string;
  displayName: string;
  accountName: string;
}

export interface DiscoveredGscProperty {
  siteUrl: string;
  permissionLevel: string;
}

export interface GooglePropertiesDiscoveryResult {
  connected: boolean;
  googleEmail: string | null;
  ga4Properties: DiscoveredGa4Property[];
  gscProperties: DiscoveredGscProperty[];
  ga4Error: string | null;
  gscError: string | null;
}

export type OutboundStatus =
  | "Mapeado"
  | "Diagnóstico Enviado"
  | "Em Negociação"
  | "Fechado"
  | "Pausado";

export interface OutboundLeadRecord {
  id: string;
  site_id: string;
  company_name: string;
  segment_channel: string;
  identified_pain: string;
  diagnostic_url: string | null;
  diagnostic_markdown: string | null;
  status: OutboundStatus;
  next_step: string | null;
  next_step_date: string | null;
  created_at: string;
  updated_at: string;
}

export type SiloRole = "trafego" | "autoridade";
export type PautaStatus = "ideia" | "planejada" | "em_producao" | "publicada";
export type FindingSeverity = "critico" | "alto" | "medio" | "baixo";
export type FindingStatus = "aberta" | "em_correcao" | "resolvida";
export type IntegrationProvider =
  | "GA4"
  | "Search Console"
  | "Google Cloud"
  | "Looker Studio"
  | "WordPress";
export type IntegrationSeverity = "critico" | "alto" | "medio";
export type IntegrationStatus = "aberta" | "em_correcao" | "resolvida";
export type AnnotationCategory =
  | "coleta"
  | "layout"
  | "seo"
  | "migracao"
  | "comercial"
  | "conteudo";

export interface Ga4ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  note: string;
}

export interface SiteRecord {
  id: string;
  slug: string;
  name: string;
  domain: string;
  site_type?: "cliente" | "proprio";
  business_vertical: BusinessVertical;
  vertical_config?: Record<string, unknown>;
  ga4_measurement_id?: string | null;
  ga4_property_id?: string | null;
  gsc_site_url?: string | null;
  wp_rest_url: string | null;
  /** Post types do WordPress que o Hub sincroniza (sempre inclui "post"). */
  sync_post_types?: string[];
  brand_regex: string;
  looker_embed_url: string | null;
  commercial_alarm_text: string | null;
  ga4_checklist?: Ga4ChecklistItem[];
  cadence_days: string;
  is_active: boolean;
  created_at: string;
  updated_at?: string;
}

export interface OnboardStepResult {
  step: string;
  status: "ok" | "skipped" | "error";
  detail: string;
}

export interface OnboardResponse {
  ok: boolean;
  site: SiteRecord;
  steps: OnboardStepResult[];
  summary: {
    vertical: BusinessVertical;
    silosCreated: number;
    wpDetected: boolean;
    postsSynced: number;
    findingsCreated: number;
    scores?: {
      seo: number | null;
      geo: number | null;
      conversao: number | null;
    } | null;
    googleConnected?: boolean;
  };
  googleTest?: GoogleTestResult | null;
}

export interface SiloRecord {
  id: string;
  site_id: string;
  name: string;
  slug: string;
  role: SiloRole;
  hub_url: string | null;
  schema_rule: string | null;
  description: string | null;
  post_count?: number;
  pauta_count?: number;
}

export interface PostRecord {
  id: string;
  site_id: string;
  wp_id: number | null;
  title: string;
  slug: string;
  published_at: string;
  silo_id: string | null;
  silo_name?: string | null;
  silo_role?: SiloRole | null;
  wp_categories: string[];
  wp_tags: string[];
  out_of_vocab: boolean;
  status: string;
  synced_at: string | null;
}

/** Item de WordPress que não é post de blog (serviço, página, outro post type) + GSC da página. */
export interface ServiceItemRecord {
  id: string;
  wp_id: number | null;
  post_type: string;
  title: string;
  /** Caminho normalizado (ex.: /servicos/calibracao/) — a chave do cruzamento com o GSC. */
  path: string;
  status: string;
  published_at: string | null;
  synced_at: string | null;
  /** null = a página não apareceu no Search Console no período. */
  gsc: {
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
    previous_clicks: number | null;
    previous_impressions: number | null;
  } | null;
  /** Se o item não aparece no GSC pelo caminho cadastrado, mas o Google lista um caminho com o mesmo final (slug), ele vem aqui. */
  google_alt_path: string | null;
  /** Silo/pilar que sustenta este serviço (campo à parte: NÃO conta como post do silo). */
  target_silo_id: string | null;
}

/** Resultado da checagem ao vivo de uma URL (HTTP, redirecionamento, noindex, canonical). */
export interface ServicoCheck {
  id: string;
  verdict: "ok" | "redirect" | "not_found" | "noindex" | "canonical_other" | "error";
  http_status: number | null;
  redirect_to: string | null;
  canonical: string | null;
  detail: string;
}

export interface ServicosResponse {
  site: { id: string; name: string; domain: string; sync_post_types: string[] } | null;
  items: ServiceItemRecord[];
  /** Silos do site, para o seletor "Silo de destino". */
  silos: Array<{ id: string; name: string }>;
  /** Há métricas reais do GSC importadas para este site? */
  hasGsc: boolean;
}

export interface EditorialPautaRecord {
  id: string;
  site_id: string;
  title: string;
  silo_id: string | null;
  silo_name?: string | null;
  target_query: string | null;
  status: PautaStatus;
  scheduled_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface SiteAnnotationRecord {
  id: string;
  site_id: string;
  event_date: string;
  category: AnnotationCategory;
  title: string;
  description: string;
  impact_note: string | null;
  /** Página ligada ao marco; vazio = site inteiro (coluna da migration 0019). */
  page_path?: string | null;
  /** Calculado na hora (não é coluna do banco). */
  impacto?: MarcoImpacto;
}

export interface UrlAliasRecord {
  id: string;
  site_id: string;
  old_path: string;
  new_path: string;
  merge_metrics: boolean;
  note: string | null;
}

export interface TargetQueryRecord {
  id: string;
  site_id: string;
  query: string;
  silo_id: string | null;
  silo_name?: string | null;
  target_url: string | null;
}

export interface AuditRunRecord {
  id: string;
  site_id: string;
  mode: "sitemap_crawl" | "site_core" | "single_url";
  urls_scanned: number;
  score_seo: number | null;
  score_geo: number | null;
  score_conversao: number | null;
  summary: {
    vertical?: string;
    verticalLabel?: string;
    targetUrls?: string[];
    findingsDetected?: number;
    activeFindings?: number;
    checksPassed?: number;
    formula?: string;
  };
  created_at: string;
}

export interface AuditFindingRecord {
  id: string;
  site_id: string;
  stable_id: string;
  area?: BridgeFindingArea;
  vertical_rule_key?: string | null;
  severity: FindingSeverity;
  category: string;
  url: string;
  title: string;
  details: string;
  recommendation: string | null;
  status: FindingStatus;
  source: string;
  last_run_id?: string | null;
  detected_at: string;
  updated_at: string;
  claude_evaluation?: ClaudeEvaluationRecord | null;
}

export type BridgeMetricOrigem = "medido" | "api" | "estimativa_ia";
export type BridgeFindingArea = "seo" | "geo" | "conversao";
export type ClaudeVeredito = "util" | "ja_sabia" | "ruido" | "falso";
export type ClaudeActionStatus = "aberta" | "em_andamento" | "concluida";

export interface BridgeExportMetric {
  nome: string;
  valor: number | null;
  unidade: string;
  periodo: string;
  origem: BridgeMetricOrigem;
  fonte: string;
}

export interface BridgeExportFinding {
  id: string;
  area: BridgeFindingArea;
  titulo: string;
  url: string;
  evidencia: string;
  origem: BridgeMetricOrigem;
  como_conferir: string;
  impacto_no_contato: string;
  sugestao: string;
}

export interface BridgeExportSite {
  dominio: string;
  analisado_em: string | null;
  metricas: BridgeExportMetric[];
  achados: BridgeExportFinding[];
}

export interface BridgeExportPayload {
  formato: "moura-ponte";
  versao: 1;
  app: "seo-geo";
  gerado_em: string;
  sites: BridgeExportSite[];
}

export interface BridgeReturnEvaluation {
  achado_id: string;
  veredito: ClaudeVeredito;
  nota: string;
}

export interface BridgeReturnAction {
  dominio: string;
  acao: string;
  data: string;
}

export interface BridgeReturnPayload {
  formato: "moura-ponte-retorno";
  versao: 1;
  app: "seo-geo";
  gerado_em?: string;
  avaliacoes: BridgeReturnEvaluation[];
  acoes: BridgeReturnAction[];
}

export interface ClaudeEvaluationRecord {
  id: string;
  achado_id: string;
  veredito: ClaudeVeredito;
  nota: string;
  source_generated_at: string | null;
  imported_at: string;
  updated_at: string;
}

export interface ClaudeActionRecord {
  id: string;
  site_id: string | null;
  dominio: string;
  acao: string;
  action_date: string;
  status: ClaudeActionStatus;
  dedupe_key: string;
  source_generated_at: string | null;
  imported_at: string;
}

export interface ClaudeBridgeLogRecord {
  id: string;
  direction: "export" | "import";
  filename: string;
  payload_hash: string;
  summary_json: Record<string, unknown> | string;
  created_at: string;
}

export interface BridgeImportEvaluationPreview {
  achado_id: string;
  veredito: ClaudeVeredito;
  nota: string;
  matched: boolean;
  dominio: string | null;
  findingTitle: string | null;
  findingUrl: string | null;
  action: "nova" | "atualizacao" | "duplicada";
  previousVeredito?: ClaudeVeredito | null;
}

export interface BridgeImportActionPreview {
  dominio: string;
  acao: string;
  data: string;
  siteId: string | null;
  dedupeKey: string;
  action: "nova" | "duplicada";
}

export interface BridgeImportPreview {
  valid: boolean;
  errors: string[];
  sourceGeneratedAt: string | null;
  summary: {
    avaliacoesTotal: number;
    avaliacoesNovas: number;
    avaliacoesAtualizacoes: number;
    avaliacoesDuplicadas: number;
    avaliacoesNaoEncontradas: number;
    acoesTotal: number;
    acoesNovas: number;
    acoesDuplicadas: number;
  };
  avaliacoes: BridgeImportEvaluationPreview[];
  acoes: BridgeImportActionPreview[];
}

export interface BridgeImportApplyResult extends BridgeImportPreview {
  applied: boolean;
  appliedCounts: {
    evaluationsInserted: number;
    evaluationsUpdated: number;
    evaluationsSkipped: number;
    actionsInserted: number;
    actionsSkipped: number;
  };
}

export interface IntegrationTaskRecord {
  id: string;
  site_id: string;
  task_key: string;
  provider: IntegrationProvider;
  severity: IntegrationSeverity;
  title: string;
  description: string;
  recommended_action: string;
  status: IntegrationStatus;
  auto_verified: boolean;
  last_checked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface IntegrationSummary {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  criticalOpen: number;
}

export interface IntegrationCheckResult {
  taskKey: string;
  provider: IntegrationProvider;
  title: string;
  passed: boolean;
  detail: string;
}

export interface SiteConnectionConfig {
  siteId: string;
  ga4PropertyId: string | null;
  ga4MeasurementId: string | null;
  gscSiteUrl: string | null;
  /** false = gscSiteUrl é só o domínio preenchido por padrão, ninguém escolheu. */
  gscSiteUrlSaved?: boolean;
  lookerEmbedUrl: string | null;
}

export interface GoogleApiCheckStatus {
  tested: boolean;
  ok: boolean;
  httpStatus?: number | null;
  message: string;
  details?: string;
}

export interface GoogleTestResult {
  testedAt: string;
  syncData: boolean;
  googleOAuth: GoogleOAuthConnectionStatus;
  ga4: GoogleApiCheckStatus & {
    propertyId: string | null;
    totalSessions28d?: number;
    contactEventsCount?: number;
    aiSessionsCount?: number;
    rowsSynced?: number;
  };
  gsc: GoogleApiCheckStatus & {
    siteUrl: string | null;
    totalClicks28d?: number;
    totalImpressions28d?: number;
    datesCount?: number;
    pagesCount?: number;
    queriesCount?: number;
    rowsSynced?: number;
  };
  searchAppearanceProbe: GoogleApiCheckStatus & {
    appearances: Array<{ type: string; clicks: number; impressions: number }>;
    hasAiOverviews: boolean;
  };
}

export interface WhatsappObjectionRecord {
  id: string;
  site_id: string;
  objection: string;
  silo_id: string | null;
  silo_name?: string | null;
  frequency: number;
  pauta_idea: string | null;
  created_at: string;
}

export interface ControlledTaxonomyRecord {
  id: string;
  site_id: string;
  type: "category" | "tag";
  name: string;
  slug: string;
  silo_id: string | null;
}

export interface DashboardPayload {
  /** Saúde de GA4/GSC (null = não foi possível calcular). */
  connectorHealth?: import("./connector-health").ConnectorHealth[] | null;
  /** Aviso de expiração da conexão Google (app em modo Teste). */
  googleExpiry?: import("./connector-health").GoogleExpiry | null;
  site: SiteRecord;
  sites: SiteRecord[];
  ga4Checklist: Ga4ChecklistItem[];
  hasMetrics: boolean;
  isDemoData: boolean;
  hasRealData: boolean;
  annotations: SiteAnnotationRecord[];
  cadence: {
    lastPublishedDate: string | null;
    lastPublishedTitle: string | null;
    daysSinceLastPost: number | null;
    postsLast30Days: number;
    targetPerWeek: number;
    cadenceLabel: string;
    upcomingPlanned: EditorialPautaRecord[];
    ideasCount: number;
  };
  auditSummary: {
    critico: number;
    alto: number;
    medio: number;
    baixo: number;
    totalOpen: number;
  };
  integrationsSummary: IntegrationSummary;
  metrics: {
    // 1. Cliques orgânicos (time series)
    organicClicksSeries: Array<{
      date: string;
      clicks: number;
    }>;
    totalOrganicClicks: number;
    previousOrganicClicks: number | null;
    // 2. Cliques sem marca vs com marca
    brandSplit: {
      nonBrandClicks: number;
      brandClicks: number;
      nonBrandPct: number;
      brandPct: number;
    };
    // 3. Consultas em posição 8 a 20 (com suporte a filtro rápido 4–15)
    opportunityQueries: Array<{
      query: string;
      clicks: number;
      impressions: number;
      ctr: number;
      position: number;
      suggestedUrl: string | null;
    }>;
    // 4. Posição das consultas-alvo
    targetQueriesTracking: Array<{
      id: string;
      query: string;
      siloName: string | null;
      targetUrl: string | null;
      position: number | null;
      previousPosition: number | null;
      clicks: number | null;
      impressions: number | null;
    }>;
    // 5. CTR em páginas com alta impressão
    highImpressionCtrPages: Array<{
      pagePath: string;
      postTitle: string | null;
      siloName: string | null;
      impressions: number;
      clicks: number;
      ctr: number;
      position: number;
    }>;
    // 6. Maiores altas e quedas por página
    pageMovers: {
      risers: Array<{
        pagePath: string;
        postTitle: string | null;
        currentClicks: number;
        previousClicks: number;
        deltaClicks: number;
        deltaPct: number | null;
      }>;
      fallers: Array<{
        pagePath: string;
        postTitle: string | null;
        currentClicks: number;
        previousClicks: number;
        deltaClicks: number;
        deltaPct: number | null;
      }>;
    };
    // 7. Páginas com primeira impressão
    firstImpressionPages: Array<{
      pagePath: string;
      postTitle: string | null;
      siloName: string | null;
      impressions: number;
      clicks: number;
      position: number;
    }>;
    // 8. Eventos de contato (GA4)
    contactEvents: {
      total: number;
      byEvent: Array<{
        eventName: string;
        label: string;
        count: number;
      }>;
      series: Array<{
        date: string;
        count: number;
      }>;
    };
    // 9. Contato por página de entrada
    contactsByLandingPage: Array<{
      landingPage: string;
      postTitle: string | null;
      siloName: string | null;
      cliqueWhatsapp: number;
      formulario: number;
      total: number;
    }>;
    // 10. Sessões vindas de IAs (GEO)
    aiSessions: {
      totalSessions: number;
      totalContacts: number;
      bySource: Array<{
        sourceName: string;
        sessions: number;
        contactEvents: number;
      }>;
      searchAppearance: Array<{
        appearanceType: string;
        clicks: number;
        impressions: number;
      }>;
    };
  };
}
