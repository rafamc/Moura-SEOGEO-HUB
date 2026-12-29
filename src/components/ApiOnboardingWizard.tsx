"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Database,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  PlugZap,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Unlink,
} from "lucide-react";
import type {
  DiscoveredGa4Property,
  DiscoveredGscProperty,
  GoogleOAuthConnectionStatus,
  GooglePropertiesDiscoveryResult,
  GoogleTestResult,
  SiteConnectionConfig,
  SiteRecord,
} from "@/lib/types";
import { ConsentimentoGoogle } from "@/components/ConsentimentoGoogle";
import { useAppContext } from "./AppProvider";
import { HelpTooltip } from "./HelpTooltip";
import LightBox, { PHOTO_BY_SCREEN } from "./LightBox";

/** Mostra só a inicial e o domínio do e-mail (ex.: r•••@gmail.com). */
function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  return domain ? `${user.slice(0, 1)}•••@${domain}` : email;
}

interface ApiOnboardingWizardProps {
  site: SiteRecord;
  initialNotice?: { type: "ok" | "error"; text: string } | null;
}

type StepNumber = 1 | 2 | 3 | 4 | 5;

const STEPS: Array<{
  num: StepNumber;
  shortTitle: string;
  title: string;
  subtitle: string;
}> = [
  {
    num: 1,
    shortTitle: "1. Google OAuth",
    title: "Conectar Conta Google via OAuth 2.0",
    subtitle:
      "Autorização oficial somente-leitura (GA4 + Search Console) com refresh_token criptografado em AES-256-GCM.",
  },
  {
    num: 2,
    shortTitle: "2. GA4",
    title: "Selecionar Propriedade Google Analytics 4",
    subtitle:
      "Escolha sua propriedade GA4 descoberta automaticamente ou informe o Property ID numérico.",
  },
  {
    num: 3,
    shortTitle: "3. Search Console",
    title: "Selecionar Propriedade Search Console",
    subtitle:
      "Escolha a propriedade exata do site no GSC para consultas, páginas e AI Overviews.",
  },
  {
    num: 4,
    shortTitle: "4. WordPress",
    title: "WordPress REST API",
    subtitle:
      "Sincronize o inventário de artigos ao vivo. (O embed do Looker é opcional e não conta no progresso.)",
  },
  {
    num: 5,
    shortTitle: "5. Sincronizar",
    title: "Testar conexões e sincronizar as 10 métricas reais",
    subtitle:
      "Puxe dados reais do GA4 + GSC diretamente para o Supabase (is_demo = false).",
  },
];

const INITIAL_OAUTH_STATUS: GoogleOAuthConnectionStatus = {
  connected: false,
  googleEmail: null,
  status: null,
  lastError: null,
  lastSyncedAt: null,
  scopes: [],
  oauthConfigured: false,
};

function findBestGa4Match(
  props: DiscoveredGa4Property[],
  site: SiteRecord
): string | null {
  if (props.length === 0) return null;
  const slugBase = site.slug.split(".")[0].toLowerCase();
  const nameLower = site.name.toLowerCase();
  const match = props.find((p) => {
    const hay = `${p.displayName} ${p.accountName}`.toLowerCase();
    return hay.includes(site.slug.toLowerCase()) || hay.includes(slugBase) || hay.includes(nameLower);
  });
  return match?.propertyId ?? null;
}

function findBestGscMatch(
  props: DiscoveredGscProperty[],
  site: SiteRecord
): string | null {
  if (props.length === 0) return null;
  const slugLower = site.slug.toLowerCase();
  const exactDomain = props.find(
    (p) => p.siteUrl.toLowerCase() === `sc-domain:${slugLower}`
  );
  if (exactDomain) return exactDomain.siteUrl;
  const exactPrefix = props.find(
    (p) =>
      p.siteUrl.toLowerCase() === `https://${slugLower}/` ||
      p.siteUrl.toLowerCase() === `https://www.${slugLower}/`
  );
  if (exactPrefix) return exactPrefix.siteUrl;
  const partial = props.find((p) => p.siteUrl.toLowerCase().includes(slugLower));
  return partial?.siteUrl ?? null;
}

