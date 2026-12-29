"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ConsentimentoGoogle } from "@/components/ConsentimentoGoogle";
import ConnectorHealthBadges, { GoogleExpiryNotice } from "@/components/ConnectorHealthBadges";
import { getConnectorHealth, getGoogleExpiry } from "@/lib/connector-health";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  DownloadCloud,
  ExternalLink,
  Loader2,
  Lock,
  PlugZap,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Unlink,
  Wrench,
  Zap,
} from "lucide-react";
import type {
  DiscoveredGa4Property,
  DiscoveredGscProperty,
  GoogleOAuthConnectionStatus,
  GooglePropertiesDiscoveryResult,
  GoogleTestResult,
  IntegrationCheckResult,
  IntegrationProvider,
  IntegrationSeverity,
  IntegrationStatus,
  IntegrationSummary,
  IntegrationTaskRecord,
  SiteConnectionConfig,
  SiteRecord,
} from "@/lib/types";
import { useAppContext } from "./AppProvider";

interface IntegrationsResponse {
  tasks: IntegrationTaskRecord[];
  summary: IntegrationSummary;
}

interface IntegrationCheckResponse extends IntegrationsResponse {
  checks: IntegrationCheckResult[];
  checkedAt: string;
}

interface CredentialsResponse {
  googleOAuth: GoogleOAuthConnectionStatus;
  siteConfig: SiteConnectionConfig;
}

interface TutorialSpec {
  intro: string;
  steps: string[];
  tip?: string;
}

const INITIAL_OAUTH_STATUS: GoogleOAuthConnectionStatus = {
  connected: false,
  googleEmail: null,
  status: null,
  lastError: null,
  lastSyncedAt: null,
  scopes: [],
  oauthConfigured: false,
};

const INTEGRATION_SEVERITY_STYLES: Record<IntegrationSeverity, string> = {
  critico: "bg-accent text-on-accent border border-accent",
  alto: "border border-warning text-warning bg-transparent",
  medio: "bg-outline text-on-surface border border-outline",
};

const SEVERITY_LABEL: Record<IntegrationSeverity, string> = {
  critico: "Crítico",
  alto: "Alto",
  medio: "Médio",
};

const INTEGRATION_PROVIDERS: Array<"all" | IntegrationProvider> = [
  "all",
  "Google Cloud",
  "GA4",
  "Search Console",
  "Looker Studio",
  "WordPress",
];

const TASK_DEEP_LINKS: Record<
  string,
  Array<{ label: string; href: string; external?: boolean }>
> = {
  gcp_apis: [
    {
      label: "Biblioteca de APIs (GCP)",
      href: "https://console.cloud.google.com/apis/library",
      external: true,
    },
  ],
  gcp_service_account: [{ label: "Conectar em /onboarding", href: "/onboarding" }],
  ga4_access: [
    {
      label: "Abrir Google Analytics",
      href: "https://analytics.google.com/",
      external: true,
    },
    { label: "Status em /dados", href: "/dados" },
  ],
  ga4_quality: [{ label: "Checklist GA4 em /dados", href: "/dados" }],
  gsc_access: [
    {
      label: "Abrir Search Console",
      href: "https://search.google.com/search-console",
      external: true,
    },
    { label: "Importação em /dados", href: "/dados" },
  ],
  gsc_ai_overviews: [
    { label: "Importar Aspecto da Pesquisa em /dados", href: "/dados" },
  ],
  looker_embed: [{ label: "Configurar embed em /looker", href: "/looker" }],
  wp_rest_sync: [{ label: "Sincronizar WordPress em /conteudo", href: "/conteudo" }],
};

