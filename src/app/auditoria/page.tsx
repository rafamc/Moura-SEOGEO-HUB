"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  Layers,
  MessageSquareQuote,
  Play,
  PlugZap,
  RefreshCw,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { IntegrationsPanel } from "@/components/IntegrationsPanel";
import LightBox, { PHOTO_BY_SCREEN } from "@/components/LightBox";
import { HelpTooltip } from "@/components/HelpTooltip";
import type { HelpKey } from "@/lib/help-content";
import type {
  AuditFindingRecord,
  AuditRunRecord,
  BridgeFindingArea,
  ClaudeVeredito,
  FindingSeverity,
  FindingStatus,
  IntegrationCheckResult,
  IntegrationSummary,
  IntegrationTaskRecord,
  SiteRecord,
} from "@/lib/types";
import { getVerticalDefinition } from "@/lib/verticals/registry";

interface AuditResponse {
  site: SiteRecord;
  latestRun: AuditRunRecord | null;
  findings: AuditFindingRecord[];
}

interface IntegrationsResponse {
  tasks: IntegrationTaskRecord[];
  summary: IntegrationSummary;
}

interface IntegrationCheckResponse extends IntegrationsResponse {
  checks: IntegrationCheckResult[];
  checkedAt: string;
}

interface LiveRunSummary {
  runId: string | null;
  auditedAt: string;
  mode: "single_url" | "site_core";
  vertical: string;
  verticalLabel: string;
  scores: {
    seo: number | null;
    geo: number | null;
    conversao: number | null;
  };
  checksRun: Array<{
    url: string;
    httpStatus: number | null;
    ok: boolean;
    summary: string;
  }>;
  findings: Array<{ severity: string; title: string; url: string }>;
  savedCount: number;
  autoResolved?: number;
  reopened?: number;
}

const SECURITY_HELP_BY_RULE: Record<string, HelpKey> = {
  "security.https_missing": "auditoria.seg-https",
  "security.https_redirect_missing": "auditoria.seg-https",
  "security.cert_invalid": "auditoria.seg-certificado",
  "security.cert_expiring": "auditoria.seg-certificado",
  "security.hsts_missing": "auditoria.seg-hsts",
  "security.csp_missing": "auditoria.seg-csp",
  "security.mixed_content": "auditoria.seg-conteudo-misto",
  "security.xmlrpc_exposed": "auditoria.seg-xmlrpc",
  "security.users_endpoint_exposed": "auditoria.seg-usuarios",
};

const AREA_META: Record<BridgeFindingArea, { label: string; badgeClass: string }> = {
  seo: {
    label: "SEO",
    badgeClass: "bg-[#234048] text-[#7FB8C9] border border-[#3E7788]/60",
  },
  geo: {
    label: "GEO",
    badgeClass: "bg-[#D77E36]/15 text-[#F0A868] border border-[#D77E36]/50",
  },
  conversao: {
    label: "Conversão",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border border-emerald-400/35",
  },
};

function scoreColorClass(score: number | null | undefined): {
  text: string;
  bar: string;
  badge: string;
  label: string;
} {
  if (score === null || score === undefined) {
    return {
      text: "text-sec",
      bar: "bg-white/15",
      badge: "glass-tile text-sec",
      label: "Sem medição",
    };
  }
  if (score >= 80) {
    return {
      text: "text-emerald-300",
      bar: "bg-emerald-400",
      badge: "bg-emerald-500/15 text-emerald-300 border border-emerald-400/35",
      label: "Saudável",
    };
  }
  if (score >= 55) {
    return {
      text: "text-[#F0A868]",
      bar: "bg-[#F0A868]",
      badge: "bg-[#D77E36]/15 text-[#F0A868] border border-[#D77E36]/50",
      label: "Atenção",
    };
  }
  return {
    text: "text-[#D77E36]",
    bar: "bg-[#D77E36]",
    badge: "bg-[#D77E36] text-[#141A1C] border border-[#D77E36]",
    label: "Crítico",
  };
}

function formatRunDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type AuditoriaTab = "seo" | "integracoes";

const SEVERITY_STYLES: Record<FindingSeverity, string> = {
  critico: "bg-[#D77E36] text-[#141A1C] border border-[#D77E36]",
  alto: "border border-[#D77E36] text-[#F6BA85] bg-transparent",
  medio: "bg-[#3E7788] text-[#F4F7F6] border border-[#3E7788]",
  baixo: "glass-tile text-sec",
};

