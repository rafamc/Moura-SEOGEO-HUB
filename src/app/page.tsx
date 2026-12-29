"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  CircleAlert,
  Database,
  FlaskConical,
  Info,
  MessageSquare,
  PlugZap,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAppContext } from "@/components/AppProvider";
import LightBox, { PHOTO_BY_SCREEN } from "@/components/LightBox";
import ConnectorHealthBadges, { GoogleExpiryNotice, StaleKpi } from "@/components/ConnectorHealthBadges";
import { RetencaoAviso } from "@/components/RetencaoGoogle";
import { HelpTooltip } from "@/components/HelpTooltip";
import { MarcoResumo } from "@/components/MarcoAntesDepois";
import type { DashboardPayload, SiteAnnotationRecord } from "@/lib/types";
import { contactKind, type ContactKind } from "@/lib/contact-events";

function formatDateBr(iso: string | null): string {
  if (!iso) return "—";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatShortDate(iso: string): string {
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}`;
}

function formatPct(value: number): string {
  return `${(value * 100).toFixed(1).replace(".", ",")}%`;
}

function DarkOrganicClicksChart({
  series,
  annotations,
}: {
  series: Array<{ date: string; clicks: number }>;
  annotations: SiteAnnotationRecord[];
}) {
  if (series.length === 0) {
    return (
      <div className="h-60 flex items-center justify-center text-[13px] text-sec glass-tile rounded-xl border-dashed">
        Sem série diária de cliques importada ainda.
      </div>
    );
  }

  const datesSet = new Set(series.map((s) => s.date));
  const minDate = series[0].date;
  const maxDate = series[series.length - 1].date;

  const visibleAnnotations = annotations.filter(
    (a) => a.event_date >= minDate && a.event_date <= maxDate && datesSet.has(a.event_date)
  );

  return (
    <div className="w-full h-64 sm:h-72">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={series} margin={{ top: 18, right: 16, left: -12, bottom: 4 }}>
          <defs>
            <linearGradient id="darkTealClicksFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6B5FA8" stopOpacity={0.45} />
              <stop offset="100%" stopColor="#6B5FA8" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(255,255,255,0.08)"
            vertical={false}
          />
          <XAxis
            dataKey="date"
            tickFormatter={formatShortDate}
            tick={{ fontSize: 11, fill: "rgba(251,247,241,0.66)" }}
            tickLine={false}
            axisLine={{ stroke: "rgba(255,255,255,0.12)" }}
            minTickGap={24}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "rgba(251,247,241,0.66)" }}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#181430",
              border: "1px solid rgba(255,255,255,0.14)",
              borderRadius: "10px",
              fontSize: "12px",
              color: "#FBF7F1",
              boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
            }}
            labelStyle={{ color: "#B9B3D1", marginBottom: "4px" }}
            itemStyle={{ color: "#FBF7F1" }}
            labelFormatter={(label) => `Data: ${formatShortDate(String(label))}`}
            formatter={(value: unknown) => [
              `${Number(value).toLocaleString("pt-BR")} cliques`,
              "Cliques orgânicos",
            ]}
          />
          <Area
            type="monotone"
            dataKey="clicks"
            stroke="#6B5FA8"
            strokeWidth={2.2}
            fill="url(#darkTealClicksFill)"
            activeDot={{ r: 5, fill: "#FF8A65", stroke: "#14112B", strokeWidth: 2 }}
          />
          {visibleAnnotations.map((ann) => (
            <ReferenceLine
              key={ann.id}
              x={ann.event_date}
              stroke="#FF8A65"
              strokeDasharray="4 3"
              strokeWidth={1.4}
              label={{
                value: `${formatShortDate(ann.event_date)} · ${ann.category.toUpperCase()}`,
                position: "insideTopRight",
                fill: "#FF8A65",
                fontSize: 10,
                fontWeight: 500,
              }}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function DarkAiSessionsChart({
  data,
}: {
  data: Array<{ sourceName: string; sessions: number; contactEvents: number }>;
}) {
  if (data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-[13px] text-sec glass-tile rounded-xl border-dashed">
        Nenhuma sessão de IA importada.
      </div>
    );
  }

  return (
    <div className="w-full h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, left: 8, bottom: 4 }}>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="rgba(255,255,255,0.08)"
            horizontal={false}
          />
          <XAxis
            type="number"
            tick={{ fontSize: 11, fill: "rgba(251,247,241,0.66)" }}
            axisLine={{ stroke: "rgba(255,255,255,0.12)" }}
            tickLine={false}
            allowDecimals={false}
          />
          <YAxis
            type="category"
            dataKey="sourceName"
            width={136}
            tick={{ fontSize: 11, fill: "#FBF7F1" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            contentStyle={{
              backgroundColor: "#181430",
              border: "1px solid rgba(255,255,255,0.14)",
              borderRadius: "10px",
              fontSize: "12px",
              color: "#FBF7F1",
              boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
            }}
            labelStyle={{ color: "#B9B3D1", marginBottom: "4px" }}
            itemStyle={{ color: "#FBF7F1" }}
            formatter={(value: unknown, name: unknown) => [
              Number(value).toLocaleString("pt-BR"),
              name === "sessions" ? "Sessões" : "Eventos de contato",
            ]}
          />
          <Bar dataKey="sessions" fill="#6B5FA8" radius={[0, 6, 6, 0]} barSize={16} />
          <Bar dataKey="contactEvents" fill="#FF8A65" radius={[0, 6, 6, 0]} barSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function ClientSparkline({
  values,
  id,
  accent = "#6B5FA8",
}: {
  values: number[];
  id: string;
  accent?: string;
}) {
  const safeValues = values.length >= 2 ? values : [12, 18, 16, 24, 29, 36];
  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const range = max - min || 1;
  const width = 180;
  const height = 56;
  const padX = 4;
  const padY = 8;

  const coords = safeValues.map((v, i) => {
    const x = padX + (i / (safeValues.length - 1)) * (width - padX * 2);
    const y = height - padY - ((v - min) / range) * (height - padY * 2);
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`)
    .join(" ");
  const areaPath = `${linePath} L${coords[coords.length - 1].x},${height - 2} L${coords[0].x},${height - 2} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-[140px] sm:w-[180px] h-[52px] sm:h-[56px] shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.4" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${id})`} />
      <path
        d={linePath}
        fill="none"
        stroke={accent}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function DashboardPage() {
  const { activeSiteId, viewMode, role, authLoading } = useAppContext();
  const isAdmin = role === "admin";
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyDemo, setBusyDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [oppRange, setOppRange] = useState<"8-20" | "4-15">("8-20");
  const [pageTab, setPageTab] = useState<"ctr" | "movers" | "first">("ctr");

  const loadDashboard = useCallback(async () => {
    if (!activeSiteId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/dashboard?siteId=${activeSiteId}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Falha ao carregar os dados do painel.");
      const json = (await res.json()) as DashboardPayload;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setLoading(false);
    }
  }, [activeSiteId]);

  useEffect(() => {
    if (!authLoading && activeSiteId) {
      void loadDashboard();
    } else if (!authLoading && !activeSiteId) {
      setLoading(false);
    }
  }, [authLoading, activeSiteId, loadDashboard]);

  async function handleDemoAction(action: "load" | "clear") {
    setBusyDemo(true);
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: activeSiteId, action }),
      });
      if (!res.ok) throw new Error("Não foi possível atualizar o dataset de demonstração.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao processar ação.");
    } finally {
      setBusyDemo(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-72 glass-tile rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-36 glass-tile rounded-[20px]" />
          <div className="h-36 glass-tile rounded-[20px]" />
          <div className="h-36 glass-tile rounded-[20px]" />
        </div>
        <div className="h-80 solid-panel" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="solid-panel p-8 text-center space-y-4">
        <AlertTriangle className="h-8 w-8 text-accent mx-auto" />
        <p className="text-[14px] font-medium text-on-surface">
          {error ?? "Painel indisponível."}
        </p>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="btn-amber h-10 px-5 text-[13px] cursor-pointer"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const isClientView = viewMode === "cliente";
  const ga4CheckedCount = data.ga4Checklist.filter((i) => i.checked).length;
  const ga4FullyTrusted =
    data.ga4Checklist.length > 0 && ga4CheckedCount === data.ga4Checklist.length;
  const noiseAnnotations = data.annotations.filter((a) => a.category === "coleta");

  const connectorHealth = data.connectorHealth ?? [];
  const ga4Health = connectorHealth.find((h) => h.connector === "ga4");
  const gscHealth = connectorHealth.find((h) => h.connector === "gsc");
  const gscDown = gscHealth?.status === "caido";
  const ga4Down = ga4Health?.status === "caido";

  const clicksDelta =
    !gscDown &&
    data.metrics.previousOrganicClicks !== null && data.metrics.previousOrganicClicks > 0
      ? Math.round(
          ((data.metrics.totalOrganicClicks - data.metrics.previousOrganicClicks) /
            data.metrics.previousOrganicClicks) *
            1000
        ) / 10
      : null;

  const sparklineClicks = data.metrics.organicClicksSeries.slice(-14).map((s) => s.clicks);
  const countByKind = (kind: ContactKind) =>
    data.metrics.contactEvents.byEvent
      .filter((e) => contactKind(e.eventName) === kind)
      .reduce((acc, e) => acc + e.count, 0);
  const whatsappCount = countByKind("whatsapp");
  const formCount = countByKind("formulario");
  const otherCount = countByKind("outro");
  const pendingIntegrations =
    (data.integrationsSummary?.open ?? 0) + (data.integrationsSummary?.inProgress ?? 0);

  return (
    <div className="flex flex-col gap-6">
      {/* Explicit Fictional Demo Strip */}
      {data.isDemoData && (
        <div className="solid-panel border-l-[3px] border-l-accent px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-[13px]">
            <span className="px-2.5 py-0.5 rounded-full bg-accent text-on-accent text-[12px] font-medium tracking-wide">
              DADOS FICTÍCIOS DE DEMO
            </span>
            <span className="text-sec">
              {isClientView
                ? "Resumo executivo simulado para validação visual — estes números não são reais."
                : `Série simulada sobre URLs e marcos reais de ${data.site.slug}. Ao conectar as APIs do GA4/Search Console ou importar CSVs reais, os dados oficiais substituem o demo.`}
            </span>
          </div>
          {isAdmin && (
            <button
              type="button"
              disabled={busyDemo}
              onClick={() => void handleDemoAction("clear")}
              className="btn-secondary shrink-0 px-3.5 py-1.5 text-[12px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Limpar dados demo</span>
            </button>
          )}
        </div>
      )}

      {/* Page Header — rótulo + display 40/300 (Stitch) */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="rf-label text-on-surface-variant mb-2">
            {isClientView ? "Resumo de resultados do site" : `Visão estratégica · ${data.site.slug}`}
          </p>
          <h1 className="rf-display text-on-surface mb-2">
            {isClientView ? <>Resumo de <em className="accent-word">Resultados</em> do Site</> : <>Painel <em className="accent-word">Principal</em></>}
          </h1>
          <p className="text-[14px] text-sec">
            {isClientView
              ? `Leitura direta dos últimos 30 dias em ${data.site.slug} em comparação com o período anterior.`
              : "Busca orgânica, conversões GA4, visibilidade em IAs e marcos editoriais — últimos 30 dias."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-3 py-1.5 rounded-full bg-teal-mid border border-white/15 text-[12px] font-medium text-sec tabular-nums">
            Janela: 30 dias
          </span>
          {!isClientView && (
            <Link
              href="/dados"
              className="btn-secondary h-9 px-4 text-[12px] inline-flex items-center gap-1.5"
            >
              <Database className="h-3.5 w-3.5" />
              <span>Importar CSV (GSC / GA4)</span>
            </Link>
          )}
        </div>
      </div>

      {isAdmin && <RetencaoAviso />}

      {connectorHealth.length > 0 && (
        <div className="glass-surface rounded-2xl px-4 py-3 flex flex-wrap items-center gap-3">
          <span className="text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
            Fontes de dados
          </span>
          <HelpTooltip helpKey="conectores.saude" align="left" />
          <ConnectorHealthBadges health={connectorHealth} compact={isClientView} showReconnect={isAdmin} />
          <GoogleExpiryNotice expiry={data.googleExpiry} showReconnect={isAdmin} />
        </div>
      )}

      {/* FAIXA 1 (Strategic): Box de Luz 7 cols + 2 KPIs Vidro 2.0 5 cols */}
      {!isClientView && data.hasMetrics && (
        <section
          aria-label="Indicadores principais"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
          <LightBox
            photo={PHOTO_BY_SCREEN.painelEstrategica}
            alt="Mesa de trabalho ao entardecer com notebook e gráficos de busca"
            priority
            className="lg:col-span-7 min-h-[340px]"
          >
            <div>
              <p className="rf-label text-on-surface/85 flex items-center gap-1.5">Cliques vindos do Google <HelpTooltip helpKey="painel.cliques" align="left" /></p>
              <div className="h-px w-12 bg-accent mt-2.5" />
              <div className="mt-5 flex flex-wrap items-baseline gap-3">
                <StaleKpi health={gscHealth}>
                  <span className="rf-kpi text-on-surface">
                    {data.metrics.totalOrganicClicks.toLocaleString("pt-BR")}
                  </span>
                  <span className="text-[13px] text-on-surface/80">cliques orgânicos</span>
                </StaleKpi>
                {clicksDelta !== null && (
                  <span
                    className={`inline-flex items-center rounded-full bg-surface/70 border border-white/15 px-2.5 py-0.5 text-[13px] font-medium tabular-nums whitespace-nowrap ${
                      clicksDelta >= 0 ? "text-positive" : "text-accent-text"
                    }`}
                  >
                    {clicksDelta >= 0 ? "↑ +" : "↓ "}
                    {clicksDelta.toFixed(1).replace(".", ",")}%
                  </span>
                )}
              </div>
              <div className={`mt-4 flex flex-wrap items-center gap-2.5 tabular-nums ${gscDown ? "hidden" : ""}`}>
                <span className="inline-flex items-center rounded-full bg-surface/55 border border-white/15 px-3.5 py-1 text-[13px] text-on-surface whitespace-nowrap">
                  Sem marca {data.metrics.brandSplit.nonBrandPct}%
                </span>
                <span className="inline-flex items-center rounded-full bg-surface/55 border border-white/15 px-3.5 py-1 text-[13px] text-on-surface whitespace-nowrap">
                  Com marca {data.metrics.brandSplit.brandPct}%
                </span>
              </div>
            </div>
            <div className="flex items-end justify-between gap-4">
              <p className="text-[12px] text-on-surface/75 max-w-[220px]">
                Tendência dos últimos 14 dias · série completa com marcos no painel 1 abaixo.
              </p>
              <ClientSparkline values={sparklineClicks} id="lightboxSparkClicks" accent="#FF8A65" />
            </div>
          </LightBox>

          <div className="lg:col-span-5 flex flex-col gap-6">
            {/* Vidro 2.0 #1: Contatos */}
            <article className="glass-2 rf-card flex-1 p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[16px] font-medium text-on-surface flex items-center gap-1.5">Contatos gerados pelo site <HelpTooltip helpKey="painel.contatos" align="left" /></h2>
                  <Link
                    href="/dados#checklist-ga4"
                    title="Checklist de Confiabilidade GA4"
                    className={`text-[12px] font-medium tabular-nums whitespace-nowrap ${
                      ga4FullyTrusted ? "text-positive" : "text-accent-text"
                    }`}
                  >
                    GA4 {ga4CheckedCount}/{data.ga4Checklist.length}
                  </Link>
                </div>
                <div className="h-px w-12 bg-accent mt-2" />
                <div className="mt-4 flex items-baseline gap-2.5">
                  <StaleKpi health={ga4Health}>
                    <span className="rf-kpi text-on-surface">
                      {data.metrics.contactEvents.total.toLocaleString("pt-BR")}
                    </span>
                    <span className="text-[13px] text-on-surface/80">contatos no período</span>
                  </StaleKpi>
                </div>
              </div>
              <div className={`mt-5 grid ${otherCount > 0 ? "grid-cols-4" : "grid-cols-3"} gap-3 pt-4 border-t border-white/10 tabular-nums ${ga4Down ? "hidden" : ""}`}>
                <div>
                  <div className="text-[13px] text-on-surface/75">WhatsApp</div>
                  <div className="text-[20px] text-on-surface mt-0.5">{whatsappCount}</div>
                </div>
                <div>
                  <div className="text-[13px] text-on-surface/75">Formulário</div>
                  <div className="text-[20px] text-on-surface mt-0.5">{formCount}</div>
                </div>
                {otherCount > 0 && (
                  <div>
                    <div className="text-[13px] text-on-surface/75">Outros</div>
                    <div className="text-[20px] text-on-surface mt-0.5">{otherCount}</div>
                  </div>
                )}
                <div>
                  <div className="text-[13px] text-on-surface/75">Total</div>
                  <div className="text-[20px] text-accent-text mt-0.5">
                    {data.metrics.contactEvents.total}
                  </div>
                </div>
              </div>
            </article>

            {/* Vidro 2.0 #2: Sessões de IAs (GEO) */}
            <article className="glass-2 rf-card flex-1 p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[16px] font-medium text-on-surface flex items-center gap-1.5">Sessões vindas de IAs <HelpTooltip helpKey="painel.sessoes-ia" align="left" /></h2>
                  <span className="inline-flex items-center rounded-full bg-teal-mid border border-positive/40 px-2.5 py-0.5 text-[12px] font-medium text-positive">
                    GEO
                  </span>
                </div>
                <div className="h-px w-12 bg-accent mt-2" />
              </div>
              <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
                <StaleKpi health={ga4Health}>
                  <span className="rf-kpi text-on-surface">
                    {data.metrics.aiSessions.totalSessions.toLocaleString("pt-BR")}
                  </span>
                  <span className="text-[13px] text-on-surface/80">sessões de ChatGPT, Gemini & cia.</span>
                </StaleKpi>
              </div>
              <div className={`mt-3 flex items-center justify-between text-[13px] text-on-surface/80 tabular-nums ${ga4Down ? "hidden" : ""}`}>
                <span>{data.metrics.aiSessions.bySource.length} fontes de IA identificadas</span>
                <span className="text-accent-text whitespace-nowrap">
                  {data.metrics.aiSessions.totalContacts} contatos
                </span>
              </div>
              <Link href="/visitas-ia" className="mt-2 text-[13px] text-accent-text hover:underline">
                Ver páginas de entrada →
              </Link>
            </article>
          </div>
        </section>
      )}

      {/* FAIXA 2 (Strategic): operação em painéis sólidos, pesos 5 / 4 / 3 */}
      {!isClientView && (
        <section
          aria-label="Resumo operacional"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 items-stretch"
        >
          {/* Cadência Editorial */}
          <article className="lg:col-span-5 solid-panel rf-card p-6 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[18px] leading-[26px] font-normal tracking-[-0.2px] text-on-surface">
                Cadência Editorial ({data.cadence.cadenceLabel}) <HelpTooltip helpKey="painel.cadencia" align="left" />
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-primary text-[12px] font-medium text-on-surface tabular-nums">
                30d
              </span>
            </div>
            <div className="flex items-baseline gap-2.5 tabular-nums">
              <span className="text-[32px] leading-[36px] font-medium text-on-surface">
                {String(data.cadence.postsLast30Days).padStart(2, "0")}
              </span>
              <span className="text-[13px] text-sec">posts publicados</span>
            </div>
            <div className="text-[13px] text-sec flex flex-col gap-1">
              <span className="line-clamp-1">
                Último:{" "}
                <strong className="font-medium text-on-surface tabular-nums">
                  {formatShortDate(data.cadence.lastPublishedDate ?? "")}
                </strong>{" "}
                · {data.cadence.lastPublishedTitle ?? "Nenhum artigo"}
              </span>
              <span className="tabular-nums">
                Pautas agendadas:{" "}
                <strong className="font-medium text-on-surface">
                  {data.cadence.upcomingPlanned.length}
                </strong>{" "}
                · Caixa de Ideias:{" "}
                <strong className="font-medium text-on-surface">
                  {data.cadence.ideasCount}
                </strong>
              </span>
              {data.cadence.daysSinceLastPost !== null && data.cadence.daysSinceLastPost > 7 && (
                <span className="text-[12px] font-medium text-accent-text flex items-center gap-1.5 mt-0.5">
                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                  Ritmo pausado há {data.cadence.daysSinceLastPost} dias
                </span>
              )}
            </div>
            <Link
              href="/conteudo"
              className="pt-2.5 border-t border-[rgba(255,255,255,0.10)] text-[12px] font-medium text-accent-text hover:underline flex items-center justify-between"
            >
              <span>Abrir silos e pautas</span>
              <span>→</span>
            </Link>
          </article>

          {/* Red Flags SEO/GEO — painel sólido mais escuro */}
          <article className="lg:col-span-4 solid-deep rf-card p-6 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[18px] leading-[26px] font-normal tracking-[-0.2px] text-on-surface flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-accent" />
                <span>Red Flags SEO/GEO</span>
                <HelpTooltip helpKey="painel.red-flags" align="left" />
              </h2>
              <Link
                href="/auditoria"
                className="text-[12px] font-medium text-accent-text hover:underline shrink-0"
              >
                Abrir /auditoria →
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              <Link
                href="/auditoria"
                className="px-3 py-1.5 rounded-full bg-accent text-on-accent text-[13px] font-medium"
              >
                Crítico · {data.auditSummary.critico}
              </Link>
              <Link
                href="/auditoria"
                className="px-3 py-1.5 rounded-full border border-accent text-accent-text text-[13px] font-medium"
              >
                Alto · {data.auditSummary.alto}
              </Link>
              <Link
                href="/auditoria"
                className="px-3 py-1.5 rounded-full bg-outline text-on-surface text-[13px] font-medium"
              >
                Médio · {data.auditSummary.medio}
              </Link>
            </div>
            <p className="text-[13px] text-sec tabular-nums">
              {data.auditSummary.totalOpen} achados abertos aguardando verificação.
            </p>
            <Link
              href="/auditoria?tab=integracoes"
              className="pt-2.5 border-t border-[rgba(255,255,255,0.10)] text-[12px] font-medium flex items-center justify-between gap-2 group tabular-nums"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <PlugZap className="h-3.5 w-3.5 text-accent-text shrink-0" />
                <span className="text-on-surface truncate">Integrações GA4/GSC:</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                    pendingIntegrations > 0
                      ? "bg-accent/20 border border-accent/60 text-accent-text-hover"
                      : "bg-outline/30 border border-outline text-on-surface"
                  }`}
                >
                  {pendingIntegrations > 0
                    ? `${pendingIntegrations} pendentes`
                    : `${data.integrationsSummary?.resolved ?? 0}/${data.integrationsSummary?.total ?? 8} OK`}
                </span>
              </span>
              <span className="text-accent-text group-hover:underline shrink-0">→</span>
            </Link>
          </article>

          {/* Marcos Históricos */}
          <article className="md:col-span-2 lg:col-span-3 solid-panel rf-card p-6 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[18px] leading-[26px] font-normal tracking-[-0.2px] text-on-surface flex items-center gap-2">
                <Info className="h-4 w-4 text-outline" />
                <span>Marcos Históricos ({data.annotations.length})</span>
                <HelpTooltip helpKey="painel.marcos" align="left" />
              </h2>
              <Link
                href="/dados"
                className="text-[12px] font-medium text-sec hover:text-on-surface"
              >
                Editar
              </Link>
            </div>
            <ul className="flex flex-col gap-1.5 text-[13px] tabular-nums">
              {data.annotations.slice(-4).map((ann, idx) => (
                <li key={ann.id} className="flex items-center justify-between gap-3">
                  <span
                    className={`font-mono-code text-[12px] shrink-0 ${
                      idx === 0 || ann.category === "coleta" ? "text-accent-text" : "text-sec"
                    }`}
                  >
                    {formatShortDate(ann.event_date)}
                  </span>
                  <span className="text-on-surface truncate text-right">{ann.title}</span>
                </li>
              ))}
            </ul>
          </article>
        </section>
      )}

      {/* Commercial & Collection Alarm Banner (Strategic View Only) */}
      {!isClientView && data.site.commercial_alarm_text && (
        <div
          role="alert"
          className="solid-panel border-l-[3px] border-l-accent px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start sm:items-center gap-3 text-[13px]">
            <AlertTriangle className="h-[18px] w-[18px] text-accent shrink-0 mt-0.5 sm:mt-0" />
            <p className="text-on-surface">
              <strong className="font-medium text-accent-text">
                Alerta comercial e de coleta:
              </strong>{" "}
              {data.site.commercial_alarm_text}
            </p>
          </div>
          <Link
            href="/auditoria"
            className="text-[13px] font-medium text-accent-text hover:underline shrink-0"
          >
            Revisar ({data.auditSummary.totalOpen}) →
          </Link>
        </div>
      )}

      {/* EMPTY STATE — Screen 8: faixa 7/5 (Box de Luz + sólido). Zero números inventados */}
      {!data.hasMetrics ? (
        <section
          aria-label="Estado vazio"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
          <LightBox
            photo={PHOTO_BY_SCREEN.painelVazio}
            alt="Notebook aguardando a conexão das fontes de dados"
            priority
            className="lg:col-span-7 min-h-[340px]"
          >
            <div>
              <p className="rf-label text-on-surface/85">Site sem dados de tráfego</p>
              <div className="h-px w-12 bg-accent mt-2.5" />
              <h2 className="mt-5 text-[22px] leading-[28px] heading-tight text-on-surface max-w-[460px]">
                Aguardando conexão das APIs (GA4 / Search Console) ou CSVs
              </h2>
              <p className="mt-3 text-[14px] text-on-surface/80 leading-relaxed max-w-[460px]">
                Nenhum número de tráfego ou conversão é inventado. Conecte as APIs gratuitas no
                Onboarding guiado, importe CSVs manuais ou carregue o conjunto de demonstração
                sinalizado.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/onboarding"
                className="btn-amber h-10 px-5 text-[13px] inline-flex items-center justify-center gap-2"
              >
                <Database className="h-4 w-4" />
                <span>{isAdmin ? "Conectar APIs (Onboarding)" : "Conectar Conta Google"}</span>
              </Link>
              {isAdmin && (
                <>
                  <Link
                    href="/dados"
                    className="btn-secondary h-10 px-5 text-[13px] inline-flex items-center justify-center gap-2"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Importar CSVs manuais</span>
                  </Link>
                  <button
                    type="button"
                    disabled={busyDemo}
                    onClick={() => void handleDemoAction("load")}
                    className="btn-secondary h-10 px-5 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <FlaskConical className="h-4 w-4 text-accent-text" />
                    <span>{busyDemo ? "Carregando..." : "Carregar demo (fictício)"}</span>
                  </button>
                </>
              )}
            </div>
          </LightBox>

          {/* Sólido profundo: o que já existe de verdade neste site */}
          <article className="solid-deep lg:col-span-5 rounded-[20px] p-6 sm:p-7 flex flex-col gap-5">
            <div>
              <p className="rf-label text-on-surface-variant">Já disponível neste site</p>
              <p className="text-[13px] text-sec mt-2">
                Dados editoriais e de auditoria que não dependem do GA4 nem do Search Console.
              </p>
            </div>
            <ul className="flex flex-col divide-y divide-white/10 text-[14px] text-on-surface tabular-nums">
              {[
                { label: "Marcos históricos", value: data.annotations.length, href: "/dados" },
                { label: "Achados de auditoria abertos", value: data.auditSummary.totalOpen, href: "/auditoria" },
                { label: "Posts publicados (30 dias)", value: data.cadence.postsLast30Days, href: "/conteudo" },
                {
                  label: "Pautas agendadas · ideias",
                  value: `${data.cadence.upcomingPlanned.length} · ${data.cadence.ideasCount}`,
                  href: "/conteudo",
                },
                {
                  label: "Checklist de coleta GA4",
                  value: `${ga4CheckedCount}/${data.ga4Checklist.length}`,
                  href: "/dados#checklist-ga4",
                },
              ].map((item) => (
                <li key={item.label} className="py-2.5 first:pt-0 last:pb-0">
                  {isAdmin ? (
                    <Link
                      href={item.href}
                      className="flex items-baseline justify-between gap-3 hover:text-accent-text transition-colors"
                    >
                      <span>{item.label}</span>
                      <span className="text-on-surface font-medium shrink-0">{item.value} →</span>
                    </Link>
                  ) : (
                    <span className="flex items-baseline justify-between gap-3">
                      <span>{item.label}</span>
                      <span className="font-medium shrink-0">{item.value}</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </article>
        </section>
      ) : isClientView ? (
        /* VISÃO CLIENTE — Screen 2: faixas 7/5 + 5/7 (LightBox + Vidro 2.0 + sólidos) */
        <div className="flex flex-col gap-6">
          {/* FAIXA 1: Box de Luz (cliques) 7 cols + Vidro 2.0 (contatos) 5 cols */}
          <section
            aria-label="Indicadores executivos"
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
          >
            <LightBox
              photo={PHOTO_BY_SCREEN.painelCliente}
              alt="Reunião de apresentação de resultados com o cliente"
              priority
              className="lg:col-span-7 min-h-[300px]"
            >
              <div>
                <p className="rf-label text-on-surface/85 flex items-center gap-1.5">Cliques vindos do Google <HelpTooltip helpKey="painel.cliques" align="left" /></p>
                <div className="h-px w-12 bg-accent mt-2.5" />
                <p className="text-[13px] text-on-surface/80 mt-3">
                  Visitas orgânicas recebidas nos últimos 30 dias
                </p>
                <div className="mt-4 flex flex-wrap items-baseline gap-3 tabular-nums">
                  <StaleKpi health={gscHealth}>
                    <span className="rf-kpi text-on-surface">
                      {data.metrics.totalOrganicClicks.toLocaleString("pt-BR")}
                    </span>
                    <span className="text-[13px] text-on-surface/80">visitas</span>
                  </StaleKpi>
                </div>
              </div>
              <div className="flex items-end justify-between gap-4">
                {clicksDelta !== null ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full bg-surface/70 border border-white/15 px-3 py-1 text-[13px] font-medium tabular-nums ${
                      clicksDelta >= 0 ? "text-positive" : "text-accent-text"
                    }`}
                  >
                    {clicksDelta >= 0 ? (
                      <ArrowUpRight className="h-4 w-4" />
                    ) : (
                      <ArrowDownRight className="h-4 w-4" />
                    )}
                    {clicksDelta >= 0
                      ? `+${clicksDelta.toFixed(1).replace(".", ",")}% acima do período anterior`
                      : `${clicksDelta.toFixed(1).replace(".", ",")}% vs período anterior`}
                  </span>
                ) : (
                  <span className="text-[12px] text-on-surface/75">
                    Sem período anterior para comparar.
                  </span>
                )}
                <ClientSparkline values={sparklineClicks} id="clientSparkClicks" accent="#FF8A65" />
              </div>
            </LightBox>

            {/* Vidro 2.0: Contatos (só dados reais do GA4 — sem série inventada) */}
            <article className="glass-2 rf-card lg:col-span-5 p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div>
                <h2 className="text-[16px] font-medium text-on-surface flex items-center gap-1.5">Contatos gerados pelo site <HelpTooltip helpKey="painel.contatos" align="left" /></h2>
                <div className="h-px w-12 bg-accent mt-2" />
                <p className="text-[13px] text-sec mt-3">
                  {otherCount > 0 ? "WhatsApp, formulários e outros contatos" : "Cliques no WhatsApp e envios de formulário"}
                </p>
                <div className="mt-4 flex items-baseline gap-2.5 tabular-nums">
                  <StaleKpi health={ga4Health}>
                    <span className="rf-kpi text-accent-text">
                      {data.metrics.contactEvents.total.toLocaleString("pt-BR")}
                    </span>
                    <span className="text-[13px] text-on-surface/80">contatos</span>
                  </StaleKpi>
                </div>
              </div>
              <div className={`flex flex-col gap-3 pt-4 border-t border-white/10 tabular-nums ${ga4Down ? "hidden" : ""}`}>
                {data.metrics.contactEvents.total > 0 && (
                  <div
                    className="h-2 w-full rounded-full bg-white/10 overflow-hidden flex"
                    role="img"
                    aria-label={`${whatsappCount} pelo WhatsApp, ${formCount} por formulário e ${otherCount} por outros contatos`}
                  >
                    <div
                      className="h-full bg-outline"
                      style={{ width: `${(whatsappCount / data.metrics.contactEvents.total) * 100}%` }}
                    />
                    <div
                      className="h-full bg-accent"
                      style={{ width: `${(formCount / data.metrics.contactEvents.total) * 100}%` }}
                    />
                    <div className="h-full bg-white/40 flex-1" />
                  </div>
                )}
                <div className="flex items-center justify-between text-[13px]">
                  <span className="inline-flex items-center gap-1.5 text-on-surface">
                    <span className="h-2 w-2 rounded-full bg-outline" aria-hidden="true" />
                    WhatsApp {whatsappCount}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-on-surface">
                    <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                    Formulários {formCount}
                  </span>
                  {otherCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-on-surface">
                      <span className="h-2 w-2 rounded-full bg-white/40" aria-hidden="true" />
                      Outros {otherCount}
                    </span>
                  )}
                </div>
                {!ga4FullyTrusted && (
                  <span className="text-[12px] text-accent-text inline-flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    Coleta GA4 em validação ({ga4CheckedCount}/{data.ga4Checklist.length})
                  </span>
                )}
              </div>
            </article>
          </section>

          {/* FAIXA 2: Sólido profundo (páginas novas) 5 cols + Sólido (variação) 7 cols */}
          <section
            aria-label="Páginas em destaque"
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
          >
            <article className="solid-deep lg:col-span-5 rounded-[20px] p-6 sm:p-7 flex flex-col gap-5">
              <div>
                <p className="rf-label text-on-surface-variant flex items-center gap-1.5">Páginas novas no Google <HelpTooltip helpKey="painel.paginas-novas" align="left" /></p>
                <p className="text-[13px] text-sec mt-2">
                  Conteúdos que começaram a aparecer nas buscas
                </p>
                {gscDown && <StaleKpi health={gscHealth} className="mt-3">{null}</StaleKpi>}
              </div>
              {data.metrics.firstImpressionPages.length === 0 ? (
                <p className="text-[13px] text-sec">
                  Nenhuma página estreante identificada nesta comparação de períodos.
                </p>
              ) : (
                <ol className="flex flex-col divide-y divide-white/10 text-[14px] text-on-surface tabular-nums">
                  {data.metrics.firstImpressionPages.slice(0, 4).map((p, i) => (
                    <li
                      key={p.pagePath}
                      className="py-2.5 first:pt-0 flex items-baseline justify-between gap-3"
                      title={p.pagePath}
                    >
                      <span className="truncate">
                        <span className="text-on-surface-variant mr-2">{String(i + 1).padStart(2, "0")}</span>
                        {p.postTitle ?? p.pagePath}
                      </span>
                      <span className="text-[12px] text-sec shrink-0">{p.clicks} visitas</span>
                    </li>
                  ))}
                </ol>
              )}
            </article>

            <article className="solid-panel lg:col-span-7 p-6 sm:p-7 flex flex-col gap-5">
              <div>
                <p className="rf-label text-on-surface-variant flex items-center gap-1.5">Páginas que mais cresceram e caíram <HelpTooltip helpKey="painel.altas-quedas" align="left" /></p>
                <p className="text-[13px] text-sec mt-2">Variação de visitas vindas do Google</p>
                {gscDown && <StaleKpi health={gscHealth} className="mt-3">{null}</StaleKpi>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 tabular-nums">
                <div className="flex flex-col gap-2.5">
                  <span className="text-[12px] font-medium text-positive flex items-center gap-1.5">
                    <TrendingUp className="h-3.5 w-3.5" />
                    Em alta
                  </span>
                  {data.metrics.pageMovers.risers.length === 0 ? (
                    <p className="text-[13px] text-sec">Sem comparação anterior.</p>
                  ) : (
                    data.metrics.pageMovers.risers.slice(0, 3).map((r) => (
                      <p
                        key={r.pagePath}
                        className="text-[13px] text-on-surface flex items-baseline justify-between gap-2"
                        title={r.pagePath}
                      >
                        <span className="truncate">{r.postTitle ?? r.pagePath}</span>
                        <span className="text-positive font-medium shrink-0">+{r.deltaClicks}</span>
                      </p>
                    ))
                  )}
                </div>
                <div className="flex flex-col gap-2.5">
                  <span className="text-[12px] font-medium text-accent-text flex items-center gap-1.5">
                    <ArrowDownRight className="h-3.5 w-3.5" />
                    Em queda
                  </span>
                  {data.metrics.pageMovers.fallers.length === 0 ? (
                    <p className="text-[13px] text-sec">Sem quedas relevantes.</p>
                  ) : (
                    data.metrics.pageMovers.fallers.slice(0, 3).map((f) => (
                      <p
                        key={f.pagePath}
                        className="text-[13px] text-on-surface flex items-baseline justify-between gap-2"
                        title={f.pagePath}
                      >
                        <span className="truncate">{f.postTitle ?? f.pagePath}</span>
                        <span className="text-accent-text font-medium shrink-0">{f.deltaClicks}</span>
                      </p>
                    ))
                  )}
                </div>
              </div>
            </article>
          </section>
        </div>
      ) : (
        /* VISÃO ESTRATÉGICA — Screen 1: All 10 Metrics on Solid Panels */
        <div className="flex flex-col gap-6">
          {/* Row 1: Metric 1 (7 cols) + Metric 2 (5 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Metric 1: Cliques orgânicos */}
            <section className="lg:col-span-7 solid-panel p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-[18px] leading-[26px] font-normal tracking-[-0.2px] text-on-surface">
                    1. Cliques orgânicos <HelpTooltip helpKey="painel.cliques" align="left" />
                  </h2>
                  <p className="text-[13px] text-sec">
                    Série diária do Search Console com marcos de alteração
                  </p>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <span className="text-[26px] leading-[30px] font-medium text-on-surface">
                    {data.metrics.totalOrganicClicks.toLocaleString("pt-BR")}
                  </span>
                  {clicksDelta !== null && (
                    <span
                      className={`block text-[12px] font-medium ${
                        clicksDelta >= 0 ? "text-positive" : "text-accent-text"
                      }`}
                    >
                      {clicksDelta > 0
                        ? `+${clicksDelta.toFixed(1).replace(".", ",")}%`
                        : `${clicksDelta.toFixed(1).replace(".", ",")}%`}{" "}
                      vs período anterior
                    </span>
                  )}
                </div>
              </div>

              <DarkOrganicClicksChart
                series={data.metrics.organicClicksSeries}
                annotations={data.annotations}
              />

              {noiseAnnotations.length > 0 && (
                <div className="px-3.5 py-2.5 rounded-lg glass-tile border-l-2 border-l-accent text-[12px] text-sec flex items-start gap-2">
                  <CircleAlert className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-medium text-on-surface">Nota de coleta:</strong>{" "}
                    {noiseAnnotations
                      .map((a) => `${formatDateBr(a.event_date)} — ${a.description}`)
                      .join(" | ")}
                  </span>
                </div>
              )}

              {data.annotations.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-[rgba(255,255,255,0.08)]">
                  <p className="col-span-full text-[12px] text-sec flex items-center gap-1.5">
                    Mudou depois do marco: 28 dias antes x 28 depois
                    <HelpTooltip helpKey="painel.antes-depois" align="left" />
                  </p>
                  {data.annotations.map((ann) => (
                    <div key={ann.id} className="rounded-lg glass-tile px-3 py-2 text-[12px]">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-code font-medium text-accent-text">
                          {formatShortDate(ann.event_date)}
                        </span>
                        <span className="uppercase text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-primary text-on-surface">
                          {ann.category}
                        </span>
                      </div>
                      <p className="text-on-surface mt-1 line-clamp-1">{ann.title}</p>
                      {ann.impacto && <MarcoResumo impacto={ann.impacto} />}
                      {ann.page_path && (
                        <div className="text-[11px] mt-1">
                          <p className="font-mono-code text-sec truncate" title={ann.page_path}>
                            {ann.page_path}
                          </p>
                          {isAdmin && !isClientView && (
                            <Link href="/dados#marcos" className="text-accent-text hover:underline">
                              Ver antes e depois da página
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Metric 2: Cliques sem marca vs. com marca */}
            <section className="lg:col-span-5 solid-panel p-6 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-[18px] leading-[26px] font-normal tracking-[-0.2px] text-on-surface">
                  2. Cliques sem marca vs. com marca <HelpTooltip helpKey="painel.marca" align="left" />
                </h2>
                <p className="text-[13px] text-sec">
                  Classificação automática por expressão regular
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 tabular-nums">
                <div className="p-4 rounded-xl glass-tile">
                  <span className="text-[12px] font-medium text-sec">Sem marca</span>
                  <p className="text-[28px] leading-[32px] font-medium text-on-surface mt-1">
                    {data.metrics.brandSplit.nonBrandClicks.toLocaleString("pt-BR")}
                  </p>
                  <span className="text-[12px] text-sec">
                    {data.metrics.brandSplit.nonBrandPct}% do total
                  </span>
                </div>
                <div className="p-4 rounded-xl glass-tile">
                  <span className="text-[12px] font-medium text-accent-text">Com marca</span>
                  <p className="text-[28px] leading-[32px] font-medium text-on-surface mt-1">
                    {data.metrics.brandSplit.brandClicks.toLocaleString("pt-BR")}
                  </p>
                  <span className="text-[12px] text-sec">
                    {data.metrics.brandSplit.brandPct}% do total
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="w-full h-3 rounded-full overflow-hidden flex bg-[rgba(255,255,255,0.08)]">
                  <div
                    className="h-full bg-outline transition-all"
                    style={{ width: `${data.metrics.brandSplit.nonBrandPct}%` }}
                    title={`Sem marca: ${data.metrics.brandSplit.nonBrandPct}%`}
                  />
                  <div
                    className="h-full bg-accent transition-all"
                    style={{ width: `${data.metrics.brandSplit.brandPct}%` }}
                    title={`Com marca: ${data.metrics.brandSplit.brandPct}%`}
                  />
                </div>
                <div className="flex items-center justify-between text-[12px] text-sec">
                  <span>Aquisição orgânica</span>
                  <span>Busca nominal</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[rgba(255,255,255,0.08)] flex flex-col gap-1.5">
                <span className="text-[12px] font-medium text-sec">Regex ativa</span>
                <span className="font-mono-code text-[12px] px-3 py-1.5 rounded-full glass-tile text-on-surface self-start break-all">
                  /{data.site.brand_regex}/i
                </span>
              </div>
            </section>
          </div>

          {/* Row 2: Metric 3 (7 cols) + Metric 4 (5 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Metric 3: Consultas em posição 8 a 20 / 4 a 15 */}
            <section className="lg:col-span-7 solid-panel p-6 flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-[18px] leading-[26px] font-normal tracking-[-0.2px] text-on-surface">
                    3. Consultas em posição {oppRange === "8-20" ? "8 a 20" : "4 a 15"} <HelpTooltip helpKey="painel.oportunidades" align="left" />
                  </h2>
                  <p className="text-[13px] text-sec">
                    Oportunidades próximas da primeira página — clique para gerar pauta
                  </p>
                </div>
                <div className="p-0.5 rounded-full glass-tile inline-flex shrink-0 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setOppRange("8-20")}
                    className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                      oppRange === "8-20"
                        ? "bg-primary text-on-surface"
                        : "text-sec hover:text-on-surface"
                    }`}
                  >
                    Pos 8–20
                  </button>
                  <button
                    type="button"
                    onClick={() => setOppRange("4-15")}
                    className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                      oppRange === "4-15"
                        ? "bg-primary text-on-surface"
                        : "text-sec hover:text-on-surface"
                    }`}
                  >
                    Pos 4–15
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[rgba(255,255,255,0.08)] text-[12px] font-medium text-sec">
                      <th scope="col" className="py-2.5 pr-3">
                        Consulta
                      </th>
                      <th scope="col" className="py-2.5 px-3 text-right">
                        Posição
                      </th>
                      <th scope="col" className="py-2.5 px-3 text-right">
                        Impressões
                      </th>
                      <th scope="col" className="py-2.5 px-3 text-right">
                        Cliques
                      </th>
                      <th scope="col" className="py-2.5 pl-3 text-right">
                        Ação
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(255,255,255,0.06)] text-[13px] tabular-nums">
                    {(() => {
                      const minPos = oppRange === "8-20" ? 8 : 4;
                      const maxPos = oppRange === "8-20" ? 20 : 15;
                      const visibleOpps = data.metrics.opportunityQueries
                        .filter((q) => q.position >= minPos && q.position <= maxPos)
                        .slice(0, 12);
                      if (visibleOpps.length === 0) {
                        return (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-sec text-[13px]">
                              Nenhuma consulta sem marca entre posição {minPos} e {maxPos} neste
                              período.
                            </td>
                          </tr>
                        );
                      }
                      return visibleOpps.map((q) => {
                        const qs = new URLSearchParams({ tema: q.query });
                        if (q.suggestedUrl) qs.set("url", q.suggestedUrl);
                        return (
                          <tr
                            key={q.query}
                            className="table-row-48 hover:bg-white/[0.03] transition-colors"
                          >
                            <td className="py-2 pr-3 text-on-surface">{q.query}</td>
                            <td className="py-2 px-3 text-right">
                              <span className="px-2.5 py-0.5 rounded-full bg-primary text-[12px] font-medium text-on-surface">
                                {q.position.toFixed(1).replace(".", ",")}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right text-sec">
                              {q.impressions.toLocaleString("pt-BR")}
                            </td>
                            <td className="py-2 px-3 text-right text-on-surface">{q.clicks}</td>
                            <td className="py-2 pl-3 text-right whitespace-nowrap">
                              <Link
                                href={`/conteudo?${qs.toString()}#motor-multicanal`}
                                className="btn-secondary px-3 py-1 text-[12px] inline-block"
                              >
                                Gerar Pauta
                              </Link>
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Metric 4: Posição das consultas-alvo */}
            <section className="lg:col-span-5 solid-panel p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[18px] leading-[26px] font-normal tracking-[-0.2px] text-on-surface">
                    4. Posição das consultas-alvo <HelpTooltip helpKey="painel.posicao-alvo" align="left" />
                  </h2>
                  <p className="text-[13px] text-sec">
                    Acompanhamento de termos prioritários por silo
                  </p>
                </div>
                <Link
                  href="/dados"
                  className="text-[12px] font-medium text-accent-text hover:underline shrink-0"
                >
                  Editar lista →
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[rgba(255,255,255,0.08)] text-[12px] font-medium text-sec">
                      <th scope="col" className="py-2.5 pr-2">
                        Consulta
                      </th>
                      <th scope="col" className="py-2.5 px-2">
                        Silo
                      </th>
                      <th scope="col" className="py-2.5 px-2 text-right">
                        Pos.
                      </th>
                      <th scope="col" className="py-2.5 px-2 text-right">
                        Delta
                      </th>
                      <th scope="col" className="py-2.5 pl-2 text-right">
                        Cliques
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(255,255,255,0.06)] text-[13px] tabular-nums">
                    {data.metrics.targetQueriesTracking.map((tq) => {
                      const posDiff =
                        tq.position !== null && tq.previousPosition !== null
                          ? Math.round((tq.previousPosition - tq.position) * 10) / 10
                          : null;
                      return (
                        <tr
                          key={tq.id}
                          className="table-row-48 hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="py-2 pr-2 text-on-surface">{tq.query}</td>
                          <td className="py-2 px-2 text-sec">{tq.siloName ?? "—"}</td>
                          <td className="py-2 px-2 text-right text-on-surface">
                            {tq.position !== null ? (
                              tq.position.toFixed(1).replace(".", ",")
                            ) : (
                              <span className="text-on-surface-variant">—</span>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right font-medium whitespace-nowrap">
                            {posDiff !== null && posDiff !== 0 ? (
                              <span
                                className={
                                  posDiff > 0 ? "text-positive" : "text-accent-text"
                                }
                              >
                                {posDiff > 0
                                  ? `↑ +${posDiff.toFixed(1).replace(".", ",")}`
                                  : `↓ ${posDiff.toFixed(1).replace(".", ",")}`}
                              </span>
                            ) : (
                              <span className="text-on-surface-variant">—</span>
                            )}
                          </td>
                          <td className="py-2 pl-2 text-right text-on-surface">
                            {tq.clicks !== null ? tq.clicks : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Row 3: Métricas 5, 6 e 7 — abas de pasta presas a um box único */}
          <section aria-label="Desempenho por página" className="flex flex-col">
            <div role="tablist" aria-label="Desempenho por página" className="flex flex-wrap items-end gap-1 pl-3">
              {(
                [
                  { id: "ctr", label: "5. CTR com alta impressão", count: data.metrics.highImpressionCtrPages.length },
                  {
                    id: "movers",
                    label: "6. Altas e quedas",
                    count: data.metrics.pageMovers.risers.length + data.metrics.pageMovers.fallers.length,
                  },
                  { id: "first", label: "7. Primeira impressão", count: data.metrics.firstImpressionPages.length },
                ] as const
              ).map((t) => {
                const active = pageTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    id={`page-tab-${t.id}`}
                    aria-selected={active}
                    aria-controls="page-panel"
                    onClick={() => setPageTab(t.id)}
                    className={`relative -mb-px px-5 rounded-t-[12px] border text-[13px] font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors duration-150 ${
                      active
                        ? "z-10 py-3 bg-surface border-white/[.12] border-b-surface text-on-surface"
                        : "py-2.5 bg-surface-deep border-white/[.06] text-sec hover:text-on-surface"
                    }`}
                  >
                    {active && <span className="absolute top-0 left-4 right-4 h-[2px] rounded-b bg-accent" aria-hidden="true" />}
                    <span>{t.label}</span>
                    <span
                      className={`px-1.5 rounded-full text-[11px] tabular-nums ${
                        active ? "bg-primary text-on-surface" : "bg-white/[.06]"
                      }`}
                    >
                      {t.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              role="tabpanel"
              id="page-panel"
              aria-labelledby={`page-tab-${pageTab}`}
              className="bg-surface border border-white/[.12] rounded-[14px] shadow-[0_12px_40px_rgba(0,0,0,.35)] p-6 flex flex-col gap-4"
            >
              <div>
                <h2 className="text-[18px] leading-[26px] font-normal tracking-[-0.2px] text-on-surface">
                  {pageTab === "ctr"
                    ? "CTR em páginas com alta impressão"
                    : pageTab === "movers"
                      ? "Maiores altas e quedas por página"
                      : "Páginas com primeira impressão"}{" "}
                  <HelpTooltip helpKey="painel.desempenho-paginas" align="left" />
                </h2>
                <p className="text-[13px] text-sec">
                  {pageTab === "ctr"
                    ? "Baixo CTR (<2%) destacado em pêssego suave"
                    : pageTab === "movers"
                      ? "Variação de cliques vs período anterior"
                      : "URLs recém-visíveis no Google"}
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[.08] text-[12px] font-medium text-sec whitespace-nowrap">
                      <th scope="col" className="py-2 px-3">URL</th>
                      {pageTab === "ctr" && (
                        <>
                          <th scope="col" className="py-2 px-3 text-right w-[120px]">Impressões</th>
                          <th scope="col" className="py-2 px-3 text-right w-[90px]">CTR</th>
                        </>
                      )}
                      {pageTab === "movers" && (
                        <>
                          <th scope="col" className="py-2 px-3 w-[120px]">Tendência</th>
                          <th scope="col" className="py-2 px-3 text-right w-[120px]">Cliques (Δ)</th>
                        </>
                      )}
                      {pageTab === "first" && (
                        <>
                          <th scope="col" className="py-2 px-3 w-[180px]">Silo</th>
                          <th scope="col" className="py-2 px-3 text-right w-[90px]">Cliques</th>
                          <th scope="col" className="py-2 px-3 text-right w-[120px]">Impressões</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[.06] text-[13px] tabular-nums">
                    {pageTab === "ctr" &&
                      data.metrics.highImpressionCtrPages.map((p) => {
                        const lowCtr = p.ctr < 0.02;
                        return (
                          <tr key={p.pagePath} className={`table-row-48 ${lowCtr ? "bg-warning/10" : ""}`}>
                            <td className="py-2.5 px-3 max-w-0 w-full" title={p.postTitle ?? p.pagePath}>
                              <span className="font-mono-code text-[12px] text-on-surface block truncate">{p.pagePath}</span>
                              {p.postTitle && <span className="text-[11px] text-sec block truncate">{p.postTitle}</span>}
                            </td>
                            <td className="py-2.5 px-3 text-right text-sec">{p.impressions.toLocaleString("pt-BR")}</td>
                            <td className={`py-2.5 px-3 text-right font-medium ${lowCtr ? "text-warning" : "text-on-surface"}`}>
                              {formatPct(p.ctr)}
                            </td>
                          </tr>
                        );
                      })}

                    {pageTab === "movers" &&
                      [
                        ...data.metrics.pageMovers.risers.map((r) => ({ ...r, up: true })),
                        ...data.metrics.pageMovers.fallers.map((r) => ({ ...r, up: false })),
                      ].map((r) => (
                        <tr key={`${r.up ? "u" : "d"}-${r.pagePath}`} className="table-row-48">
                          <td className="py-2.5 px-3 max-w-0 w-full" title={r.postTitle ?? r.pagePath}>
                            <span className="font-mono-code text-[12px] text-on-surface block truncate">{r.pagePath}</span>
                            {r.postTitle && <span className="text-[11px] text-sec block truncate">{r.postTitle}</span>}
                          </td>
                          <td className={`py-2.5 px-3 text-[12px] font-medium ${r.up ? "text-positive" : "text-accent-text"}`}>
                            {r.up ? "↑ Alta" : "↓ Queda"}
                          </td>
                          <td className={`py-2.5 px-3 text-right font-medium ${r.up ? "text-positive" : "text-accent-text"}`}>
                            {r.up ? "+" : ""}
                            {r.deltaClicks}
                          </td>
                        </tr>
                      ))}

                    {pageTab === "first" &&
                      data.metrics.firstImpressionPages.map((p) => (
                        <tr key={p.pagePath} className="table-row-48">
                          <td className="py-2.5 px-3 max-w-0 w-full" title={p.postTitle ?? p.pagePath}>
                            <span className="font-mono-code text-[12px] text-on-surface block truncate">{p.pagePath}</span>
                            {p.postTitle && <span className="text-[11px] text-sec block truncate">{p.postTitle}</span>}
                          </td>
                          <td className="py-2.5 px-3 text-[12px] text-sec truncate">{p.siloName ?? "—"}</td>
                          <td className="py-2.5 px-3 text-right font-medium text-on-surface">{p.clicks}</td>
                          <td className="py-2.5 px-3 text-right text-sec">{p.impressions.toLocaleString("pt-BR")}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>

                {((pageTab === "ctr" && data.metrics.highImpressionCtrPages.length === 0) ||
                  (pageTab === "movers" &&
                    data.metrics.pageMovers.risers.length + data.metrics.pageMovers.fallers.length === 0) ||
                  (pageTab === "first" && data.metrics.firstImpressionPages.length === 0)) && (
                  <p className="text-[13px] text-sec py-8 text-center">
                    {pageTab === "ctr"
                      ? "Sem páginas com impressões suficientes no período."
                      : pageTab === "movers"
                        ? "Sem comparação com o período anterior."
                        : "Nenhuma página estreante identificada nesta comparação de períodos."}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Row 4: Metric 8 (5 cols) + Metric 9 (7 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Metric 8: Eventos de contato (GA4) */}
            <section className="lg:col-span-5 solid-panel p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[18px] leading-[26px] font-normal tracking-[-0.2px] text-on-surface">
                    8. Eventos de contato (GA4) <HelpTooltip helpKey="painel.contatos" align="left" />
                  </h2>
                  <p className="text-[13px] text-sec">Conversões registradas no período</p>
                </div>
                <span className="text-[28px] leading-[32px] font-medium text-accent-text tabular-nums">
                  {data.metrics.contactEvents.total.toLocaleString("pt-BR")}
                </span>
              </div>

              <div
                className={`px-3.5 py-2.5 rounded-lg border flex items-center justify-between gap-2 text-[12px] ${
                  ga4FullyTrusted
                    ? "border-outline bg-outline/15 text-positive"
                    : "border-accent bg-warning/10 text-accent-text"
                }`}
              >
                <span className="font-medium inline-flex items-center gap-1.5">
                  {ga4FullyTrusted ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  Checklist de Confiabilidade GA4: {ga4CheckedCount}/{data.ga4Checklist.length}{" "}
                  confirmados
                </span>
                <Link
                  href="/dados#checklist-ga4"
                  className="text-on-surface hover:underline shrink-0"
                >
                  Abrir
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                {data.metrics.contactEvents.byEvent.map((ev) => (
                  <div
                    key={ev.eventName}
                    className="glass-tile rounded-[14px] p-3.5 flex flex-col gap-1"
                  >
                    <span
                      className="font-mono-code text-[11px] text-sec truncate"
                      title={ev.eventName}
                    >
                      {ev.eventName}
                    </span>
                    <span className="text-[22px] font-medium text-on-surface">{ev.count}</span>
                    <span className="text-[11px] text-on-surface-variant truncate">{ev.label}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Metric 9: Contato por página de entrada */}
            <section className="lg:col-span-7 solid-panel p-6 flex flex-col gap-4">
              <div>
                <h2 className="text-[18px] leading-[26px] font-normal tracking-[-0.2px] text-on-surface">
                  9. Contato por página de entrada <HelpTooltip helpKey="painel.contato-por-pagina" align="left" />
                </h2>
                <p className="text-[13px] text-sec">
                  Conversões por URL de chegada. O total inclui outros contatos.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[rgba(255,255,255,0.08)] text-[12px] font-medium text-sec">
                      <th scope="col" className="py-2.5 pr-3">
                        URL de entrada / Título
                      </th>
                      <th scope="col" className="py-2.5 px-3 text-right">
                        WhatsApp
                      </th>
                      <th scope="col" className="py-2.5 px-3 text-right">
                        Formulário
                      </th>
                      <th scope="col" className="py-2.5 pl-3 text-right">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(255,255,255,0.06)] text-[13px] tabular-nums">
                    {data.metrics.contactsByLandingPage.map((row) => (
                      <tr
                        key={row.landingPage}
                        className="table-row-48 hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-2 pr-3">
                          <span className="font-mono-code text-[12px] text-on-surface block">
                            {row.landingPage}
                          </span>
                          {row.postTitle && (
                            <span className="text-[12px] text-sec line-clamp-1">
                              {row.postTitle}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right text-on-surface">
                          {row.cliqueWhatsapp}
                        </td>
                        <td className="py-2 px-3 text-right text-on-surface">
                          {row.formulario}
                        </td>
                        <td className="py-2 pl-3 text-right font-medium text-accent-text">
                          {row.total}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Row 5: Metric 10: Sessões vindas de IAs (GEO) */}
          <section className="solid-panel p-6 flex flex-col gap-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-[18px] leading-[26px] font-normal tracking-[-0.2px] text-on-surface">
                  10. Sessões vindas de IAs (GEO) <HelpTooltip helpKey="painel.sessoes-ia" align="left" />
                </h2>
                <p className="text-[13px] text-sec">
                  Referências por mecanismos generativos identificadas no GA4 ·{" "}
                  <Link href="/visitas-ia" className="text-accent-text hover:underline">
                    Ver páginas de entrada →
                  </Link>
                </p>
              </div>
              <div className="text-right tabular-nums shrink-0">
                <span className="text-[26px] leading-[30px] font-medium text-on-surface block">
                  {data.metrics.aiSessions.totalSessions.toLocaleString("pt-BR")}
                </span>
                <span className="text-[12px] text-accent-text">
                  {data.metrics.aiSessions.totalContacts} contatos
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7">
                <DarkAiSessionsChart data={data.metrics.aiSessions.bySource} />
              </div>

              <div className="lg:col-span-5 flex flex-col gap-3">
                <div className="p-3.5 rounded-xl glass-tile text-[13px] text-sec flex items-start gap-2.5">
                  <MessageSquare className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-medium text-on-surface">Nota de medição:</strong>{" "}
                    tráfego de apps mobile de IA chega sem referrer e cai em{" "}
                    <em className="text-on-surface">Direto</em> no GA4 — este painel mostra o piso
                    observável via web.
                  </span>
                </div>

                {data.metrics.aiSessions.searchAppearance.length > 0 && (
                  <details open className="p-3.5 rounded-xl glass-tile text-[13px]">
                    <summary className="cursor-pointer font-medium text-on-surface inline-flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-accent" />
                      <span>AI Overviews / AI Mode (GSC)</span>
                    </summary>
                    <div className="mt-3 space-y-2 tabular-nums">
                      {data.metrics.aiSessions.searchAppearance.map((sa) => (
                        <div
                          key={sa.appearanceType}
                          className="flex items-center justify-between gap-2 text-[12px] pt-1.5 border-t border-[rgba(255,255,255,0.08)]"
                        >
                          <span className="text-on-surface truncate">{sa.appearanceType}</span>
                          <span className="text-sec shrink-0">
                            <strong className="font-medium text-on-surface">{sa.clicks}</strong> cl ·{" "}
                            {sa.impressions.toLocaleString("pt-BR")} imp
                          </span>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