const TASK_TUTORIALS: Record<string, TutorialSpec> = {
  gcp_apis: {
    intro: "Habilite as duas APIs oficiais no projeto do Google Cloud:",
    steps: [
      "Acesse console.cloud.google.com e selecione o projeto OAuth do Moura Content Hub.",
      "Em APIs e serviços → Biblioteca, ative Google Analytics Data API e Google Search Console API.",
      "Após conectar a conta Google via OAuth 2.0, clique em 'Testar GA4 + GSC ao Vivo' para validar.",
    ],
  },
  gcp_service_account: {
    intro: "Autorize o acesso somente-leitura via Google OAuth 2.0:",
    steps: [
      "Acesse /onboarding e clique em 'Conectar Conta Google'.",
      "Autorize os escopos analytics.readonly e webmasters.readonly.",
      "O token fica criptografado com AES-256-GCM no banco (tabela google_oauth_connections).",
    ],
  },
  ga4_access: {
    intro: "Configure o GA4 Property ID numérico da propriedade:",
    steps: [
      "No Google Analytics, vá em Administrador → Detalhes da propriedade.",
      "Copie o ID DA PROPRIEDADE (número de ~9 dígitos — não o G-...).",
      "Salve no campo 'GA4 Property ID (numérico)' acima.",
    ],
  },
  ga4_quality: {
    intro: "Garanta que os eventos de contato e sessões orgânicas do GA4 não têm ruído:",
    steps: [
      "Abra o site em aba anônima e confirme o disparo do GA4/GTM.",
      "Marque clique_whatsapp, generate_lead e lead_contato_site como Eventos-Chave.",
      "Confirme os 4 itens do Checklist de Confiabilidade GA4 em /dados.",
    ],
  },
  gsc_access: {
    intro: "Configure o identificador exato da propriedade no Search Console:",
    steps: [
      "Verifique se a propriedade é Prefixo de URL (https://dominio/) ou Domínio (sc-domain:dominio).",
      "Preencha o campo 'Propriedade Search Console' acima e salve.",
    ],
  },
  gsc_ai_overviews: {
    intro: "Verifique AI Overviews / AI Mode via API ou CSV:",
    steps: [
      "Execute 'Testar e Sincronizar Dados Reais' acima para rodar o probe de searchAppearance.",
      "Como alternativa, importe o CSV de Aspecto da Pesquisa em /dados.",
    ],
  },
  looker_embed: {
    intro: "Incorpore o relatório executivo do Looker Studio:",
    steps: [
      "No Looker Studio, vá em Arquivo → Incorporar relatório → Ativar incorporação.",
      "Cole a URL https://lookerstudio.google.com/embed/reporting/... acima e salve.",
    ],
  },
  wp_rest_sync: {
    intro: "Sincronize o inventário de artigos do WordPress:",
    steps: [
      "Confirme que /wp-json/wp/v2/posts está acessível.",
      "Em /conteudo, clique em 'Sincronizar WordPress'.",
    ],
  },
};