const SEVERITY_LABEL: Record<FindingSeverity, string> = {
  critico: "Crítico",
  alto: "Alto",
  medio: "Médio",
  baixo: "Baixo",
};

const CLAUDE_VEREDITO_META: Record<
  ClaudeVeredito,
  { label: string; badgeClass: string }
> = {
  util: {
    label: "Útil",
    badgeClass: "bg-[#3E7788] text-[#F4F7F6] border border-[#3E7788]",
  },
  ja_sabia: {
    label: "Já sabia",
    badgeClass: "bg-[#234048] text-[#F4F7F6] border border-[rgba(255,255,255,0.22)]",
  },
  ruido: {
    label: "Ruído",
    badgeClass: "border border-[#D77E36] text-[#F6BA85] bg-[#D77E36]/12",
  },
  falso: {
    label: "Falso",
    badgeClass: "bg-[#D77E36] text-[#141A1C] border border-[#D77E36]",
  },
};

/** Anel do Score SEO no Box de Luz (Stitch). Usa a cor do tom via currentColor. */
function ScoreRing({ score, strokeClass }: { score: number | null | undefined; strokeClass: string }) {
  const r = 42;
  const circ = 2 * Math.PI * r;
  const pct = score !== null && score !== undefined ? Math.max(0, Math.min(100, score)) : 0;
  return (
    <div className={`relative w-[112px] h-[112px] shrink-0 ${strokeClass}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="7" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct / 100)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="rf-kpi text-[#F4F7F6]">{score !== null && score !== undefined ? score : "—"}</span>
        <span className="text-[11px] text-[#F4F7F6]/70">/ 100</span>
      </div>
    </div>
  );
}

function AuditoriaContent() {
  const { activeSiteId, role } = useAppContext();
  const isAdmin = role === "admin";
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const tabFromQuery: AuditoriaTab =
    isAdmin && searchParams.get("tab") === "integracoes" ? "integracoes" : "seo";
  const [activeTab, setActiveTab] = useState<AuditoriaTab>(tabFromQuery);

  useEffect(() => {
    setActiveTab(tabFromQuery);
  }, [tabFromQuery]);

  function handleTabChange(nextTab: AuditoriaTab) {
    setActiveTab(nextTab);
    const params = new URLSearchParams(searchParams.toString());
    if (nextTab === "integracoes") {
      params.set("tab", "integracoes");
    } else {
      params.delete("tab");
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  // SEO/GEO Audit state
  const [data, setData] = useState<AuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [targetUrl, setTargetUrl] = useState("");
  const [runSummary, setRunSummary] = useState<LiveRunSummary | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("open");
  const [areaFilter, setAreaFilter] = useState<"all" | BridgeFindingArea>("all");
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [exportingBridge, setExportingBridge] = useState(false);
  const [reverifyingId, setReverifyingId] = useState<string | null>(null);
  const [reverifyMsg, setReverifyMsg] = useState<Record<string, string>>({});

  // Integrations Checklist state
  const [integrations, setIntegrations] = useState<IntegrationsResponse | null>(null);
  const [loadingIntegrations, setLoadingIntegrations] = useState(true);
  const [checkingIntegrations, setCheckingIntegrations] = useState(false);
  const [integrationCheckResult, setIntegrationCheckResult] =
    useState<IntegrationCheckResponse | null>(null);
  const [integrationError, setIntegrationError] = useState<string | null>(null);

  const loadAudit = useCallback(async () => {
    if (!activeSiteId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/audit?siteId=${activeSiteId}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Erro ao carregar achados.");
      const json = (await res.json()) as AuditResponse;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, [activeSiteId]);

  const loadIntegrations = useCallback(async () => {
    if (!activeSiteId || !isAdmin) {
      setLoadingIntegrations(false);
      return;
    }
    setLoadingIntegrations(true);
    try {
      const res = await fetch(`/api/integrations?siteId=${activeSiteId}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Erro ao carregar tarefas de integração.");
      const json = (await res.json()) as IntegrationsResponse;
      setIntegrations(json);
    } catch (err) {
      setIntegrationError(
        err instanceof Error ? err.message : "Erro ao carregar integrações."
      );
    } finally {
      setLoadingIntegrations(false);
    }
  }, [activeSiteId, isAdmin]);

  useEffect(() => {
    setRunSummary(null);
    setRunError(null);
    setIntegrationCheckResult(null);
    setIntegrationError(null);
    void Promise.all([loadAudit(), loadIntegrations()]);
  }, [loadAudit, loadIntegrations]);

  async function runAudit(customUrl?: string) {
    setRunning(true);
    setRunError(null);
    setRunSummary(null);
    try {
      const res = await fetch("/api/audit/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: activeSiteId,
          targetUrl: customUrl !== undefined ? customUrl : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha na auditoria ao vivo.");
      setRunSummary(json as LiveRunSummary);
      await loadAudit();
    } catch (err) {
      setRunError(err instanceof Error ? err.message : "Erro ao executar auditoria.");
    } finally {
      setRunning(false);
    }
  }

  async function reverify(id: string) {
    if (!isAdmin) return;
    setReverifyingId(id);
    try {
      const res = await fetch("/api/audit/reverify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await res.json();
      setReverifyMsg((m) => ({ ...m, [id]: res.ok ? json.message : json.error || "Falha ao reverificar." }));
      if (res.ok) await loadAudit();
    } catch {
      setReverifyMsg((m) => ({ ...m, [id]: "Falha ao reverificar." }));
    } finally {
      setReverifyingId(null);
    }
  }

  async function updateStatus(id: string, status: FindingStatus) {
    if (!isAdmin) return;
    await fetch("/api/audit", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    await loadAudit();
  }

  async function handleExportClaudeJson() {
    setExportingBridge(true);
    try {
      const res = await fetch(
        `/api/bridge/export?siteId=${activeSiteId}&download=1`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const filename =
        res.headers.get("X-Bridge-Filename") ||
        `seo-geo_${new Date().toISOString().slice(0, 10)}.json`;
      const text = await res.text();
      const blob = new Blob([text], { type: "application/json;charset=utf-8" });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(blobUrl);
    } finally {
      setExportingBridge(false);
    }
  }

  async function runIntegrationChecks() {
    setCheckingIntegrations(true);
    setIntegrationError(null);
    try {
      const res = await fetch("/api/integrations/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: activeSiteId }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Falha ao verificar integrações.");
      }
      const typed = json as IntegrationCheckResponse;
      setIntegrationCheckResult(typed);
      setIntegrations({ tasks: typed.tasks, summary: typed.summary });
    } catch (err) {
      setIntegrationError(
        err instanceof Error ? err.message : "Erro ao executar verificação de integrações."
      );
    } finally {
      setCheckingIntegrations(false);
    }
  }

  const filteredFindings = useMemo(() => {
    if (!data) return [];
    return data.findings.filter((f) => {
      if (statusFilter === "open" && f.status === "resolvida") return false;
      if (statusFilter !== "all" && statusFilter !== "open" && f.status !== statusFilter) {
        return false;
      }
      if (areaFilter !== "all" && (f.area || "seo") !== areaFilter) return false;
      if (severityFilter !== "all" && f.severity !== severityFilter) return false;
      return true;
    });
  }, [data, statusFilter, areaFilter, severityFilter]);

  if (loading && !data) {
    return (
      <div className="p-8 text-[14px] text-sec">
        Carregando painel de auditoria SEO/GEO e integrações...
      </div>
    );
  }
  if (!data) return null;

  const openCrit = data.findings.filter(
    (f) => f.status !== "resolvida" && f.severity === "critico"
  ).length;
  const openHigh = data.findings.filter(
    (f) => f.status !== "resolvida" && f.severity === "alto"
  ).length;
  const openMed = data.findings.filter(
    (f) => f.status !== "resolvida" && f.severity === "medio"
  ).length;
  const resolvedCount = data.findings.filter((f) => f.status === "resolvida").length;
  const totalOpenSeo = data.findings.filter((f) => f.status !== "resolvida").length;

  const openByArea: Record<BridgeFindingArea, number> = {
    seo: data.findings.filter((f) => f.status !== "resolvida" && (f.area || "seo") === "seo").length,
    geo: data.findings.filter((f) => f.status !== "resolvida" && f.area === "geo").length,
    conversao: data.findings.filter((f) => f.status !== "resolvida" && f.area === "conversao").length,
  };

  const verticalDef = getVerticalDefinition(data.site.business_vertical);
  const latestRun = data.latestRun;
  const displayScores = runSummary?.scores ?? {
    seo: latestRun?.score_seo ?? null,
    geo: latestRun?.score_geo ?? null,
    conversao: latestRun?.score_conversao ?? null,
  };

  const intPendingTotal =
    (integrations?.summary.open ?? 0) + (integrations?.summary.inProgress ?? 0);

  const seoTone = scoreColorClass(displayScores.seo);
  const sideScoreCards = [
    {
      key: "geo" as const,
      title: "Score GEO",
      subtitle: `Schema (${verticalDef.expectedSchemas.home.slice(0, 2).join("/")}), bots IA, llms.txt e E-E-A-T`,
      score: displayScores.geo,
    },
    {
      key: "conversao" as const,
      title: "Score Conversão",
      subtitle: "CTAs da vertical, formulários/WhatsApp e coleta GA4/GTM",
      score: displayScores.conversao,
    },
  ];

  const tabBtnClass = (active: boolean) =>
    `px-4 py-1.5 rounded-full text-[13px] font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors duration-150 ${
      active ? "bg-[#234048] text-[#F4F7F6] border border-white/20" : "text-sec hover:text-[#F4F7F6] border border-transparent"
    }`;

  const pillClass = (active: boolean) =>
    `px-3.5 py-1 rounded-full text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 ${
      active
        ? "bg-[#234048] border border-white/20 text-[#F4F7F6]"
        : "bg-[#0B1417] border border-white/[.08] text-sec hover:text-[#F4F7F6]"
    }`;

  return (
    <div className="flex flex-col gap-8">
      {/* CABEÇALHO — rótulo + display (Stitch) */}
      <section className="flex flex-col xl:flex-row xl:items-end justify-between gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5 mb-2">
            <p className="rf-label text-[#A8B5B3]">
              {activeTab === "seo" ? `Auditoria · ${data.site.slug}` : `Integrações · ${data.site.slug}`}
            </p>
            {activeTab === "seo" && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#234048] border border-white/15 text-[11px] font-medium text-[#7FB8C9] inline-flex items-center gap-1.5">
                <Layers className="h-3 w-3" />
                <span>Vertical: {verticalDef.label}</span>
              </span>
            )}
          </div>
          <h1 className="rf-display text-[#F4F7F6] mb-2">
            {activeTab === "seo" ? "Auditoria SEO/GEO" : "Integrações & Coleta"}
          </h1>
          <p className="text-[14px] text-sec max-w-[640px]">
            {activeTab === "seo"
              ? `Validação ao vivo em lote controlado: crawler de sitemap, saúde técnica, Schema/GEO para ${verticalDef.label} e sinais de conversão.`
              : `Conecte o Google OAuth 2.0, configure GA4 e Search Console com teste ao vivo e acompanhe o checklist de ${data.site.slug}.`}
          </p>

          {isAdmin && (
            <div
              role="tablist"
              aria-label="Seções da auditoria"
              className="mt-5 inline-flex flex-wrap items-center gap-1 rounded-full bg-[#0B1417] border border-white/[.08] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "seo"}
                onClick={() => handleTabChange("seo")}
                className={tabBtnClass(activeTab === "seo")}
              >
                <ShieldAlert className="h-3.5 w-3.5 text-[#D77E36]" />
                <span>SEO &amp; GEO</span>
                <span className="px-1.5 rounded-full bg-[#0F1B1F]/80 text-[11px] tabular-nums">{totalOpenSeo}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "integracoes"}
                onClick={() => handleTabChange("integracoes")}
                className={tabBtnClass(activeTab === "integracoes")}
              >
                <PlugZap className="h-3.5 w-3.5 text-[#F0A868]" />
                <span>Integrações &amp; Coleta</span>
                <span
                  className={`px-1.5 rounded-full text-[11px] tabular-nums ${
                    intPendingTotal > 0 ? "bg-[#D77E36] text-[#141A1C]" : "bg-[#3E7788] text-[#F4F7F6]"
                  }`}
                >
                  {intPendingTotal}
                </span>
              </button>
            </div>
          )}
        </div>

        {isAdmin &&
          (activeTab === "seo" ? (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                disabled={exportingBridge}
                onClick={() => void handleExportClaudeJson()}
                className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Download className="h-4 w-4 text-[#F0A868]" />
                <span>{exportingBridge ? "Exportando..." : "Exportar para o Claude"}</span>
              </button>
              <Link
                href="/dados#ponte-claude"
                className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center justify-center gap-1.5"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-[#F0A868]" />
                <span>Importar retorno</span>
              </Link>
              <button
                type="button"
                disabled={running}
                onClick={() => void runAudit()}
                className="btn-amber h-10 px-5 text-[13px] inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
              >
                {running ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                <span>{running ? "Auditando ao vivo..." : "Rodar auditoria"}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={checkingIntegrations}
              onClick={() => void runIntegrationChecks()}
              className="btn-amber h-10 px-5 text-[13px] inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-60"
            >
              {checkingIntegrations ? <RefreshCw className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
              <span>{checkingIntegrations ? "Verificando integrações..." : "Verificar integrações"}</span>
            </button>
          ))}
      </section>

      {activeTab === "seo" ? (
        <>
          {/* Retorno da execução ao vivo */}
          {runError && (
            <div className="rounded-[14px] border border-[#D77E36]/60 bg-[#D77E36]/15 px-4 py-3 text-[13px] text-[#F6BA85] flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 text-[#D77E36] shrink-0" />
              <span>{runError}</span>
            </div>
          )}

          {runSummary && (
            <div className="solid-panel p-5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[14px] font-medium text-[#F4F7F6]">
                  <CheckCircle2 className="h-4 w-4 text-[#3E7788]" />
                  <span>Resultado da verificação ao vivo ({runSummary.checksRun.length} alvos checados)</span>
                </div>
                <span className="text-[12px] text-[#A8B5B3] tabular-nums">
                  {runSummary.savedCount} achados registrados/atualizados · {runSummary.autoResolved ?? 0} resolvidos
                  sozinhos · {runSummary.reopened ?? 0} reabertos{" "}
                  <HelpTooltip helpKey="auditoria.auto-resolvidos" align="right" />
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {runSummary.checksRun.map((chk) => (
                  <div
                    key={chk.url}
                    className={`rounded-xl px-3.5 py-2.5 text-[12px] ${
                      chk.ok
                        ? "glass-tile text-[#F4F7F6]"
                        : "border border-[#D77E36]/60 bg-[#D77E36]/10 text-[#F6BA85]"
                    }`}
                  >
                    <div className="font-mono-code text-[12px] text-[#F4F7F6] break-all">{chk.url}</div>
                    <div className="text-[12px] text-sec mt-0.5">{chk.summary}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* FAIXA 1 — Box de Luz (6) + 2 KPIs Vidro 2.0 (3 + 3) */}
          <section
            aria-label="Scores da última auditoria"
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch tabular-nums"
          >
            <LightBox
              photo={PHOTO_BY_SCREEN.auditoria}
              alt="Monitor com marcação HTML e telemetria de auditoria SEO"
              priority
              className={`lg:col-span-6 min-h-[260px] ${areaFilter === "seo" ? "ring-2 ring-[#D77E36]" : ""}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="rf-label text-[#F4F7F6]/85">Score SEO</p>
                  <div className="h-px w-12 bg-[#D77E36] mt-2.5" />
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${seoTone.badge}`}>
                  {seoTone.label}
                </span>
              </div>
              <div className="flex items-center gap-6">
                <ScoreRing score={displayScores.seo} strokeClass={seoTone.text} />
                <div className="min-w-0">
                  <p className="text-[15px] text-[#F4F7F6] mb-1">
                    {openByArea.seo} achado(s) de SEO aberto(s)
                  </p>
                  <p className="text-[13px] text-[#F4F7F6]/80">
                    HTTP, H1, canonical, indexabilidade, sitemap e meta tags
                  </p>
                  <button
                    type="button"
                    onClick={() => setAreaFilter(areaFilter === "seo" ? "all" : "seo")}
                    className="mt-3 text-[12px] font-medium text-[#F0A868] hover:underline cursor-pointer"
                  >
                    {areaFilter === "seo" ? "Mostrar todos os pilares" : "Filtrar achados de SEO →"}
                  </button>
                </div>
              </div>
            </LightBox>

            {sideScoreCards.map((card) => {
              const tone = scoreColorClass(card.score);
              const pct =
                card.score !== null && card.score !== undefined ? Math.max(0, Math.min(100, card.score)) : 0;
              const active = areaFilter === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setAreaFilter(active ? "all" : card.key)}
                  aria-pressed={active}
                  className={`glass-2 rf-card lg:col-span-3 p-6 flex flex-col justify-between gap-4 text-left cursor-pointer ${
                    active ? "ring-2 ring-[#D77E36]" : ""
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-[16px] font-medium text-[#F4F7F6]">{card.title}</h2>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${tone.badge}`}>
                        {tone.label}
                      </span>
                    </div>
                    <div className="h-px w-12 bg-[#D77E36] mt-2" />
                    <div className="mt-5 flex items-baseline gap-1.5">
                      <span className={`rf-kpi ${tone.text}`}>
                        {card.score !== null && card.score !== undefined ? card.score : "—"}
                      </span>
                      <span className="text-[13px] text-[#F4F7F6]/75">/ 100</span>
                    </div>
                    <div className="mt-3 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div className={`h-full rounded-full transition-all duration-300 ${tone.bar}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="pt-4 border-t border-white/10">
                    <p className="text-[12px] text-[#F4F7F6]/80 leading-snug">{card.subtitle}</p>
                    <p className="text-[11px] text-[#A8B5B3] mt-1">{openByArea[card.key]} achado(s) aberto(s)</p>
                  </div>
                </button>
              );
            })}
          </section>

          {/* FAIXA 2 — Achados (Painel Sólido, 8) + Resumo (Painel Sólido Escuro, 4) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <article className="solid-panel lg:col-span-8 p-6 flex flex-col gap-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-[22px] font-normal text-[#F4F7F6]">Achados da auditoria</h2>
                  <div className="h-px w-12 bg-[#D77E36] mt-2" />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filtrar por pilar"
                    value={areaFilter}
                    onChange={(e) => setAreaFilter(e.target.value as "all" | BridgeFindingArea)}
                    className="input-dark rounded-full px-3.5 py-1.5 text-[13px] cursor-pointer"
                  >
                    <option value="all" className="bg-[#0F1B1F] text-[#F4F7F6]">Todos os pilares</option>
                    <option value="seo" className="bg-[#0F1B1F] text-[#F4F7F6]">SEO ({openByArea.seo})</option>
                    <option value="geo" className="bg-[#0F1B1F] text-[#F4F7F6]">GEO ({openByArea.geo})</option>
                    <option value="conversao" className="bg-[#0F1B1F] text-[#F4F7F6]">
                      Conversão ({openByArea.conversao})
                    </option>
                  </select>
                  <select
                    aria-label="Filtrar por severidade"
                    value={severityFilter}
                    onChange={(e) => setSeverityFilter(e.target.value)}
                    className="input-dark rounded-full px-3.5 py-1.5 text-[13px] cursor-pointer"
                  >
                    <option value="all" className="bg-[#0F1B1F] text-[#F4F7F6]">Severidade: todas</option>
                    <option value="critico" className="bg-[#0F1B1F] text-[#F4F7F6]">Crítico</option>
                    <option value="alto" className="bg-[#0F1B1F] text-[#F4F7F6]">Alto</option>
                    <option value="medio" className="bg-[#0F1B1F] text-[#F4F7F6]">Médio</option>
                    <option value="baixo" className="bg-[#0F1B1F] text-[#F4F7F6]">Baixo</option>
                  </select>
                </div>
              </div>

              <div role="tablist" aria-label="Status" className="flex flex-wrap items-center gap-2">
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
                    className={pillClass(statusFilter === tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {filteredFindings.length === 0 ? (
                <p className="py-8 text-center text-[14px] text-sec">
                  Nenhum achado encontrado para os filtros atuais.
                </p>
              ) : (
                <ul aria-label="Achados" className="divide-y divide-white/[.08]">
                  {filteredFindings.map((f) => (
                    <li key={f.id} className="py-5 first:pt-1 last:pb-1 flex flex-col gap-3">
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                        <div className="flex flex-col gap-2 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${SEVERITY_STYLES[f.severity]}`}>
                              {SEVERITY_LABEL[f.severity]}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${AREA_META[f.area || "seo"].badgeClass}`}>
                              {AREA_META[f.area || "seo"].label}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#234048] text-[#F4F7F6] text-[11px] font-medium">
                              {f.category}
                            </span>
                            {f.category.startsWith("Segurança") && (
                              <HelpTooltip helpKey="auditoria.seguranca-basica" align="left" />
                            )}
                            {f.vertical_rule_key && SECURITY_HELP_BY_RULE[f.vertical_rule_key] && (
                              <HelpTooltip helpKey={SECURITY_HELP_BY_RULE[f.vertical_rule_key]} align="left" />
                            )}
                            {f.status === "resolvida" && (
                              <span className="px-2.5 py-0.5 rounded-full glass-tile text-[#F4F7F6] text-[11px] font-medium inline-flex items-center gap-1.5">
                                <Check className="h-3 w-3 text-[#3E7788]" />
                                <span>Resolvido</span>
                              </span>
                            )}
                            {f.claude_evaluation && (
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 ${
                                  CLAUDE_VEREDITO_META[f.claude_evaluation.veredito].badgeClass
                                }`}
                              >
                                <MessageSquareQuote className="h-3 w-3" />
                                <span>Claude: {CLAUDE_VEREDITO_META[f.claude_evaluation.veredito].label}</span>
                              </span>
                            )}
                          </div>
                          <h3 className="text-[16px] heading-tight text-[#F4F7F6]">{f.title}</h3>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <a
                              href={`${data.site.domain.replace(/\/$/, "")}${f.url}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-mono-code text-[12px] text-[#A8B5B3] hover:text-[#F0A868] hover:underline break-all"
                            >
                              <span>{f.url}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                            <span className="text-[11px] text-[#A8B5B3]">
                              {f.source === "live_audit" ? "Auditoria ao vivo" : "Linha de base 08/12/2026"}
                            </span>
                          </div>
                        </div>

                        {isAdmin ? (
                          <div className="p-0.5 rounded-full bg-[#0B1417] border border-white/[.08] inline-flex items-center shrink-0 self-start">
                            {(
                              [
                                { key: "aberta", label: "Aberta", icon: ShieldAlert },
                                { key: "em_correcao", label: "Em correção", icon: Wrench },
                                { key: "resolvida", label: "Resolvida", icon: CheckCircle2 },
                              ] as const
                            ).map((st) => {
                              const Icon = st.icon;
                              const active = f.status === st.key;
                              return (
                                <button
                                  key={st.key}
                                  type="button"
                                  onClick={() => void updateStatus(f.id, st.key)}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-medium cursor-pointer transition-colors duration-150 ${
                                    active
                                      ? st.key === "em_correcao"
                                        ? "bg-[#D77E36] text-[#141A1C]"
                                        : st.key === "resolvida"
                                          ? "bg-[#3E7788] text-[#F4F7F6]"
                                          : "bg-[#234048] text-[#F4F7F6]"
                                      : "text-sec hover:text-[#F4F7F6]"
                                  }`}
                                >
                                  <Icon className="h-3 w-3" />
                                  <span>{st.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <span
                            className={`px-3 py-1 rounded-full text-[12px] font-medium self-start shrink-0 ${
                              f.status === "em_correcao"
                                ? "bg-[#D77E36] text-[#141A1C]"
                                : f.status === "resolvida"
                                  ? "bg-[#3E7788] text-[#F4F7F6]"
                                  : "bg-[#234048] text-[#F4F7F6] border border-white/20"
                            }`}
                          >
                            {f.status === "em_correcao" ? "Em correção" : f.status === "resolvida" ? "Resolvida" : "Aberta"}
                          </span>
                        )}
                      </div>

                      <p className="text-[14px] text-sec leading-relaxed">{f.details}</p>

                      {isAdmin && f.source === "live_audit" && (
                        <div className="flex flex-wrap items-center gap-2 text-[12px]">
                          <button
                            type="button"
                            disabled={reverifyingId === f.id}
                            onClick={() => void reverify(f.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[.12] text-[#F4F7F6] hover:border-[#F0A868] cursor-pointer disabled:opacity-50"
                          >
                            <span>{reverifyingId === f.id ? "Testando..." : "Reverificar"}</span>
                          </button>
                          <HelpTooltip helpKey="auditoria.reverificar" align="left" />
                          {reverifyMsg[f.id] && <span className="text-sec">{reverifyMsg[f.id]}</span>}
                        </div>
                      )}

                      {f.recommendation && (
                        <div className="rounded-xl bg-[#0B1417] border border-white/[.08] p-3.5 text-[13px] text-sec leading-relaxed">
                          <strong className="font-medium text-[#F4F7F6]">Ação recomendada:</strong> {f.recommendation}
                        </div>
                      )}

                      {f.claude_evaluation && (
                        <div className="rounded-xl border border-[#3E7788]/60 bg-[#234048]/35 p-3.5 text-[13px] flex flex-col gap-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-2">
                              <MessageSquareQuote className="h-4 w-4 text-[#F0A868]" />
                              <span className="font-medium text-[#F4F7F6]">Veredito do Claude:</span>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                                  CLAUDE_VEREDITO_META[f.claude_evaluation.veredito].badgeClass
                                }`}
                              >
                                {CLAUDE_VEREDITO_META[f.claude_evaluation.veredito].label}
                              </span>
                            </div>
                            {f.stable_id && (
                              <span className="font-mono-code text-[11px] text-[#A8B5B3] break-all">{f.stable_id}</span>
                            )}
                          </div>
                          {f.claude_evaluation.nota && (
                            <p className="text-sec leading-relaxed">{f.claude_evaluation.nota}</p>
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </article>

            <aside className="solid-deep lg:col-span-4 p-6 flex flex-col gap-5">
              <div>
                <h2 className="text-[22px] font-normal text-[#F4F7F6]">Resumo dos achados</h2>
                <div className="h-px w-12 bg-[#D77E36] mt-2" />
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-5 tabular-nums">
                <div>
                  <dt className="text-[12px] font-medium text-[#F6BA85]">Críticos abertos</dt>
                  <dd className="text-[28px] leading-tight font-light text-[#D77E36]">{openCrit}</dd>
                </div>
                <div>
                  <dt className="text-[12px] font-medium text-[#F6BA85]">Altos abertos</dt>
                  <dd className="text-[28px] leading-tight font-light text-[#F4F7F6]">{openHigh}</dd>
                </div>
                <div>
                  <dt className="text-[12px] font-medium text-sec">Médios abertos</dt>
                  <dd className="text-[28px] leading-tight font-light text-[#F4F7F6]">{openMed}</dd>
                </div>
                <div>
                  <dt className="text-[12px] font-medium text-sec">Resolvidos</dt>
                  <dd className="text-[28px] leading-tight font-light text-[#7FB8C9]">{resolvedCount}</dd>
                </div>
              </dl>

              <div className="pt-4 border-t border-white/[.08] flex flex-col gap-1 text-[12px]">
                <span className="text-[#F4F7F6] font-medium">Última execução</span>
                <span className="text-sec">
                  {latestRun
                    ? `${latestRun.urls_scanned} alvos · ${formatRunDateTime(latestRun.created_at)}`
                    : "Nenhuma auditoria ao vivo registrada ainda."}
                </span>
                <span className="text-[11px] text-[#A8B5B3] mt-1">
                  Base 100 − achados ativos: Crítico −20 · Alto −10 · Médio −5 · Baixo −2
                </span>
              </div>

              {isAdmin && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (targetUrl.trim()) void runAudit(targetUrl.trim());
                  }}
                  aria-label="Auditar URL específica"
                  className="pt-4 border-t border-white/[.08] flex flex-col gap-2.5"
                >
                  <label htmlFor="audit-url" className="flex items-center gap-2 text-[12px] font-medium text-[#F4F7F6]">
                    <Globe className="h-3.5 w-3.5 text-[#F0A868]" />
                    <span>Auditar URL específica</span>
                  </label>
                  <input
                    id="audit-url"
                    type="text"
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="/blog/slug/ ou URL completa"
                    className="input-dark rounded-lg font-mono-code text-[12px] px-3.5 py-2.5"
                  />
                  <button
                    type="submit"
                    disabled={running || !targetUrl.trim()}
                    className="btn-secondary h-9 px-4 text-[13px] cursor-pointer disabled:opacity-50"
                  >
                    Validar URL
                  </button>
                </form>
              )}
            </aside>
          </section>
        </>
      ) : (
        /* ABA 2: INTEGRAÇÕES & COLETA */
        <IntegrationsPanel
          site={data.site}
          integrations={integrations}
          loadingIntegrations={loadingIntegrations}
          checkingIntegrations={checkingIntegrations}
          checkResult={integrationCheckResult}
          error={integrationError}
          onTasksChange={(next) => setIntegrations(next)}
        />
      )}
    </div>
  );
}

export default function AuditoriaPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-[14px] text-sec">
          Carregando painel de auditoria SEO/GEO e integrações...
        </div>
      }
    >
      <AuditoriaContent />
    </Suspense>
  );
}
