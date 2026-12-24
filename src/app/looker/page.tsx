"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Layers,
  Save,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import LightBox, { PHOTO_BY_SCREEN } from "@/components/LightBox";
import type { DashboardPayload } from "@/lib/types";

function formatDateBr(iso: string): string {
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function LookerPage() {
  const { activeSiteId, role, refreshSites } = useAppContext();
  const isAdmin = role === "admin";
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [embedInput, setEmbedInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!activeSiteId) return;
    const res = await fetch(`/api/dashboard?siteId=${activeSiteId}`, { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as DashboardPayload;
    setData(json);
    setEmbedInput(json.site.looker_embed_url ?? "");
  }, [activeSiteId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSaveUrl(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/sites", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: activeSiteId,
          looker_embed_url: embedInput.trim() || null,
        }),
      });
      if (res.ok) {
        setSavedMsg("URL de incorporação salva no Supabase.");
        await refreshSites();
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  }

  const savedUrl = data?.site.looker_embed_url || "";
  const ga4Checked = data?.ga4Checklist.filter((i) => i.checked).length ?? 0;
  const ga4Total = data?.ga4Checklist.length ?? 0;

  // KPIs nativos (mesmo /api/dashboard do Painel Principal)
  const m = data?.hasMetrics ? data.metrics : null;
  const clicks = m?.totalOrganicClicks ?? null;
  const prevClicks = m?.previousOrganicClicks ?? null;
  const clicksDelta =
    clicks !== null && prevClicks !== null && prevClicks > 0
      ? Math.round(((clicks - prevClicks) / prevClicks) * 1000) / 10
      : null;
  const fmt = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString("pt-BR"));
  const smallKpis = [
    {
      label: "Sem marca",
      value: m ? `${m.brandSplit.nonBrandPct.toLocaleString("pt-BR")}%` : "—",
      hint: m ? `${m.brandSplit.brandPct.toLocaleString("pt-BR")}% com marca · consultas identificadas` : "Search Console",
    },
    {
      label: "Sessões de IAs",
      value: fmt(m?.aiSessions.totalSessions),
      hint: m ? `${m.aiSessions.bySource.length} fontes · ${fmt(m.aiSessions.totalContacts)} contatos` : "GA4 · GEO",
    },
    {
      label: "Contatos GA4",
      value: fmt(m?.contactEvents.total),
      hint: m ? `${m.contactEvents.byEvent.length} eventos-chave` : "GA4",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Cabeçalho rf-label + rf-display */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="rf-label text-sec">
            Relatório executivo{data?.site.slug ? ` · ${data.site.slug}` : ""}
          </p>
          <h1 className="rf-display text-on-surface mt-2"><em className="accent-word">Painéis</em> BI</h1>
          <p className="text-[14px] text-sec mt-2 max-w-2xl">
            Looker Studio incorporado, com os marcos do site e os alertas de coleta ao lado.
          </p>
        </div>
        {savedUrl && (
          <a
            href={savedUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center justify-center gap-2 shrink-0"
          >
            <span>Abrir em nova aba</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </section>

      {/* FAIXA 1 — 5 (Box de Luz) + 7 (3 KPIs sólidos) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <LightBox
          photo={PHOTO_BY_SCREEN.bi}
          alt="Notebook com gráfico de desempenho orgânico"
          priority
          className="lg:col-span-5 min-h-[220px]"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="rf-label text-on-surface/80">Cliques orgânicos</p>
              <div className="h-px w-12 bg-accent mt-2" aria-hidden="true" />
            </div>
            <div className="flex items-center gap-2">
              {data?.isDemoData && (
                <span className="rounded-full bg-accent text-on-accent px-2.5 py-0.5 text-[11px] font-medium">DEMO</span>
              )}
              {clicksDelta !== null && (
                <span className="inline-flex items-center rounded-full bg-surface-deep/80 border border-accent-text/30 px-2.5 py-0.5 text-[12px] text-accent-text tabular-nums whitespace-nowrap">
                  {clicksDelta >= 0 ? "↑ +" : "↓ "}
                  {clicksDelta.toLocaleString("pt-BR")}%
                </span>
              )}
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="rf-kpi text-on-surface">{fmt(clicks)}</span>
            <span className="text-[13px] text-on-surface/75">
              {clicks === null ? "sem dados do Search Console ainda" : "cliques · últimos 30 dias"}
            </span>
          </div>
        </LightBox>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-6">
          {smallKpis.map((k) => (
            <article key={k.label} className="solid-panel p-5 flex flex-col justify-between gap-4">
              <span className="rf-label text-sec">{k.label}</span>
              <div>
                <div className="text-[28px] font-light leading-none tracking-[-0.02em] text-on-surface tabular-nums">
                  {k.value}
                </div>
                <div className="text-[12px] text-sec mt-2">{k.hint}</div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Configuração (somente admin) */}
      {isAdmin && (
        <section aria-label="Configuração Looker" className="flex flex-col gap-2">
          <form
            onSubmit={handleSaveUrl}
            className="solid-panel p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <label htmlFor="looker-url" className="flex items-center gap-2 rf-label text-sec shrink-0">
              <BarChart3 className="h-4 w-4 text-accent-text" />
              <span>URL embed</span>
            </label>
            <input
              id="looker-url"
              type="url"
              value={embedInput}
              onChange={(e) => setEmbedInput(e.target.value)}
              placeholder="https://lookerstudio.google.com/embed/reporting/..."
              className="input-dark flex-1 font-mono-code text-[12px] px-3.5 py-2.5"
            />
            <button
              type="submit"
              disabled={saving}
              className="btn-amber h-[40px] px-5 text-[13px] inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? "Salvando..." : "Salvar URL"}</span>
            </button>
          </form>
          {savedMsg && (
            <div className="text-[12px] text-accent-text flex items-center gap-1.5 px-1">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{savedMsg}</span>
            </div>
          )}
        </section>
      )}

      {/* Guia de conectores (somente admin) */}
      {isAdmin && (
        <section className="solid-panel overflow-hidden">
          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            aria-expanded={guideOpen}
            className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors duration-150 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Layers className="h-4 w-4 text-accent-text shrink-0" />
              <div className="min-w-0">
                <span className="text-[14px] font-medium text-on-surface block">
                  Guia de configuração: 3 conectores nativos + blend &ldquo;SEO + Conversão (Páginas)&rdquo;
                </span>
                <span className="block text-[12px] text-sec mt-0.5">
                  Arquitetura recomendada para conectar GA4 + Search Console com Left Outer Join sem ETL pago.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[12px] text-sec shrink-0">
              <span>{guideOpen ? "Recolher" : "Expandir"}</span>
              {guideOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </div>
          </button>

          {guideOpen && (
            <div className="px-5 pb-5 pt-4 border-t border-[rgba(255,255,255,0.08)] flex flex-col gap-4 text-[13px]">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="solid-deep p-4 flex flex-col gap-1.5">
                  <div className="font-medium text-on-surface">1. Google Analytics 4 (GA4)</div>
                  <p className="text-[12px] text-sec leading-relaxed">
                    Eventos-chave confirmados (
                    <code className="font-mono-code text-accent-text">clique_whatsapp</code>,{" "}
                    <code className="font-mono-code text-accent-text">generate_lead</code>,{" "}
                    <code className="font-mono-code text-accent-text">lead_contato_site</code> e opcionais{" "}
                    <code className="font-mono-code text-accent-text">analisador_start</code>/
                    <code className="font-mono-code text-accent-text">analisador_complete</code>),{" "}
                    <strong className="font-medium text-on-surface">Página de destino</strong> e{" "}
                    <strong className="font-medium text-on-surface">Origem da sessão</strong> (IAs).
                  </p>
                </div>
                <div className="solid-deep p-4 flex flex-col gap-1.5">
                  <div className="font-medium text-on-surface">2. GSC — Site Impression (Impressão do site)</div>
                  <p className="text-[12px] text-sec leading-relaxed">
                    Série diária de <strong className="font-medium text-on-surface">Cliques orgânicos</strong> e tabela de{" "}
                    <strong className="font-medium text-on-surface">Consultas</strong> (sem marca vs. com marca via regex, oportunidades pos. 8–20 e consultas-alvo).
                  </p>
                </div>
                <div className="solid-deep p-4 flex flex-col gap-1.5">
                  <div className="font-medium text-on-surface">3. GSC — URL Impression (Impressão de URL)</div>
                  <p className="text-[12px] text-sec leading-relaxed">
                    Granularidade por URL para{" "}
                    <strong className="font-medium text-on-surface">CTR em alta impressão</strong>,{" "}
                    <strong className="font-medium text-on-surface">Maiores altas/quedas por página</strong> e{" "}
                    <strong className="font-medium text-on-surface">Páginas com primeira impressão</strong>.
                  </p>
                </div>
              </div>

              <div className="rounded-[14px] bg-surface/80 border border-accent/45 p-4 flex flex-col gap-1.5">
                <div className="font-medium text-on-surface">
                  Blend recomendado: <span className="text-accent-text">SEO + Conversão (Páginas)</span> — Left Outer Join
                </div>
                <p className="text-[12px] text-sec leading-relaxed">
                  <strong className="font-medium text-on-surface">Tabela esquerda:</strong>{" "}
                  <code className="font-mono-code text-accent-text">GSC URL Impression</code> (chave: caminho da URL normalizado com{" "}
                  <code className="font-mono-code text-accent-text">REGEXP_REPLACE</code> removendo domínio e query string) ·{" "}
                  <strong className="font-medium text-on-surface">Tabela direita:</strong>{" "}
                  <code className="font-mono-code text-accent-text">GA4</code> (chave:{" "}
                  <code className="font-mono-code text-accent-text">Página de destino</code> normalizada).
                </p>
                <p className="text-[12px] text-on-surface-variant leading-relaxed">
                  O <strong className="font-medium text-on-surface">Left Outer Join</strong> mantém todas as páginas orgânicas visíveis mesmo quando ainda possuem 0 eventos de contato, revelando artigos com tráfego mas sem conversão.
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* FAIXA 2 — 8 (relatório) + 4 (contexto) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section aria-label="Área do relatório" className="lg:col-span-8 solid-deep overflow-hidden">
          {savedUrl ? (
            <div className="w-full h-[680px] bg-surface">
              <iframe
                src={savedUrl}
                title={`Looker Studio — ${data?.site.slug}`}
                className="w-full h-full border-0"
                allowFullScreen
                sandbox="allow-storage-access-by-user-activation allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
              />
            </div>
          ) : (
            <div className="p-8 sm:p-12 min-h-[520px] flex flex-col items-center justify-center text-center gap-3.5">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[.04] border border-white/10 text-on-surface">
                <BarChart3 className="h-6 w-6" />
              </div>
              <p className="rf-label text-sec">Looker Studio</p>
              <h2 className="text-[20px] heading-tight text-on-surface">Nenhum relatório incorporado</h2>
              <p className="text-[13px] text-sec max-w-lg leading-relaxed">
                No Looker Studio, abra seu relatório da Ficha SITE, acesse{" "}
                <strong className="font-medium text-on-surface">Arquivo → Incorporar relatório → Ativar incorporação</strong>
                , copie a URL do tipo{" "}
                <code className="font-mono-code text-[12px] bg-white/[.04] border border-white/10 text-accent-text px-2 py-0.5 rounded-md">
                  https://lookerstudio.google.com/embed/reporting/...
                </code>{" "}
                e cole na barra acima.
              </p>
              <p className="text-[12px] text-on-surface-variant pt-1 max-w-md">
                A URL é salva por site no Supabase — cada projeto mantém seu próprio painel executivo do Looker Studio.
              </p>
            </div>
          )}
        </section>

        <aside aria-label="Contexto" className="lg:col-span-4 flex flex-col gap-6">
          {/* Alertas de qualidade de dados (Vidro 2.0) */}
          <div className="glass-2 p-6 flex flex-col gap-4">
            <div>
              <h2 className="text-[20px] heading-tight text-on-surface">Alertas de qualidade de dados</h2>
              <div className="h-px w-12 bg-accent mt-2" aria-hidden="true" />
            </div>
            <div className="flex flex-col gap-1.5">
              <span
                className={`self-start inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  ga4Total > 0 && ga4Checked === ga4Total
                    ? "bg-positive/15 border border-positive/30 text-positive"
                    : "bg-accent/15 border border-accent-text/30 text-accent-text"
                }`}
              >
                <AlertTriangle className="h-3 w-3" />
                <span className="tabular-nums">Checklist GA4: {ga4Checked}/{ga4Total} confirmados</span>
              </span>
              <p className="text-[13px] text-on-surface/85 leading-relaxed">
                Antes de tirar conclusões sobre eventos de contato no Looker Studio, confirme se GA4/GTM está disparando para visitantes não logados.
              </p>
              {isAdmin && (
                <Link href="/dados#checklist-ga4" className="rf-lnk self-start text-[13px] font-medium text-accent-text">
                  Abrir checklist GA4 →
                </Link>
              )}
            </div>
            {data?.site.commercial_alarm_text && (
              <p className="pt-4 border-t border-white/10 text-[13px] text-on-surface/80 leading-relaxed">
                {data.site.commercial_alarm_text}
              </p>
            )}
          </div>

          {/* Marcos (site_annotations) */}
          <div className="solid-panel p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[20px] heading-tight text-on-surface tabular-nums">
                  Marcos · {data?.annotations.length ?? 0}
                </h2>
                <div className="h-px w-12 bg-accent mt-2" aria-hidden="true" />
              </div>
              {isAdmin && (
                <Link href="/dados" className="rf-lnk text-[13px] font-medium text-accent-text shrink-0">
                  Editar →
                </Link>
              )}
            </div>

            {(data?.annotations.length ?? 0) === 0 ? (
              <p className="text-[13px] text-sec">Nenhum marco registrado para este site.</p>
            ) : (
              <ol className="flex flex-col gap-4 border-l border-[rgba(255,255,255,0.14)] pl-4 tabular-nums">
                {(data?.annotations ?? []).map((ann) => (
                  <li key={ann.id} className="relative flex flex-col gap-1">
                    <span
                      className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface ${
                        ann.category === "coleta" ? "bg-accent" : "bg-outline"
                      }`}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code text-[12px] text-accent-text-hover">{formatDateBr(ann.event_date)}</span>
                      <span className="uppercase text-[10px] font-medium px-2 py-0.5 rounded-full bg-surface-deep border border-white/10 text-sec">
                        {ann.category}
                      </span>
                    </div>
                    <div className="text-[13px] font-medium text-on-surface">{ann.title}</div>
                    <p className="text-[12px] text-sec leading-relaxed">{ann.description}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