function formatDateTimeBr(iso: string | null): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function IntegrationsPanel({
  site,
  integrations,
  loadingIntegrations,
  checkingIntegrations,
  checkResult,
  error,
  onTasksChange,
}: {
  site: SiteRecord;
  integrations: IntegrationsResponse | null;
  loadingIntegrations: boolean;
  checkingIntegrations: boolean;
  checkResult: IntegrationCheckResponse | null;
  error: string | null;
  onTasksChange: (next: IntegrationsResponse) => void;
}) {
  const { role } = useAppContext();
  const isAdmin = role === "admin";
  const searchParams = useSearchParams();
  const router = useRouter();

  const [googleOAuth, setGoogleOAuth] = useState<GoogleOAuthConnectionStatus>(INITIAL_OAUTH_STATUS);
  const [ga4PropertyId, setGa4PropertyId] = useState("");
  const [gscSiteUrl, setGscSiteUrl] = useState("");
  const [lookerEmbedUrl, setLookerEmbedUrl] = useState("");
  const [loadingCreds, setLoadingCreds] = useState(true);

  const [loadingProps, setLoadingProps] = useState(false);
  const [ga4Properties, setGa4Properties] = useState<DiscoveredGa4Property[]>([]);
  const [gscProperties, setGscProperties] = useState<DiscoveredGscProperty[]>([]);
  const [ga4DiscoveryError, setGa4DiscoveryError] = useState<string | null>(null);
  const [gscDiscoveryError, setGscDiscoveryError] = useState<string | null>(null);
  const [manualGa4Mode, setManualGa4Mode] = useState(false);
  const [manualGscMode, setManualGscMode] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const [savingSiteConfig, setSavingSiteConfig] = useState(false);
  const [credBanner, setCredBanner] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const [testingGoogle, setTestingGoogle] = useState<"test" | "sync" | null>(null);
  const [googleResult, setGoogleResult] = useState<GoogleTestResult | null>(null);
  const [googleError, setGoogleError] = useState<string | null>(null);

  const [providerFilter, setProviderFilter] = useState<"all" | IntegrationProvider>("all");
  const [statusFilter, setStatusFilter] = useState<string>("open");
  const [openTutorials, setOpenTutorials] = useState<Record<string, boolean>>({});
  const [taskActionError, setTaskActionError] = useState<string | null>(null);

  const loadDiscoveredProperties = useCallback(async () => {
    setLoadingProps(true);
    setGa4DiscoveryError(null);
    setGscDiscoveryError(null);
    try {
      const res = await fetch(`/api/integrations/google/properties?siteId=${site.id}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as GooglePropertiesDiscoveryResult;
      setGa4Properties(json.ga4Properties || []);
      setGscProperties(json.gscProperties || []);
      setGa4DiscoveryError(json.ga4Error || null);
      setGscDiscoveryError(json.gscError || null);
    } catch {
      setGa4DiscoveryError("Falha de rede ao listar propriedades GA4.");
      setGscDiscoveryError("Falha de rede ao listar propriedades Search Console.");
    } finally {
      setLoadingProps(false);
    }
  }, [site.id]);

  const loadCredentials = useCallback(async () => {
    setLoadingCreds(true);
    try {
      const res = await fetch(`/api/integrations/credentials?siteId=${site.id}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as CredentialsResponse;
      const oauth = json.googleOAuth ?? INITIAL_OAUTH_STATUS;
      setGoogleOAuth(oauth);
      setGa4PropertyId(json.siteConfig.ga4PropertyId ?? "");
      setGscSiteUrl(json.siteConfig.gscSiteUrl ?? `${site.domain.replace(/\/$/, "")}/`);
      setLookerEmbedUrl(json.siteConfig.lookerEmbedUrl ?? "");
      if (oauth.connected) {
        void loadDiscoveredProperties();
      } else {
        setGa4Properties([]);
        setGscProperties([]);
      }
    } finally {
      setLoadingCreds(false);
    }
  }, [site.id, site.domain, loadDiscoveredProperties]);

  function handleConnectGoogle() {
    window.location.href = `/api/integrations/google/connect?siteId=${encodeURIComponent(
      site.id
    )}&returnTo=${encodeURIComponent("/auditoria?tab=integracoes")}`;
  }

  async function handleDisconnectGoogle() {
    setDisconnecting(true);
    setCredBanner(null);
    try {
      const res = await fetch("/api/integrations/google/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: site.id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao desconectar conta Google.");
      setGoogleOAuth(json.googleOAuth ?? INITIAL_OAUTH_STATUS);
      setGa4Properties([]);
      setGscProperties([]);
      if (json.tasks && json.summary) {
        onTasksChange({ tasks: json.tasks, summary: json.summary });
      }
      setCredBanner({ type: "ok", text: `Conta Google desconectada de ${site.slug}.` });
    } catch (err) {
      setCredBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao desconectar conta Google.",
      });
    } finally {
      setDisconnecting(false);
    }
  }

  useEffect(() => {
    const googleStatus = searchParams.get("google");
    const googleErr = searchParams.get("google_error");
    const googleDetail = searchParams.get("google_detail");
    if (googleStatus === "connected") {
      setCredBanner({
        type: "ok",
        text: "Conta Google conectada via OAuth 2.0! Selecione suas propriedades GA4 e Search Console abaixo e clique em 'Salvar Vínculo'.",
      });
      void loadCredentials();
      router.replace("/auditoria?tab=integracoes", { scroll: false });
    } else if (googleErr) {
      setCredBanner({
        type: "error",
        text:
          googleErr === "oauth_not_configured"
            ? "Credenciais GOOGLE_OAUTH_CLIENT_ID e GOOGLE_OAUTH_CLIENT_SECRET ainda não configuradas no .env.local."
            : googleDetail || `Não foi possível concluir a autorização Google (${googleErr}).`,
      });
      router.replace("/auditoria?tab=integracoes", { scroll: false });
    }
  }, [searchParams, router, loadCredentials]);

  useEffect(() => {
    setGoogleResult(null);
    setGoogleError(null);
    setTaskActionError(null);
    void loadCredentials();
  }, [loadCredentials]);

  async function handleSaveSiteConfig(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setSavingSiteConfig(true);
    setCredBanner(null);
    try {
      const res = await fetch("/api/integrations/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: site.id,
          ga4PropertyId: ga4PropertyId.trim() || null,
          gscSiteUrl: gscSiteUrl.trim() || null,
          ...(isAdmin ? { lookerEmbedUrl: lookerEmbedUrl.trim() || null } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Erro ao salvar conexões do site.");
      }
      const cfg = json.siteConfig as SiteConnectionConfig;
      setGa4PropertyId(cfg.ga4PropertyId ?? "");
      setGscSiteUrl(cfg.gscSiteUrl ?? "");
      setLookerEmbedUrl(cfg.lookerEmbedUrl ?? "");
      if (json.tasks && json.summary) {
        onTasksChange({ tasks: json.tasks, summary: json.summary });
      }
      setCredBanner({
        type: "ok",
        text: `Conexões de ${site.slug} salvas com sucesso.`,
      });
      return true;
    } catch (err) {
      setCredBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao salvar conexões do site.",
      });
      return false;
    } finally {
      setSavingSiteConfig(false);
    }
  }

  async function handleTestGoogle(syncData: boolean) {
    setTestingGoogle(syncData ? "sync" : "test");
    setGoogleError(null);
    setCredBanner(null);
    try {
      const savedOk = await handleSaveSiteConfig();
      if (!savedOk) {
        setTestingGoogle(null);
        return;
      }

      const endpoint = syncData
        ? "/api/integrations/google/sync"
        : "/api/integrations/test-google";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: site.id, syncData }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Falha ao conectar com as APIs do Google.");
      }
      const typed = json.result as GoogleTestResult;
      setGoogleResult(typed);
      if (typed.googleOAuth) setGoogleOAuth(typed.googleOAuth);
      if (json.tasks && json.summary) {
        onTasksChange({ tasks: json.tasks, summary: json.summary });
      }
    } catch (err) {
      setGoogleError(
        err instanceof Error ? err.message : "Erro ao testar APIs do Google."
      );
    } finally {
      setTestingGoogle(null);
    }
  }

  async function updateIntegrationStatus(id: string, status: IntegrationStatus) {
    setTaskActionError(null);
    try {
      const res = await fetch("/api/integrations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Erro ao atualizar tarefa.");
      }
      onTasksChange({
        tasks: json.tasks as IntegrationTaskRecord[],
        summary: json.summary as IntegrationSummary,
      });
    } catch (err) {
      setTaskActionError(
        err instanceof Error ? err.message : "Erro ao atualizar status da tarefa."
      );
    }
  }

  function toggleTutorial(taskKey: string) {
    setOpenTutorials((prev) => ({ ...prev, [taskKey]: !prev[taskKey] }));
  }

  const filteredTasks = useMemo(() => {
    if (!integrations) return [];
    return integrations.tasks.filter((t) => {
      if (statusFilter === "open" && t.status === "resolvida") return false;
      if (
        statusFilter !== "all" &&
        statusFilter !== "open" &&
        t.status !== statusFilter
      ) {
        return false;
      }
      if (providerFilter !== "all" && t.provider !== providerFilter) return false;
      return true;
    });
  }, [integrations, statusFilter, providerFilter]);

  const checkDetailByKey = useMemo(() => {
    const map = new Map<string, IntegrationCheckResult>();
    if (checkResult) {
      for (const c of checkResult.checks) {
        map.set(c.taskKey, c);
      }
    }
    return map;
  }, [checkResult]);

  const intSummary: IntegrationSummary = integrations?.summary ?? {
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    criticalOpen: 0,
  };
  const intPendingTotal = intSummary.open + intSummary.inProgress;
  const ga4LooksLikeMeasurementId = /^G-/i.test(ga4PropertyId.trim());
  const connectorHealth = useMemo(
    () =>
      getConnectorHealth(googleOAuth, {
        ga4PropertyId: ga4PropertyId.trim() || null,
        gscSiteUrl: gscSiteUrl.trim() || null,
      }),
    [googleOAuth, ga4PropertyId, gscSiteUrl]
  );
  const googleExpiry = useMemo(() => getGoogleExpiry(googleOAuth), [googleOAuth]);

  return (
    <div className="flex flex-col gap-6">
      {/* Credentials & Live Connection Workbench */}
      <section
        aria-label="Central de Conexões OAuth e Teste ao Vivo"
        className="glass-surface rounded-[20px] p-6 flex flex-col gap-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-wider text-accent-text">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Google OAuth 2.0 · Criptografia AES-256-GCM</span>
            </div>
            <h2 className="text-[18px] heading-tight text-on-surface mt-1">
              Central de Conexões &amp; Teste ao Vivo ({site.slug})
            </h2>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-[12px] font-medium self-start sm:self-auto inline-flex items-center gap-1.5 ${
              googleOAuth.connected
                ? "bg-outline/30 border border-outline text-on-surface"
                : "border border-accent/60 bg-accent/15 text-accent-text-hover"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                googleOAuth.connected ? "bg-positive" : "bg-accent"
              }`}
            />
            <span>
              {googleOAuth.connected
                ? `Google conectado (${googleOAuth.googleEmail})`
                : "Aguardando conexão Google OAuth"}
            </span>
          </span>
        </div>

        {!loadingCreds && (
          <div className="glass-tile rounded-xl p-3.5 flex flex-col gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
              Saúde dos conectores
            </span>
            <ConnectorHealthBadges health={connectorHealth} />
            <GoogleExpiryNotice expiry={googleExpiry} />
            {connectorHealth
              .filter((h) => h.status === "caido" && h.lastError)
              .map((h) => (
                <span key={h.connector} className="text-[11px] text-[#FFB094]">
                  {h.label}: {h.lastError}
                </span>
              ))}
          </div>
        )}

        {credBanner && (
          <div
            className={`rounded-xl px-4 py-3 text-[13px] flex items-start gap-2.5 ${
              credBanner.type === "ok"
                ? "border border-outline/60 bg-outline/20 text-on-surface"
                : "border border-accent/60 bg-accent/15 text-accent-text-hover"
            }`}
          >
            {credBanner.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 text-positive shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-accent shrink-0 mt-0.5" />
            )}
            <span>{credBanner.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT: Google OAuth 2.0 Status */}
          <div className="lg:col-span-5 solid-panel p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <h3 className="text-[14px] heading-tight text-on-surface">
                1. Conta Google (OAuth 2.0)
              </h3>

              {loadingCreds ? (
                <div className="text-[12px] text-sec">Verificando status OAuth...</div>
              ) : googleOAuth.connected ? (
                <div className="glass-tile rounded-xl p-3.5 flex flex-col gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-positive">
                    Conexão ativa para {site.slug}
                  </span>
                  <div className="font-mono-code text-[12px] text-on-surface break-all">
                    {googleOAuth.googleEmail}
                  </div>
                  {googleOAuth.lastSyncedAt && (
                    <span className="text-[11px] text-on-surface-variant">
                      Última sincronização: {formatDateTimeBr(googleOAuth.lastSyncedAt)}
                    </span>
                  )}
                </div>
              ) : (
                <p className="text-[13px] text-sec leading-relaxed">
                  Conecte a conta Google deste site via OAuth 2.0 na tela de{" "}
                  <Link href="/onboarding" className="text-accent-text hover:underline">
                    Onboarding
                  </Link>{" "}
                  para liberar leitura do GA4 e Search Console sem arquivos locais.
                </p>
              )}

              <div className="flex flex-wrap gap-1.5">
                <code className="px-2 py-0.5 rounded-md bg-surface/80 border border-[rgba(255,255,255,0.10)] font-mono-code text-[11px] text-accent-text">
                  analytics.readonly
                </code>
                <code className="px-2 py-0.5 rounded-md bg-surface/80 border border-[rgba(255,255,255,0.10)] font-mono-code text-[11px] text-accent-text">
                  webmasters.readonly
                </code>
              </div>

              <ConsentimentoGoogle />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleConnectGoogle}
                  className="btn-amber h-9 px-4 text-[12px] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <PlugZap className="h-3.5 w-3.5" />
                  <span>
                    {googleOAuth.connected ? "Reconectar Conta Google" : "Conectar Conta Google"}
                  </span>
                </button>

                {googleOAuth.connected && (
                  <button
                    type="button"
                    disabled={disconnecting}
                    onClick={() => void handleDisconnectGoogle()}
                    className="h-9 px-3 rounded-full border border-[rgba(255,255,255,0.14)] text-[12px] text-on-surface-variant hover:text-accent-text-hover hover:border-accent/60 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {disconnecting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Unlink className="h-3.5 w-3.5" />
                    )}
                    <span>Desconectar</span>
                  </button>
                )}
              </div>
            </div>

            <p className="text-[11px] text-on-surface-variant leading-relaxed border-t border-[rgba(255,255,255,0.08)] pt-2.5 flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 shrink-0 text-positive" />
              <span>Tokens criptografados em AES-256-GCM no servidor (nunca no navegador).</span>
            </p>
          </div>

          {/* RIGHT: Per-Site Connection Config + Live Tester & Sync */}
          <form
            onSubmit={handleSaveSiteConfig}
            className="lg:col-span-7 solid-panel p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14px] heading-tight text-on-surface">
                  2. Propriedades Conectadas de {site.slug}
                </h3>
                {site.ga4_measurement_id && (
                  <span className="font-mono-code text-[11px] text-on-surface-variant">
                    Tag no site: {site.ga4_measurement_id}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label
                      htmlFor="ga4-property-id"
                      className="block text-[12px] font-medium text-sec"
                    >
                      GA4 Property ID (numérico)
                    </label>
                    {googleOAuth.connected && (
                      <div className="flex items-center gap-2">
                        {ga4Properties.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setManualGa4Mode((m) => !m)}
                            className="text-[11px] text-positive hover:text-accent-text cursor-pointer"
                          >
                            {manualGa4Mode ? "Seletor" : "Manual"}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={loadingProps}
                          onClick={() => void loadDiscoveredProperties()}
                          aria-label="Atualizar propriedades Google"
                          className="text-on-surface-variant hover:text-on-surface cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`h-3 w-3 ${loadingProps ? "animate-spin" : ""}`}
                          />
                        </button>
                      </div>
                    )}
                  </div>

                  {googleOAuth.connected && ga4Properties.length > 0 && !manualGa4Mode ? (
                    <select
                      id="ga4-property-id"
                      value={ga4PropertyId}
                      onChange={(e) => setGa4PropertyId(e.target.value)}
                      className="input-dark w-full px-3 py-2 text-[12px] cursor-pointer"
                    >
                      <option value="" className="bg-surface text-on-surface-variant">
                        — Selecionar propriedade GA4 ({ga4Properties.length}) —
                      </option>
                      {ga4PropertyId &&
                        !ga4Properties.some((p) => p.propertyId === ga4PropertyId) && (
                          <option
                            value={ga4PropertyId}
                            className="bg-surface text-accent-text"
                          >
                            Atual: {ga4PropertyId}
                          </option>
                        )}
                      {ga4Properties.map((p) => (
                        <option
                          key={p.propertyId}
                          value={p.propertyId}
                          className="bg-surface text-on-surface"
                        >
                          {p.displayName} — {p.propertyId}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="ga4-property-id"
                      type="text"
                      value={ga4PropertyId}
                      onChange={(e) => setGa4PropertyId(e.target.value)}
                      placeholder="Ex.: 274386446"
                      className="input-dark w-full px-3.5 py-2 font-mono-code text-[13px]"
                    />
                  )}
                  {ga4DiscoveryError && googleOAuth.connected ? (
                    <p className="text-[11px] text-accent-text mt-1">{ga4DiscoveryError}</p>
                  ) : ga4LooksLikeMeasurementId ? (
                    <p className="text-[11px] text-accent-text mt-1">
                      Use o ID numérico em GA4 → Administrador → Detalhes da propriedade.
                    </p>
                  ) : (
                    <p className="text-[11px] text-on-surface-variant mt-1">
                      Diferente do Measurement ID (
                      <code className="font-mono-code">{site.ga4_measurement_id || "G-..."}</code>).
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label
                      htmlFor="gsc-site-url"
                      className="block text-[12px] font-medium text-sec"
                    >
                      Propriedade Search Console
                    </label>
                    {googleOAuth.connected && gscProperties.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setManualGscMode((m) => !m)}
                        className="text-[11px] text-positive hover:text-accent-text cursor-pointer"
                      >
                        {manualGscMode ? "Seletor" : "Manual"}
                      </button>
                    )}
                  </div>

                  {googleOAuth.connected && gscProperties.length > 0 && !manualGscMode ? (
                    <select
                      id="gsc-site-url"
                      value={gscSiteUrl}
                      onChange={(e) => setGscSiteUrl(e.target.value)}
                      className="input-dark w-full px-3 py-2 font-mono-code text-[12px] cursor-pointer"
                    >
                      <option value="" className="bg-surface text-on-surface-variant">
                        — Selecionar propriedade GSC ({gscProperties.length}) —
                      </option>
                      {gscSiteUrl && !gscProperties.some((p) => p.siteUrl === gscSiteUrl) && (
                        <option value={gscSiteUrl} className="bg-surface text-accent-text">
                          Atual: {gscSiteUrl}
                        </option>
                      )}
                      {gscProperties.map((p) => (
                        <option
                          key={p.siteUrl}
                          value={p.siteUrl}
                          className="bg-surface text-on-surface"
                        >
                          {p.siteUrl} ({p.permissionLevel})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="gsc-site-url"
                      type="text"
                      value={gscSiteUrl}
                      onChange={(e) => setGscSiteUrl(e.target.value)}
                      placeholder={`https://${site.slug}/ ou sc-domain:${site.slug}`}
                      className="input-dark w-full px-3.5 py-2 font-mono-code text-[13px]"
                    />
                  )}
                  {gscDiscoveryError && googleOAuth.connected ? (
                    <p className="text-[11px] text-accent-text mt-1">{gscDiscoveryError}</p>
                  ) : (
                    <p className="text-[11px] text-on-surface-variant mt-1">
                      Aceita prefixo de URL ou <code className="font-mono-code">sc-domain:</code>.
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="looker-embed-url"
                      className="block text-[12px] font-medium text-sec mb-1"
                    >
                      URL de Embed Looker Studio{" "}
                      <span className="text-on-surface-variant font-normal">(opcional)</span>
                    </label>
                    <input
                      id="looker-embed-url"
                      type="url"
                      value={lookerEmbedUrl}
                      onChange={(e) => setLookerEmbedUrl(e.target.value)}
                      placeholder="https://lookerstudio.google.com/embed/reporting/..."
                      className="input-dark w-full px-3.5 py-2 font-mono-code text-[12px]"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[rgba(255,255,255,0.08)]">
              <button
                type="submit"
                disabled={savingSiteConfig || testingGoogle !== null}
                className="btn-secondary h-9 px-4 text-[12px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {savingSiteConfig ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5 text-accent-text" />
                )}
                <span>Salvar Vínculo</span>
              </button>

              <button
                type="button"
                disabled={savingSiteConfig || testingGoogle !== null}
                onClick={() => void handleTestGoogle(false)}
                className="btn-secondary h-9 px-4 text-[12px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {testingGoogle === "test" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Zap className="h-3.5 w-3.5 text-accent-text" />
                )}
                <span>Testar GA4 + GSC ao Vivo</span>
              </button>

              <button
                type="button"
                disabled={savingSiteConfig || testingGoogle !== null}
                onClick={() => void handleTestGoogle(true)}
                className="btn-amber h-9 px-4 text-[12px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {testingGoogle === "sync" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <DownloadCloud className="h-3.5 w-3.5" />
                )}
                <span>Sincronizar Dados Reais Agora</span>
              </button>
            </div>
          </form>
        </div>

        {/* Live Google Test Output */}
        {googleError && (
          <div className="rounded-xl border border-accent/60 bg-accent/15 px-4 py-3 text-[13px] text-accent-text-hover flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-accent shrink-0" />
            <span>{googleError}</span>
          </div>
        )}

        {googleResult && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div
              className={`rounded-xl p-4 border text-[12px] flex flex-col gap-1.5 ${
                googleResult.ga4.ok
                  ? "bg-positive/10 border-positive/30 text-positive"
                  : "border-accent/50 bg-accent/10 text-on-surface"
              }`}
            >
              <div className="font-medium flex items-center justify-between gap-2">
                <span>GA4 Data API</span>
                <span className="font-mono-code text-[11px]">
                  {googleResult.ga4.ok ? "OK" : "Pendente"}
                </span>
              </div>
              <p className="text-sec leading-relaxed">{googleResult.ga4.message}</p>
            </div>

            <div
              className={`rounded-xl p-4 border text-[12px] flex flex-col gap-1.5 ${
                googleResult.gsc.ok
                  ? "bg-positive/10 border-positive/30 text-positive"
                  : "border-accent/50 bg-accent/10 text-on-surface"
              }`}
            >
              <div className="font-medium flex items-center justify-between gap-2">
                <span>Search Console API</span>
                <span className="font-mono-code text-[11px]">
                  {googleResult.gsc.ok ? "OK" : "Pendente"}
                </span>
              </div>
              <p className="text-sec leading-relaxed">{googleResult.gsc.message}</p>
            </div>

            <div
              className={`rounded-xl p-4 border text-[12px] flex flex-col gap-1.5 ${
                googleResult.searchAppearanceProbe.ok
                  ? "bg-positive/10 border-positive/30 text-positive"
                  : "glass-tile text-on-surface"
              }`}
            >
              <div className="font-medium flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-accent-text" />
                  <span>Probe AI Overviews</span>
                </span>
              </div>
              <p className="text-sec leading-relaxed">
                {googleResult.searchAppearanceProbe.message}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Summary Counters */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 tabular-nums">
        <article className="glass-surface rounded-[20px] p-5 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-accent-text-hover">Críticas pendentes</span>
          <span className="text-[28px] leading-tight font-medium text-accent">
            {intSummary.criticalOpen}
          </span>
        </article>
        <article className="glass-surface rounded-[20px] p-5 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-sec">Pendentes totais</span>
          <span className="text-[28px] leading-tight font-medium text-on-surface">
            {intPendingTotal}
          </span>
        </article>
        <article className="glass-surface rounded-[20px] p-5 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-sec">Resolvidas</span>
          <span className="text-[28px] leading-tight font-medium text-positive">
            {intSummary.resolved}
          </span>
        </article>
        <article className="glass-surface rounded-[20px] p-5 flex flex-col gap-1">
          <span className="text-[12px] font-medium text-sec">Total de tarefas</span>
          <span className="text-[28px] leading-tight font-medium text-on-surface">
            {intSummary.total}
          </span>
        </article>
      </section>

      {(error || taskActionError) && (
        <div className="rounded-[14px] border border-accent/60 bg-accent/15 px-4 py-3 text-[13px] text-accent-text-hover flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 text-accent shrink-0" />
          <span>{error || taskActionError}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Status das integrações" className="flex flex-wrap gap-2">
          {[
            { id: "open", label: "Pendentes" },
            { id: "aberta", label: "Abertas" },
            { id: "em_correcao", label: "Em correção" },
            { id: "resolvida", label: "Resolvidas" },
            { id: "all", label: "Todas" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium cursor-pointer transition-colors ${
                statusFilter === tab.id
                  ? "bg-primary border border-[rgba(255,255,255,0.22)] text-on-surface"
                  : "glass-tile text-sec hover:text-on-surface"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Filtrar por provedor"
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value as "all" | IntegrationProvider)}
          className="input-dark rounded-full px-4 py-1.5 text-[12px] cursor-pointer"
        >
          {INTEGRATION_PROVIDERS.map((p) => (
            <option key={p} value={p} className="bg-surface text-on-surface">
              {p === "all" ? "Provedor: Todos" : p}
            </option>
          ))}
        </select>
      </div>

      {/* Checklist Cards */}
      <section className="flex flex-col gap-4">
        {loadingIntegrations && !integrations ? (
          <div className="solid-panel p-8 text-center text-[13px] text-sec">
            Carregando checklist de integrações...
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="solid-panel p-8 text-center text-[13px] text-sec">
            {checkingIntegrations
              ? "Verificando integrações..."
              : "Nenhuma tarefa de integração corresponde aos filtros atuais."}
          </div>
        ) : (
          filteredTasks.map((task) => {
            const checkDetail = checkDetailByKey.get(task.task_key);
            const tutorial = TASK_TUTORIALS[task.task_key];
            const deepLinks = TASK_DEEP_LINKS[task.task_key] ?? [];
            const tutorialOpen = Boolean(openTutorials[task.task_key]);

            return (
              <article key={task.id} className="solid-panel p-5 flex flex-col gap-3.5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="flex flex-col gap-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                          INTEGRATION_SEVERITY_STYLES[task.severity]
                        }`}
                      >
                        {SEVERITY_LABEL[task.severity]}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-primary text-on-surface text-[11px] font-medium">
                        {task.provider}
                      </span>
                      {task.auto_verified && (
                        <span className="px-2.5 py-0.5 rounded-full glass-tile text-positive text-[11px] font-medium">
                          Auto-verificado
                        </span>
                      )}
                      {task.last_checked_at && (
                        <span className="text-[11px] text-on-surface-variant">
                          Checado em {formatDateTimeBr(task.last_checked_at)}
                        </span>
                      )}
                    </div>
                    <h3 className="text-[15px] heading-tight text-on-surface">{task.title}</h3>
                  </div>

                  {isAdmin && (
                    <div className="p-0.5 rounded-full glass-tile inline-flex items-center shrink-0 self-start">
                      {(
                        [
                          { key: "aberta", label: "Aberta", icon: ShieldAlert },
                          { key: "em_correcao", label: "Em correção", icon: Wrench },
                          { key: "resolvida", label: "Resolvida", icon: CheckCircle2 },
                        ] as const
                      ).map((st) => {
                        const Icon = st.icon;
                        const active = task.status === st.key;
                        return (
                          <button
                            key={st.key}
                            type="button"
                            onClick={() => void updateIntegrationStatus(task.id, st.key)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                              active
                                ? st.key === "em_correcao"
                                  ? "bg-accent text-on-accent"
                                  : st.key === "resolvida"
                                    ? "bg-outline text-on-surface"
                                    : "bg-primary text-on-surface border border-[rgba(255,255,255,0.18)]"
                                : "text-sec hover:text-on-surface"
                            }`}
                          >
                            <Icon className="h-3 w-3" />
                            <span>{st.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <p className="text-[13px] text-sec leading-relaxed">{task.description}</p>

                {checkDetail && (
                  <div
                    className={`rounded-xl px-3.5 py-2.5 text-[12px] border ${
                      checkDetail.passed
                        ? "bg-positive/10 border-positive/30 text-positive"
                        : "bg-accent/10 border-accent/40 text-accent-text-hover"
                    }`}
                  >
                    <strong>Verificação automática:</strong> {checkDetail.detail}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[rgba(255,255,255,0.08)]">
                  <div className="flex flex-wrap items-center gap-2">
                    {deepLinks.map((dl) =>
                      dl.external ? (
                        <a
                          key={dl.href}
                          href={dl.href}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[12px] text-accent-text hover:underline inline-flex items-center gap-1"
                        >
                          <span>{dl.label}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <Link
                          key={dl.href}
                          href={dl.href}
                          className="text-[12px] text-accent-text hover:underline inline-flex items-center gap-1"
                        >
                          <span>{dl.label}</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      )
                    )}
                  </div>

                  {tutorial && (
                    <button
                      type="button"
                      onClick={() => toggleTutorial(task.task_key)}
                      className="text-[12px] text-sec hover:text-on-surface inline-flex items-center gap-1 cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-accent-text" />
                      <span>{tutorialOpen ? "Ocultar tutorial" : "Passo a passo"}</span>
                      {tutorialOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {tutorial && tutorialOpen && (
                  <div className="glass-tile rounded-xl p-4 text-[12px] text-sec space-y-2">
                    <p className="text-on-surface font-medium">{tutorial.intro}</p>
                    <ol className="list-decimal list-inside space-y-1">
                      {tutorial.steps.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