export function ApiOnboardingWizard({ site, initialNotice }: ApiOnboardingWizardProps) {
  const { role } = useAppContext();
  const isClient = role === "client";

  const [step, setStep] = useState<StepNumber>(1);
  const [loading, setLoading] = useState(true);

  const [googleOAuth, setGoogleOAuth] =
    useState<GoogleOAuthConnectionStatus>(INITIAL_OAUTH_STATUS);
  const [siteConfig, setSiteConfig] = useState<SiteConnectionConfig>({
    siteId: site.id,
    ga4PropertyId: null,
    ga4MeasurementId: site.ga4_measurement_id ?? null,
    gscSiteUrl: site.gsc_site_url ?? `${site.domain.replace(/\/$/, "")}/`,
    lookerEmbedUrl: site.looker_embed_url ?? null,
  });

  // Discovered Google Properties
  const [loadingProps, setLoadingProps] = useState(false);
  const [ga4Properties, setGa4Properties] = useState<DiscoveredGa4Property[]>([]);
  const [gscProperties, setGscProperties] = useState<DiscoveredGscProperty[]>([]);
  const [ga4DiscoveryError, setGa4DiscoveryError] = useState<string | null>(null);
  const [gscDiscoveryError, setGscDiscoveryError] = useState<string | null>(null);
  const [manualGa4Mode, setManualGa4Mode] = useState(false);
  const [manualGscMode, setManualGscMode] = useState(false);

  // Editable fields
  const [ga4PropertyInput, setGa4PropertyInput] = useState("");
  const [gscUrlInput, setGscUrlInput] = useState("");
  const [lookerUrlInput, setLookerUrlInput] = useState("");

  // Action states
  const [savingConfig, setSavingConfig] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [testingGoogle, setTestingGoogle] = useState(false);
  const [syncingGoogle, setSyncingGoogle] = useState(false);
  const [syncingWp, setSyncingWp] = useState(false);

  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(
    initialNotice ?? null
  );
  const [googleTest, setGoogleTest] = useState<GoogleTestResult | null>(null);
  const [wpSyncNote, setWpSyncNote] = useState<string | null>(null);

  useEffect(() => {
    if (initialNotice) {
      setFeedback(initialNotice);
    }
  }, [initialNotice]);

  const loadDiscoveredProperties = useCallback(
    async (currentGa4: string, currentGsc: string) => {
      setLoadingProps(true);
      setGa4DiscoveryError(null);
      setGscDiscoveryError(null);
      try {
        const res = await fetch(`/api/integrations/google/properties?siteId=${site.id}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as GooglePropertiesDiscoveryResult & { ok?: boolean };
        const ga4List = json.ga4Properties || [];
        const gscList = json.gscProperties || [];
        setGa4Properties(ga4List);
        setGscProperties(gscList);
        setGa4DiscoveryError(json.ga4Error || null);
        setGscDiscoveryError(json.gscError || null);

        // Suggest smart match when field is blank
        if (!currentGa4 && ga4List.length > 0) {
          const best = findBestGa4Match(ga4List, site);
          if (best) setGa4PropertyInput(best);
        }
        if (gscList.length > 0) {
          const hasExactCurrent = gscList.some((p) => p.siteUrl === currentGsc);
          if (!hasExactCurrent) {
            const best = findBestGscMatch(gscList, site);
            if (best) setGscUrlInput(best);
          }
        }
      } catch {
        setGa4DiscoveryError("Falha de rede ao consultar propriedades GA4.");
        setGscDiscoveryError("Falha de rede ao consultar propriedades Search Console.");
      } finally {
        setLoadingProps(false);
      }
    },
    [site]
  );

  const loadCredentials = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/integrations/credentials?siteId=${site.id}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        googleOAuth: GoogleOAuthConnectionStatus;
        siteConfig: SiteConnectionConfig;
      };
      const oauth = json.googleOAuth ?? INITIAL_OAUTH_STATUS;
      const cfg = json.siteConfig;
      const initGa4 = cfg.ga4PropertyId || "";
      const initGsc = cfg.gscSiteUrl || `${site.domain.replace(/\/$/, "")}/`;

      setGoogleOAuth(oauth);
      setSiteConfig(cfg);
      setGa4PropertyInput(initGa4);
      setGscUrlInput(initGsc);
      setLookerUrlInput(cfg.lookerEmbedUrl || "");

      if (oauth.connected) {
        void loadDiscoveredProperties(initGa4, initGsc);
      } else {
        setGa4Properties([]);
        setGscProperties([]);
      }
    } finally {
      setLoading(false);
    }
  }, [site.id, site.domain, loadDiscoveredProperties]);

  useEffect(() => {
    setGoogleTest(null);
    setWpSyncNote(null);
    setManualGa4Mode(false);
    setManualGscMode(false);
    void loadCredentials();
  }, [loadCredentials]);

  function handleConnectGoogle() {
    window.location.href = `/api/integrations/google/connect?siteId=${encodeURIComponent(
      site.id
    )}&returnTo=${encodeURIComponent("/onboarding")}`;
  }

  async function handleDisconnectGoogle() {
    setDisconnecting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/integrations/google/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: site.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: json.error || "Erro ao desconectar conta Google." });
        return;
      }
      setGoogleOAuth(json.googleOAuth ?? INITIAL_OAUTH_STATUS);
      setGa4Properties([]);
      setGscProperties([]);
      setGoogleTest(null);
      setFeedback({
        type: "ok",
        text: `Conta Google desconectada de ${site.slug}. Você pode autorizar novamente a qualquer momento.`,
      });
    } catch {
      setFeedback({ type: "error", text: "Falha de rede ao desconectar conta Google." });
    } finally {
      setDisconnecting(false);
    }
  }

  async function saveSiteConfig(fields: {
    ga4PropertyId?: string | null;
    gscSiteUrl?: string | null;
    lookerEmbedUrl?: string | null;
  }): Promise<boolean> {
    setSavingConfig(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/integrations/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: site.id, ...fields }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: json.error || "Erro ao salvar vínculo." });
        return false;
      }
      setSiteConfig(json.siteConfig);
      setFeedback({ type: "ok", text: `Vínculo salvo para ${site.slug}.` });
      return true;
    } catch {
      setFeedback({ type: "error", text: "Falha de rede ao salvar vínculo." });
      return false;
    } finally {
      setSavingConfig(false);
    }
  }

  async function runGoogleTest(syncData: boolean) {
    if (syncData) setSyncingGoogle(true);
    else setTestingGoogle(true);
    setFeedback(null);
    try {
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
        setFeedback({ type: "error", text: json.error || "Erro ao consultar APIs do Google." });
        return;
      }
      const r = json.result as GoogleTestResult;
      setGoogleTest(r);
      if (r.googleOAuth) setGoogleOAuth(r.googleOAuth);

      if (syncData) {
        const ga4Summary = r.ga4.ok
          ? `GA4 OK (${r.ga4.rowsSynced ?? 0} registros · ${r.ga4.contactEventsCount ?? 0} contatos · ${r.ga4.aiSessionsCount ?? 0} sessões IA)`
          : `GA4: ${r.ga4.message}`;
        const gscSummary = r.gsc.ok
          ? `GSC OK (${r.gsc.rowsSynced ?? 0} registros · ${r.gsc.totalClicks28d ?? 0} cliques 28d · ${r.gsc.queriesCount ?? 0} consultas)`
          : `GSC: ${r.gsc.message}`;
        setFeedback({
          type: r.ga4.ok || r.gsc.ok ? "ok" : "error",
          text: `${ga4Summary} | ${gscSummary}`,
        });
      }
    } catch {
      setFeedback({ type: "error", text: "Falha de rede ao consultar APIs do Google." });
    } finally {
      setTestingGoogle(false);
      setSyncingGoogle(false);
    }
  }

  async function handleSaveAndTestGa4() {
    const ok = await saveSiteConfig({
      ga4PropertyId: ga4PropertyInput.trim() || null,
    });
    if (ok && googleOAuth.connected) {
      await runGoogleTest(false);
    }
  }

  async function handleSaveAndTestGsc() {
    const ok = await saveSiteConfig({
      gscSiteUrl: gscUrlInput.trim() || null,
    });
    if (ok && googleOAuth.connected) {
      await runGoogleTest(false);
    }
  }

  async function handleSaveBothAndSync() {
    const ok = await saveSiteConfig({
      ga4PropertyId: ga4PropertyInput.trim() || null,
      gscSiteUrl: gscUrlInput.trim() || null,
    });
    if (ok && googleOAuth.connected) {
      await runGoogleTest(true);
    }
  }

  async function handleSyncWordpress() {
    setSyncingWp(true);
    setWpSyncNote(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/wp/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: site.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        setWpSyncNote(json.error || "WordPress REST API indisponível para este domínio.");
        return;
      }
      setWpSyncNote(
        `Sincronizado ao vivo: ${json.postsFetched} posts lidos, ${json.categoriesFound} categorias e ${json.tagsFound} tags.`
      );
    } catch {
      setWpSyncNote("Falha de rede ao consultar wp-json/wp/v2.");
    } finally {
      setSyncingWp(false);
    }
  }

  function renderGa4SelectorField(inputId: string) {
    const hasDiscovered = googleOAuth.connected && ga4Properties.length > 0 && !manualGa4Mode;
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={inputId} className="block text-[12px] font-medium text-sec">
            Propriedade Google Analytics 4 ({site.slug})
          </label>
          {googleOAuth.connected && (
            <div className="flex items-center gap-2">
              {ga4Properties.length > 0 && (
                <button
                  type="button"
                  onClick={() => setManualGa4Mode((m) => !m)}
                  className="text-[11px] text-positive hover:text-accent-text cursor-pointer"
                >
                  {manualGa4Mode ? "Usar seletor automático" : "Digitar ID manualmente"}
                </button>
              )}
              <button
                type="button"
                disabled={loadingProps}
                onClick={() => void loadDiscoveredProperties(ga4PropertyInput, gscUrlInput)}
                className="text-[11px] text-on-surface-variant hover:text-on-surface inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${loadingProps ? "animate-spin" : ""}`} />
                <span>Atualizar lista</span>
              </button>
            </div>
          )}
        </div>

        {hasDiscovered ? (
          <select
            id={inputId}
            value={ga4PropertyInput}
            onChange={(e) => setGa4PropertyInput(e.target.value)}
            className="input-dark w-full px-3.5 py-2.5 text-[13px] cursor-pointer"
          >
            <option value="" className="bg-surface text-on-surface-variant">
              — Selecione a propriedade GA4 ({ga4Properties.length} encontradas) —
            </option>
            {ga4PropertyInput &&
              !ga4Properties.some((p) => p.propertyId === ga4PropertyInput) && (
                <option
                  value={ga4PropertyInput}
                  className="bg-surface text-accent-text"
                >
                  ID atual salvo: {ga4PropertyInput}
                </option>
              )}
            {ga4Properties.map((p) => (
              <option
                key={p.propertyId}
                value={p.propertyId}
                className="bg-surface text-on-surface"
              >
                {p.displayName} — ID {p.propertyId} ({p.accountName})
              </option>
            ))}
          </select>
        ) : (
          <input
            id={inputId}
            type="text"
            value={ga4PropertyInput}
            onChange={(e) => setGa4PropertyInput(e.target.value.replace(/[^\d]/g, ""))}
            placeholder="Ex.: 274386446 (ID numérico de ~9 dígitos)"
            className="input-dark w-full px-3.5 py-2.5 font-mono-code text-[14px]"
          />
        )}

        {loadingProps && googleOAuth.connected && (
          <p className="text-[11px] text-positive flex items-center gap-1.5">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>Buscando propriedades GA4 na conta {googleOAuth.googleEmail}...</span>
          </p>
        )}
        {ga4DiscoveryError && googleOAuth.connected && (
          <p className="text-[11px] text-accent-text leading-relaxed">
            {ga4DiscoveryError} (Você ainda pode digitar o ID numérico manualmente acima.)
          </p>
        )}
      </div>
    );
  }

  function renderGscSelectorField(inputId: string) {
    const hasDiscovered = googleOAuth.connected && gscProperties.length > 0 && !manualGscMode;
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={inputId} className="block text-[12px] font-medium text-sec">
            Propriedade Google Search Console ({site.slug})
          </label>
          {googleOAuth.connected && (
            <div className="flex items-center gap-2">
              {gscProperties.length > 0 && (
                <button
                  type="button"
                  onClick={() => setManualGscMode((m) => !m)}
                  className="text-[11px] text-positive hover:text-accent-text cursor-pointer"
                >
                  {manualGscMode ? "Usar seletor automático" : "Digitar URL manualmente"}
                </button>
              )}
              <button
                type="button"
                disabled={loadingProps}
                onClick={() => void loadDiscoveredProperties(ga4PropertyInput, gscUrlInput)}
                className="text-[11px] text-on-surface-variant hover:text-on-surface inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${loadingProps ? "animate-spin" : ""}`} />
                <span>Atualizar lista</span>
              </button>
            </div>
          )}
        </div>

        {hasDiscovered ? (
          <select
            id={inputId}
            value={gscUrlInput}
            onChange={(e) => setGscUrlInput(e.target.value)}
            className="input-dark w-full px-3.5 py-2.5 font-mono-code text-[13px] cursor-pointer"
          >
            <option value="" className="bg-surface text-on-surface-variant">
              — Selecione a propriedade GSC ({gscProperties.length} encontradas) —
            </option>
            {gscUrlInput && !gscProperties.some((p) => p.siteUrl === gscUrlInput) && (
              <option value={gscUrlInput} className="bg-surface text-accent-text">
                Valor atual salvo: {gscUrlInput}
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
            id={inputId}
            type="text"
            value={gscUrlInput}
            onChange={(e) => setGscUrlInput(e.target.value)}
            placeholder={`https://${site.slug}/ ou sc-domain:${site.slug}`}
            className="input-dark w-full px-3.5 py-2.5 font-mono-code text-[13px]"
          />
        )}

        {loadingProps && googleOAuth.connected && (
          <p className="text-[11px] text-positive flex items-center gap-1.5">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>Buscando propriedades Search Console na conta {googleOAuth.googleEmail}...</span>
          </p>
        )}
        {gscDiscoveryError && googleOAuth.connected && (
          <p className="text-[11px] text-accent-text leading-relaxed">
            {gscDiscoveryError} (Você pode informar a URL exata manualmente acima.)
          </p>
        )}
      </div>
    );
  }

  function renderOAuthConnectionCard() {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl glass-tile flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5 text-accent-text" />
            </div>
            <div>
              <h3 className="text-[16px] heading-tight text-on-surface">
                Conectar Conta Google (GSC + GA4) —{" "}
                <span className="font-mono-code text-accent-text">{site.slug}</span>
              </h3>
              <p className="text-[13px] text-sec mt-0.5">
                Autorização oficial via Google OAuth 2.0 somente-leitura. Nenhum dado é alterado nas
                suas propriedades do Google.
              </p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-[12px] font-medium self-start sm:self-auto inline-flex items-center gap-1.5 ${
              googleOAuth.connected
                ? "bg-outline text-on-surface"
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
                ? `Conectado (${maskEmail(googleOAuth.googleEmail ?? "")})`
                : googleOAuth.status === "revoked"
                  ? "Acesso revogado — reconectar"
                  : "Aguardando conexão OAuth"}
            </span>
          </span>
        </div>

        {/* Scopes & Connection Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="glass-tile rounded-xl p-4 flex flex-col gap-2">
            <div className="flex items-center gap-2 text-[12px] font-medium text-on-surface">
              <Lock className="h-3.5 w-3.5 text-positive" />
              <span>Escopos somente-leitura solicitados</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <code className="px-2.5 py-1 rounded-lg bg-surface/80 border border-[rgba(255,255,255,0.10)] font-mono-code text-[11px] text-accent-text">
                analytics.readonly
              </code>
              <code className="px-2.5 py-1 rounded-lg bg-surface/80 border border-[rgba(255,255,255,0.10)] font-mono-code text-[11px] text-accent-text">
                webmasters.readonly
              </code>
              <code className="px-2.5 py-1 rounded-lg bg-surface/80 border border-[rgba(255,255,255,0.10)] font-mono-code text-[11px] text-positive">
                openid email profile
              </code>
            </div>
            <p className="text-[12px] text-sec leading-relaxed">
              O <code className="font-mono-code text-[11px] text-on-surface">refresh_token</code>{" "}
              fica criptografado no servidor com{" "}
              <strong className="text-on-surface font-medium">AES-256-GCM</strong> na tabela
              isolada <code className="font-mono-code text-[11px]">google_oauth_connections</code>{" "}
              e nunca é exposto ao navegador.
            </p>
          </div>

          <div className="glass-tile rounded-xl p-4 flex flex-col justify-between gap-3">
            <div className="text-[12px] text-sec leading-relaxed">
              {googleOAuth.connected ? (
                <>
                  <strong className="text-positive font-medium block mb-1">
                    Conexão ativa para {site.slug}
                  </strong>
                  Conta autorizada:{" "}
                  <span className="font-mono-code text-on-surface">{googleOAuth.googleEmail}</span>.
                  {!loadingProps && (ga4Properties.length > 0 || gscProperties.length > 0) && (
                    <span className="block mt-1 text-positive">
                      Descoberto automaticamente: {ga4Properties.length} propriedade(s) GA4 ·{" "}
                      {gscProperties.length} propriedade(s) GSC.
                    </span>
                  )}
                  {googleOAuth.lastSyncedAt && (
                    <span className="block mt-1 text-on-surface-variant">
                      Última sincronização:{" "}
                      {new Date(googleOAuth.lastSyncedAt).toLocaleString("pt-BR")}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <strong className="text-on-surface font-medium block mb-1">
                    Fluxo OAuth 2.0 (1 clique)
                  </strong>
                  {googleOAuth.oauthConfigured ? (
                    "Credenciais OAuth 2.0 prontas no servidor. Clique abaixo para autorizar sua conta Google e listar suas propriedades GA4 e Search Console automaticamente."
                  ) : (
                    <>
                      Configure{" "}
                      <code className="font-mono-code text-[11px] text-accent-text">
                        GOOGLE_OAUTH_CLIENT_ID
                      </code>{" "}
                      e{" "}
                      <code className="font-mono-code text-[11px] text-accent-text">
                        GOOGLE_OAUTH_CLIENT_SECRET
                      </code>{" "}
                      no <code className="font-mono-code text-[11px]">.env.local</code> com URI de
                      redirecionamento{" "}
                      <code className="font-mono-code text-[11px] text-positive">
                        /api/integrations/google/callback
                      </code>
                      .
                    </>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleConnectGoogle}
                className="btn-amber h-10 px-4 text-[13px] inline-flex items-center gap-2 cursor-pointer"
              >
                <PlugZap className="h-4 w-4" />
                <span>
                  {googleOAuth.connected ? "Reconectar Conta Google" : "Conectar Conta Google"}
                </span>
              </button>

              {googleOAuth.connected && (
                <>
                  <button
                    type="button"
                    disabled={testingGoogle || syncingGoogle}
                    onClick={() => void runGoogleTest(true)}
                    className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {syncingGoogle ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4 text-accent-text" />
                    )}
                    <span>Sincronizar Dados Reais Agora</span>
                  </button>

                  <button
                    type="button"
                    disabled={disconnecting}
                    onClick={() => void handleDisconnectGoogle()}
                    className="h-10 px-3.5 rounded-full border border-[rgba(255,255,255,0.14)] text-[12px] text-on-surface-variant hover:text-accent-text-hover hover:border-accent/60 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {disconnecting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Unlink className="h-3.5 w-3.5" />
                    )}
                    <span>Desconectar</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {googleOAuth.lastError && (
          <div className="rounded-xl border border-accent/50 bg-accent/10 px-4 py-3 text-[12px] text-accent-text-hover">
            Último aviso da API Google: {googleOAuth.lastError}
          </div>
        )}
      </div>
    );
  }

  // CLIENT VIEW: OAuth connection card + smart GA4/GSC dropdowns + live sync (no admin clutter!)
  if (isClient) {
    return (
      <div className="flex flex-col gap-5">
        {feedback && (
          <div
            className={`rounded-[14px] px-4 py-3 border text-[13px] flex items-start gap-2.5 ${
              feedback.type === "ok"
                ? "bg-positive/10 border-positive/30 text-positive"
                : "bg-accent/15 border-accent/50 text-on-surface"
            }`}
          >
            {feedback.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 text-positive shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-accent-text shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {loading ? (
          <div className="solid-panel p-8 text-center text-[13px] text-sec">
            Carregando status da conexão Google de {site.slug}...
          </div>
        ) : (
          <>
            {renderOAuthConnectionCard()}

            {googleOAuth.connected && (
              <div className="solid-panel p-6 flex flex-col gap-5">
                <div>
                  <h3 className="text-[16px] heading-tight text-on-surface">
                    Vincular Propriedades GA4 &amp; Search Console
                  </h3>
                  <p className="text-[13px] text-sec mt-0.5">
                    Selecione abaixo qual propriedade do Google Analytics 4 e do Search Console
                    corresponde ao site{" "}
                    <span className="font-mono-code text-accent-text">{site.slug}</span>.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {renderGa4SelectorField("client-ga4-prop")}
                  {renderGscSelectorField("client-gsc-prop")}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[rgba(255,255,255,0.08)]">
                  <button
                    type="button"
                    disabled={savingConfig || syncingGoogle}
                    onClick={() =>
                      void saveSiteConfig({
                        ga4PropertyId: ga4PropertyInput.trim() || null,
                        gscSiteUrl: gscUrlInput.trim() || null,
                      })
                    }
                    className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {savingConfig ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4 text-accent-text" />
                    )}
                    <span>Salvar Vínculo</span>
                  </button>

                  <button
                    type="button"
                    disabled={savingConfig || syncingGoogle}
                    onClick={() => void handleSaveBothAndSync()}
                    className="btn-amber h-10 px-5 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {syncingGoogle ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    <span>Salvar Vínculo e Sincronizar Dados Reais</span>
                  </button>
                </div>

                {googleTest && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="glass-tile rounded-xl p-4 flex flex-col gap-1">
                      <span className="text-[12px] font-medium text-on-surface">GA4 Data API</span>
                      <p className="text-[12px] text-sec leading-relaxed">
                        {googleTest.ga4.message}
                      </p>
                    </div>
                    <div className="glass-tile rounded-xl p-4 flex flex-col gap-1">
                      <span className="text-[12px] font-medium text-on-surface">
                        Search Console API
                      </span>
                      <p className="text-[12px] text-sec leading-relaxed">
                        {googleTest.gsc.message}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // ADMIN VIEW: full 5-step wizard
  const stepDone: Record<StepNumber, boolean> = {
    1: googleOAuth.connected,
    2: Boolean(
      googleTest?.ga4.ok ||
        (siteConfig.ga4PropertyId && /^\d{6,12}$/.test(siteConfig.ga4PropertyId))
    ),
    3: Boolean(googleTest?.gsc.ok || siteConfig.gscSiteUrl),
    4: Boolean(site.wp_rest_url || wpSyncNote),
    5: Boolean(googleTest && googleTest.ga4.ok && googleTest.gsc.ok),
  };

  const completedCore = [
    googleOAuth.connected,
    Boolean(siteConfig.ga4PropertyId && /^\d{6,12}$/.test(siteConfig.ga4PropertyId)),
    Boolean(siteConfig.gscSiteUrl),
    Boolean(site.wp_rest_url),
  ].filter(Boolean).length;

  const currentStepMeta = STEPS[step - 1];
  const healthItems = [
    {
      name: "Google OAuth 2.0",
      detail: googleOAuth.connected ? "analytics.readonly · webmasters.readonly" : "não autorizado",
      ok: googleOAuth.connected,
    },
    {
      name: "Google Analytics 4",
      detail: siteConfig.ga4PropertyId ? `propriedade ${siteConfig.ga4PropertyId}` : "propriedade não definida",
      ok: Boolean(siteConfig.ga4PropertyId && /^\d{6,12}$/.test(siteConfig.ga4PropertyId)),
    },
    {
      name: "Search Console",
      detail: siteConfig.gscSiteUrl || "propriedade não definida",
      ok: Boolean(siteConfig.gscSiteUrl),
    },
    {
      name: "WordPress REST",
      detail: site.wp_rest_url || "endpoint não definido",
      ok: Boolean(site.wp_rest_url),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* FAIXA 1 — Box de Luz: autorização OAuth (7) + Saúde das integrações (Vidro 2.0, 5) */}
      <section aria-label="Conexão Google" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <LightBox
          photo={PHOTO_BY_SCREEN.onboarding}
          alt="Escritório ao entardecer com estação de trabalho conectada"
          priority
          className="lg:col-span-7 min-h-[260px]"
        >
          <div>
            <p className="rf-label text-on-surface/85">Autorização OAuth 2.0</p>
            <div className="h-px w-12 bg-accent mt-2.5 mb-4" />
            <h2 className="text-[28px] font-normal text-on-surface leading-tight">Conectar Conta Google</h2>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              {googleOAuth.connected && googleOAuth.googleEmail && (
                <span className="px-3 py-1 rounded-full bg-surface/70 border border-white/15 font-mono-code text-[12px] text-on-surface">
                  {maskEmail(googleOAuth.googleEmail)}
                </span>
              )}
              <span
                className={`px-3 py-1 rounded-full text-[12px] font-medium ${
                  googleOAuth.connected
                    ? "bg-outline text-on-surface"
                    : "border border-accent/60 bg-accent/15 text-accent-text-hover"
                }`}
              >
                {googleOAuth.connected
                  ? "Sessão OAuth ativa"
                  : googleOAuth.status === "revoked"
                    ? "Acesso revogado — reconectar"
                    : "Aguardando conexão"}
              </span>
            </div>
            {!googleOAuth.oauthConfigured && (
              <p className="mt-3 text-[12px] text-accent-text-hover max-w-[520px]">
                Credenciais OAuth ainda não configuradas no servidor (veja o passo 01).
              </p>
            )}
          </div>
          <div className="flex flex-col gap-3">
            <ConsentimentoGoogle className="max-w-[460px]" />
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleConnectGoogle}
                className="btn-amber h-10 px-5 text-[13px] inline-flex items-center gap-2 cursor-pointer"
              >
                <span>{googleOAuth.connected ? "Reconectar Google" : "Conectar Google"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              {googleOAuth.connected && (
                <button
                  type="button"
                  disabled={testingGoogle || syncingGoogle}
                  onClick={() => void runGoogleTest(true)}
                  className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {syncingGoogle ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4 text-accent-text" />
                  )}
                  <span>Sincronizar dados reais</span>
                </button>
              )}
            </div>
          </div>
        </LightBox>

        <article className="glass-2 rf-card lg:col-span-5 p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[22px] font-normal text-on-surface">Saúde das integrações</h2>
                <div className="h-px w-12 bg-accent mt-2" />
              </div>
              <span className="text-[12px] text-on-surface/80 tabular-nums whitespace-nowrap mt-1.5">
                {completedCore}/4 configuradas
              </span>
            </div>
            <ul className="mt-4 divide-y divide-white/10">
              {healthItems.map((item) => (
                <li key={item.name} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[14px] text-on-surface">{item.name}</div>
                    <div className="text-[12px] text-on-surface/70 truncate font-mono-code">{item.detail}</div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${
                      item.ok ? "bg-outline text-on-surface" : "border border-accent/60 text-accent-text-hover"
                    }`}
                  >
                    {item.ok ? "Ativa" : "Pendente"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <Link href="/auditoria?tab=integracoes" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-accent-text hover:underline self-start">
            <span>Ver checklist completo</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </article>
      </section>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-[14px] px-4 py-3 border text-[13px] flex items-start gap-2.5 ${
            feedback.type === "ok"
              ? "bg-positive/10 border-positive/30 text-positive"
              : "bg-accent/15 border-accent/50 text-on-surface"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 text-positive shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-accent-text shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Main Step Workspace */}
      {loading ? (
        <div className="solid-panel p-8 text-center text-[13px] text-sec">
          Carregando configurações de {site.slug}...
        </div>
      ) : (
        <section className="solid-panel p-6 flex flex-col gap-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[22px] font-normal text-on-surface">Assistente de configuração</h2>
                <HelpTooltip
                  align="left"
                  title="Google OAuth 2.0 + Supabase"
                  text="Sem arquivos JSON em disco. Cada site conecta sua conta Google via OAuth 2.0 com descoberta automática de propriedades GA4/GSC e token criptografado em AES-256-GCM."
                />
              </div>
              <div className="h-px w-12 bg-accent mt-2" />
            </div>
            <span className="font-mono-code text-[12px] text-accent-text mt-1.5">{site.slug}</span>
          </div>

          {/* Linha do tempo 01–05 (clicável) */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-stretch">
            {STEPS.map((s) => {
              const active = step === s.num;
              const done = stepDone[s.num];
              return (
                <button
                  key={s.num}
                  type="button"
                  aria-current={active ? "step" : undefined}
                  onClick={() => {
                    setStep(s.num);
                    setFeedback(null);
                  }}
                  className={`rounded-[14px] px-4 py-3 text-left border transition-colors duration-150 cursor-pointer flex flex-col gap-1.5 ${
                    active
                      ? "bg-primary border-positive/50"
                      : "bg-surface-deep border-white/[.08] hover:border-white/25"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className={`font-mono-code text-[13px] tabular-nums ${active ? "text-accent-text" : "text-on-surface-variant"}`}>
                      {String(s.num).padStart(2, "0")}
                    </span>
                    {done ? (
                      <span className="text-[11px] text-accent-text whitespace-nowrap">Concluído</span>
                    ) : active ? (
                      <span className="text-[11px] text-positive whitespace-nowrap">Atual</span>
                    ) : null}
                  </span>
                  <span className={`text-[13px] font-medium ${active ? "text-on-surface" : "text-sec"}`}>
                    {s.shortTitle.replace(/^\d+\.\s*/, "")}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-5 border-t border-white/[.08]">
            <h3 className="text-[18px] font-medium text-on-surface">
              Passo {String(step).padStart(2, "0")} · {currentStepMeta.title}
            </h3>
            <p className="text-[13px] text-sec mt-1">{currentStepMeta.subtitle}</p>
          </div>

          {/* STEP 1: Google OAuth 2.0 */}
          {step === 1 && renderOAuthConnectionCard()}

          {/* STEP 2: GA4 (Smart Dropdown + Manual Fallback) */}
          {step === 2 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 glass-tile rounded-[14px] p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-[13px] font-medium text-on-surface">
                  <BarChart3 className="h-4 w-4 text-accent" />
                  <span>Descoberta automática via Analytics Admin API</span>
                </div>
                <p className="text-[13px] text-sec leading-relaxed">
                  Com a conta Google conectada na Etapa 1, o sistema consulta{" "}
                  <code className="font-mono-code text-[11px] text-on-surface">
                    accountSummaries
                  </code>{" "}
                  e lista todas as propriedades GA4 com o ID numérico pronto — sem risco de colar
                  um <code className="font-mono-code text-[11px]">G-...</code> por engano.
                </p>
                <div className="rounded-[12px] bg-surface/80 border border-accent/40 p-3.5 text-[12px] text-sec">
                  <strong className="text-accent-text font-medium block mb-0.5">
                    Tag de medição cadastrada:
                  </strong>
                  <span className="font-mono-code text-on-surface">
                    {siteConfig.ga4MeasurementId || "não informada"}
                  </span>{" "}
                  ·{" "}
                  <a
                    href="https://analytics.google.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="text-positive hover:underline inline-flex items-center gap-1"
                  >
                    <span>Abrir GA4</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col gap-4">
                {renderGa4SelectorField("onb-ga4")}

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={savingConfig || testingGoogle}
                    onClick={() => void handleSaveAndTestGa4()}
                    className="btn-amber px-4 py-2.5 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {savingConfig || testingGoogle ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    <span>
                      {googleOAuth.connected
                        ? "Salvar Vínculo e Testar GA4"
                        : "Salvar Vínculo GA4"}
                    </span>
                  </button>
                  <Link
                    href="/dados"
                    className="btn-secondary px-4 py-2.5 text-[13px] inline-flex items-center gap-1.5"
                  >
                    <span>Checklist de eventos GA4</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {googleTest?.ga4 && (
                  <div
                    className={`rounded-[14px] p-4 border text-[13px] ${
                      googleTest.ga4.ok
                        ? "bg-positive/10 border-positive/30 text-positive"
                        : "bg-accent/12 border-accent/45 text-on-surface"
                    }`}
                  >
                    <div className="font-medium flex items-center gap-2">
                      {googleTest.ga4.ok ? (
                        <CheckCircle2 className="h-4 w-4 text-positive" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-accent-text" />
                      )}
                      <span>Resultado do teste GA4</span>
                    </div>
                    <p className="text-[12px] text-sec mt-1">{googleTest.ga4.message}</p>
                    {googleTest.ga4.details && (
                      <p className="text-[12px] text-on-surface-variant mt-1">{googleTest.ga4.details}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: Search Console (Smart Dropdown + Manual Fallback) */}
          {step === 3 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 glass-tile rounded-[14px] p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-[13px] font-medium text-on-surface">
                  <Search className="h-4 w-4 text-accent" />
                  <span>Descoberta automática via Search Console API</span>
                </div>
                <p className="text-[13px] text-sec leading-relaxed">
                  As propriedades autorizadas na conta Google conectada são carregadas diretamente
                  no seletor ao lado (tanto{" "}
                  <code className="font-mono-code text-[11px] text-on-surface">sc-domain:</code>{" "}
                  quanto prefixo{" "}
                  <code className="font-mono-code text-[11px] text-on-surface">https://</code>).
                </p>
                <a
                  href="https://search.google.com/search-console"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[12px] text-accent-text hover:underline inline-flex items-center gap-1 self-start"
                >
                  <span>Abrir Google Search Console</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="lg:col-span-7 flex flex-col gap-4">
                {renderGscSelectorField("onb-gsc")}

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={savingConfig || testingGoogle}
                    onClick={() => void handleSaveAndTestGsc()}
                    className="btn-amber px-4 py-2.5 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {savingConfig || testingGoogle ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    <span>
                      {googleOAuth.connected
                        ? "Salvar Vínculo e Testar GSC"
                        : "Salvar Vínculo GSC"}
                    </span>
                  </button>
                </div>

                {googleTest?.gsc && (
                  <div
                    className={`rounded-[14px] p-4 border text-[13px] ${
                      googleTest.gsc.ok
                        ? "bg-positive/10 border-positive/30 text-positive"
                        : "bg-accent/12 border-accent/45 text-on-surface"
                    }`}
                  >
                    <div className="font-medium flex items-center gap-2">
                      {googleTest.gsc.ok ? (
                        <CheckCircle2 className="h-4 w-4 text-positive" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-accent-text" />
                      )}
                      <span>Resultado do teste Search Console</span>
                    </div>
                    <p className="text-[12px] text-sec mt-1">{googleTest.gsc.message}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: WordPress & Looker */}
          {step === 4 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 glass-tile rounded-[14px] p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-[13px] font-medium text-on-surface">
                  <Globe className="h-4 w-4 text-accent" />
                  <span>WordPress REST API (Automática)</span>
                </div>
                <p className="text-[13px] text-sec leading-relaxed">
                  Endpoint configurado:{" "}
                  <span className="font-mono-code text-[12px] text-on-surface">
                    {site.wp_rest_url || "não configurado"}
                  </span>
                </p>
                <button
                  type="button"
                  disabled={syncingWp}
                  onClick={() => void handleSyncWordpress()}
                  className="btn-secondary px-4 py-2.5 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer self-start disabled:opacity-50"
                >
                  {syncingWp ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4 text-accent-text" />
                  )}
                  <span>{syncingWp ? "Sincronizando..." : "Sincronizar WordPress Agora"}</span>
                </button>
                {wpSyncNote && (
                  <p className="text-[12px] text-positive leading-relaxed">{wpSyncNote}</p>
                )}
              </div>

              <div className="lg:col-span-6 glass-tile rounded-[14px] p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-[13px] font-medium text-on-surface">
                  <Database className="h-4 w-4 text-accent" />
                  <span>URL de Embed do Looker Studio</span>
                </div>
                <input
                  type="url"
                  value={lookerUrlInput}
                  onChange={(e) => setLookerUrlInput(e.target.value)}
                  placeholder="https://lookerstudio.google.com/embed/reporting/..."
                  className="input-dark w-full px-3.5 py-2.5 font-mono-code text-[12px]"
                />
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={() =>
                    void saveSiteConfig({ lookerEmbedUrl: lookerUrlInput.trim() || null })
                  }
                  className="btn-amber px-4 py-2 text-[13px] inline-flex items-center gap-2 cursor-pointer self-start disabled:opacity-50"
                >
                  {savingConfig ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>Salvar URL Looker</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: Test & Sync 10 Strict Ficha SITE Metrics */}
          {step === 5 && (
            <div className="flex flex-col gap-5">
              <div className="glass-tile rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-[12px] text-sec">
                <div>
                  <strong className="text-on-surface font-medium">Vínculo ativo:</strong>{" "}
                  GA4{" "}
                  <code className="font-mono-code text-accent-text">
                    {siteConfig.ga4PropertyId || "não vinculado"}
                  </code>{" "}
                  · GSC{" "}
                  <code className="font-mono-code text-accent-text">
                    {siteConfig.gscSiteUrl || "não vinculado"}
                  </code>
                </div>
                <span className="text-on-surface-variant">
                  Sincroniza apenas <code className="font-mono-code">is_demo = false</code> (não
                  altera dados demo)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={testingGoogle || syncingGoogle}
                  onClick={() => void runGoogleTest(false)}
                  className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {testingGoogle ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <PlugZap className="h-4 w-4 text-accent-text" />
                  )}
                  <span>Testar GA4 + GSC ao Vivo</span>
                </button>
                <button
                  type="button"
                  disabled={testingGoogle || syncingGoogle}
                  onClick={() => void runGoogleTest(true)}
                  className="btn-amber h-10 px-5 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {syncingGoogle ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  <span>
                    {syncingGoogle
                      ? "Sincronizando métricas reais..."
                      : "Sincronizar Dados Reais Agora"}
                  </span>
                </button>
              </div>

              {googleTest && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="glass-tile rounded-xl p-4 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-on-surface">GA4 Data API</span>
                      <span
                        className={`text-[11px] font-medium ${
                          googleTest.ga4.ok ? "text-positive" : "text-accent-text"
                        }`}
                      >
                        {googleTest.ga4.ok ? "OK" : "Pendente"}
                      </span>
                    </div>
                    <p className="text-[12px] text-sec leading-relaxed">{googleTest.ga4.message}</p>
                    {googleTest.ga4.rowsSynced !== undefined && (
                      <span className="text-[11px] text-positive tabular-nums">
                        {googleTest.ga4.rowsSynced} registro(s) gravado(s) no Supabase
                      </span>
                    )}
                  </div>
                  <div className="glass-tile rounded-xl p-4 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-on-surface">
                        Search Console API
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          googleTest.gsc.ok ? "text-positive" : "text-accent-text"
                        }`}
                      >
                        {googleTest.gsc.ok ? "OK" : "Pendente"}
                      </span>
                    </div>
                    <p className="text-[12px] text-sec leading-relaxed">{googleTest.gsc.message}</p>
                    {googleTest.gsc.rowsSynced !== undefined && (
                      <span className="text-[11px] text-positive tabular-nums">
                        {googleTest.gsc.rowsSynced} registro(s) gravado(s) no Supabase
                      </span>
                    )}
                  </div>
                  <div className="glass-tile rounded-xl p-4 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-on-surface">
                        Probe AI Overviews
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          googleTest.searchAppearanceProbe.hasAiOverviews
                            ? "text-positive"
                            : "text-on-surface-variant"
                        }`}
                      >
                        {googleTest.searchAppearanceProbe.hasAiOverviews
                          ? "Detectado"
                          : "Monitorando"}
                      </span>
                    </div>
                    <p className="text-[12px] text-sec leading-relaxed">
                      {googleTest.searchAppearanceProbe.message}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step Footer Navigation */}
          <div className="pt-4 border-t border-[rgba(255,255,255,0.08)] flex items-center justify-between">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((prev) => Math.max(1, prev - 1) as StepNumber)}
              className="btn-secondary px-4 py-2 text-[13px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Anterior</span>
            </button>
            {step < 5 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => Math.min(5, prev + 1) as StepNumber)}
                className="btn-amber px-4 py-2 text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Próxima etapa</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <Link
                href="/"
                className="btn-amber px-4 py-2 text-[13px] inline-flex items-center gap-1.5"
              >
                <span>Ir para o Painel Principal</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
