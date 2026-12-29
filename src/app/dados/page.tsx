"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import LightBox, { PHOTO_BY_SCREEN } from "@/components/LightBox";
import { ClaudeBridgePanel } from "@/components/ClaudeBridgePanel";
import { SiteMembersPanel } from "@/components/SiteMembersPanel";
import { HelpTooltip } from "@/components/HelpTooltip";
import { MarcoAntesDepois } from "@/components/MarcoAntesDepois";
import { LISTA_PAGINAS_ID, MarcoPagina } from "@/components/MarcoPagina";
import { RetencaoPanel } from "@/components/RetencaoGoogle";
import type { HelpKey } from "@/lib/help-content";
import type { MarcoImpacto } from "@/lib/marco-impact";
import type {
  AnnotationCategory,
  ControlledTaxonomyRecord,
  Ga4ChecklistItem,
  SiloRecord,
  SiteAnnotationRecord,
  SiteRecord,
  TargetQueryRecord,
  UrlAliasRecord,
  WhatsappObjectionRecord,
} from "@/lib/types";

interface ImportLogRecord {
  id: string;
  source_type: string;
  filename: string;
  rows_imported: number;
  period_label: string;
  is_demo: boolean;
  imported_at: string;
}

interface SettingsPayload {
  site: SiteRecord;
  silos: SiloRecord[];
  annotations: SiteAnnotationRecord[];
  aliases: UrlAliasRecord[];
  targetQueries: TargetQueryRecord[];
  objections: WhatsappObjectionRecord[];
  taxonomy: ControlledTaxonomyRecord[];
  importLogs: ImportLogRecord[];
}

const SOURCE_OPTIONS = [
  { value: "gsc_dates", label: "GSC — Datas (Cliques orgânicos diários)", hasPeriod: false, group: "gsc" },
  { value: "gsc_pages", label: "GSC — Páginas (CTR, altas/quedas, 1ª impressão)", hasPeriod: true, group: "gsc" },
  { value: "gsc_queries", label: "GSC — Consultas (Sem marca vs marca, pos 8–20, alvo)", hasPeriod: true, group: "gsc" },
  { value: "gsc_search_appearance", label: "GSC — Aspecto da Pesquisa (AI Overviews / AI Mode)", hasPeriod: true, group: "gsc" },
  { value: "ga4_contacts", label: "GA4 — Eventos de Contato (por página de entrada)", hasPeriod: false, group: "ga4" },
  { value: "ga4_ai_sessions", label: "GA4 — Sessões vindas de IAs (GEO)", hasPeriod: false, group: "ga4" },
] as const;

/** Cartões do Stitch: 2 maiores (GSC Páginas e Consultas) + 4 menores. Valores = SOURCE_OPTIONS. */
const SOURCE_CARDS = [
  { value: "gsc_pages", group: "Search Console", name: "Páginas", desc: "CTR, altas e quedas, primeira impressão por URL." },
  { value: "gsc_queries", group: "Search Console", name: "Consultas", desc: "Marca vs. sem marca, posições 8–20 e consultas-alvo." },
  { value: "gsc_dates", group: "Search Console", name: "Datas", desc: "Cliques orgânicos diários para a linha do tempo." },
  { value: "gsc_search_appearance", group: "Search Console", name: "Aspecto da pesquisa", desc: "AI Overviews e AI Mode." },
  { value: "ga4_contacts", group: "GA4", name: "Eventos de contato", desc: "Conversões por página de entrada." },
  { value: "ga4_ai_sessions", group: "GA4", name: "Sessões de IAs", desc: "Tráfego vindo de assistentes (GEO)." },
] as const;

/** Resposta de /api/marcos: páginas para sugerir e o "antes e depois" dos marcos de página. */
interface MarcosDePagina {
  siteId: string;
  paginas: string[];
  impactos: Record<string, MarcoImpacto>;
  erro: string | null;
}

type HeaderTab = "importacoes" | "marcos" | "configuracoes" | "retencao";

function formatDateBr(iso: string): string {
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function DadosPage() {
  const { activeSiteId, activeSite, role, authLoading, refreshSites } = useAppContext();
  const isAdmin = role === "admin";
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [headerTab, setHeaderTab] = useState<HeaderTab>("importacoes");

  // Links com âncora (#ponte-claude, #checklist-ga4) abrem a aba certa e rolam até a seção,
  // tanto ao carregar a página quanto ao clicar num link para outra âncora desta mesma tela.
  const [hashTarget, setHashTarget] = useState<string | null>(null);
  useEffect(() => {
    const applyHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (!hash) return;
      if (hash === "checklist-ga4") setHeaderTab("configuracoes");
      else if (hash === "ponte-claude" || hash === "enviar-csv") setHeaderTab("importacoes");
      else if (hash === "marcos") setHeaderTab("marcos");
      else if (hash === "retencao") setHeaderTab("retencao");
      setHashTarget(hash);
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);
  useEffect(() => {
    if (!data || !hashTarget) return;
    const t = setTimeout(() => {
      document.getElementById(hashTarget)?.scrollIntoView({ behavior: "smooth", block: "start" });
      setHashTarget(null);
    }, 150);
    return () => clearTimeout(t);
  }, [data, hashTarget, headerTab]);

  // CSV Import state
  const [sourceType, setSourceType] = useState<string>("gsc_pages");
  const [periodLabel, setPeriodLabel] = useState<"current" | "previous">("current");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [csvPaste, setCsvPaste] = useState("");
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Site config state
  const [brandRegex, setBrandRegex] = useState("");
  const [wpRestUrl, setWpRestUrl] = useState("");
  const [checklist, setChecklist] = useState<Ga4ChecklistItem[]>([]);
  const [savingSiteCfg, setSavingSiteCfg] = useState(false);

  // Annotation form
  const [annDate, setAnnDate] = useState("");
  const [annCat, setAnnCat] = useState<AnnotationCategory>("seo");
  const [annTitle, setAnnTitle] = useState("");
  const [annDesc, setAnnDesc] = useState("");
  const [annPagina, setAnnPagina] = useState("");
  const [annErro, setAnnErro] = useState<string | null>(null);
  const [marcosDePagina, setMarcosDePagina] = useState<MarcosDePagina | null>(null);

  // Alias form
  const [aliasOld, setAliasOld] = useState("");
  const [aliasNew, setAliasNew] = useState("");
  const [aliasMerge, setAliasMerge] = useState(true);
  const [aliasNote, setAliasNote] = useState("");

  // Target query form
  const [tqQuery, setTqQuery] = useState("");
  const [tqSiloId, setTqSiloId] = useState("");
  const [tqUrl, setTqUrl] = useState("");

  // Objection form
  const [objText, setObjText] = useState("");
  const [objSiloId, setObjSiloId] = useState("");
  const [objFreq, setObjFreq] = useState("1");
  const [objPauta, setObjPauta] = useState("");

  // Controlled taxonomy form
  const [taxType, setTaxType] = useState<"category" | "tag">("category");
  const [taxName, setTaxName] = useState("");

  const loadSettings = useCallback(async () => {
    if (!activeSiteId || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/settings?siteId=${activeSiteId}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as SettingsPayload;
      setData(json);
      setBrandRegex(json.site.brand_regex || "");
      setWpRestUrl(json.site.wp_rest_url || "");
      // Itens antigos no banco usam "key" em vez de "id": sem id único, o React reclama da key
      // e marcar um checkbox marcava os 4 (undefined === undefined).
      const rawChecklist = Array.isArray(json.site.ga4_checklist) ? json.site.ga4_checklist : [];
      setChecklist(
        rawChecklist.map((item, index) => {
          const legacy = item as Ga4ChecklistItem & { key?: string };
          return { ...item, id: legacy.id || legacy.key || `item-${index}` };
        })
      );
    } finally {
      setLoading(false);
    }
  }, [activeSiteId, isAdmin]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  // Marcos de página: lidos no Google só com a aba aberta, e de novo quando os marcos mudam.
  const annotations = data?.annotations;
  useEffect(() => {
    if (headerTab !== "marcos" || !annotations || !activeSiteId) return;
    const abort = new AbortController();
    const siteId = String(activeSiteId);
    const falhou = (erro: string) => setMarcosDePagina({ siteId, paginas: [], impactos: {}, erro });
    fetch(`/api/marcos?siteId=${siteId}`, { cache: "no-store", signal: abort.signal })
      .then(async (res) => {
        const json = await res.json();
        if (res.ok) setMarcosDePagina({ siteId, ...json });
        else falhou(json.error || "Não foi possível ler o Google agora.");
      })
      .catch(() => {
        if (!abort.signal.aborted) falhou("Não foi possível ler o Google agora.");
      });
    return () => abort.abort();
  }, [headerTab, annotations, activeSiteId]);
  const doSite = marcosDePagina?.siteId === String(activeSiteId) ? marcosDePagina : null;

  async function ligarMarco(id: string, pagina: string): Promise<string | null> {
    const res = await fetch("/api/marcos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ siteId: activeSiteId, id, page_path: pagina }),
    }).catch(() => null);
    if (!res?.ok) {
      const json = await res?.json().catch(() => null);
      return json?.error || "Não foi possível salvar.";
    }
    setMarcosDePagina((m) => m && { ...m, impactos: {}, erro: null });
    await loadSettings();
    return null;
  }

  async function handleImportCsv(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile && !csvPaste.trim()) return;
    setImporting(true);
    setImportFeedback(null);
    try {
      const form = new FormData();
      form.append("siteId", String(activeSiteId));
      form.append("sourceType", sourceType);
      form.append("periodLabel", periodLabel);
      if (selectedFile) {
        form.append("file", selectedFile);
      } else {
        form.append("csvText", csvPaste);
      }

      const res = await fetch("/api/imports", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao importar CSV.");
      const extraParts: string[] = [];
      if (json.normalizedUrls > 0) extraParts.push(`${json.normalizedUrls} URLs normalizadas (/blog/)`);
      if (json.keptSeparateByAlias > 0)
        extraParts.push(`${json.keptSeparateByAlias} mantidas separadas por alias (merge=0)`);
      setImportFeedback({
        ok: json.rowsImported > 0,
        message:
          json.rowsImported > 0
            ? `${json.rowsImported} linhas importadas com sucesso${extraParts.length ? ` · ${extraParts.join(" · ")}` : ""}.`
            : json.warnings?.[0] || "Nenhuma linha compatível encontrada.",
      });
      setSelectedFile(null);
      setCsvPaste("");
      await loadSettings();
    } catch (err) {
      setImportFeedback({
        ok: false,
        message: err instanceof Error ? err.message : "Falha ao importar arquivo.",
      });
    } finally {
      setImporting(false);
    }
  }

  async function saveSiteConfig(nextChecklist?: Ga4ChecklistItem[]) {
    setSavingSiteCfg(true);
    try {
      await fetch("/api/sites", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: activeSiteId,
          brand_regex: brandRegex,
          wp_rest_url: wpRestUrl,
          ga4_checklist: nextChecklist ?? checklist,
        }),
      });
      await refreshSites();
      await loadSettings();
    } finally {
      setSavingSiteCfg(false);
    }
  }

  /** Devolve a mensagem de erro, ou null quando deu certo. */
  async function postEntity(payload: Record<string, unknown>): Promise<string | null> {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ siteId: activeSiteId, ...payload }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      return json?.error || "Não foi possível salvar.";
    }
    await loadSettings();
    return null;
  }

  async function deleteEntity(entity: string, id: string) {
    await fetch(`/api/settings?entity=${entity}&id=${id}`, { method: "DELETE" });
    await loadSettings();
  }

  // Enquanto o perfil carrega, o papel ainda é "client" por padrão: não mostrar "Acesso restrito".
  if (authLoading) {
    return <div className="p-8 text-[14px] text-sec">Carregando...</div>;
  }
  if (!isAdmin) {
    return (
      <div className="solid-panel p-8 text-center text-[14px] text-sec">
        Acesso restrito ao administrador da agência.
      </div>
    );
  }
  if (loading && !data) {
    return <div className="p-8 text-[14px] text-sec">Carregando importadores e configurações...</div>;
  }
  if (!data) return null;

  const selectedSourceMeta = SOURCE_OPTIONS.find((s) => s.value === sourceType);
  const lastLoadBySource = (src: string) => data.importLogs.find((l) => l.source_type === src) ?? null;
  const lastLoadText = (src: string) => {
    const log = lastLoadBySource(src);
    if (!log) return "Nenhuma carga ainda";
    return `Última carga: ${formatDateBr(log.imported_at)} · ${log.rows_imported} linhas${log.is_demo ? " · demo" : ""}`;
  };
  const API_SYNC_LABEL: Record<string, string> = { gsc_api_sync: "GSC · API", ga4_api_sync: "GA4 · API" };
  const sourceLabel = (src: string) => {
    const card = SOURCE_CARDS.find((c) => c.value === src);
    return card ? `${card.group === "GA4" ? "GA4" : "GSC"} · ${card.name}` : API_SYNC_LABEL[src] ?? src;
  };
  const [bigA, bigB, ...smallCards] = SOURCE_CARDS;
  const checkedCount = checklist.filter((c) => c.checked).length;

  function pickSource(src: string) {
    setSourceType(src);
    requestAnimationFrame(() =>
      document.getElementById("enviar-csv")?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  }

  const tabClass = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 ${
      active ? "bg-primary text-on-surface" : "text-sec hover:text-on-surface"
    }`;
  const thClass = "pb-3 pr-4 rf-label text-on-surface-variant whitespace-nowrap font-normal";
  const h2 = (text: string, extra?: React.ReactNode, helpKey?: HelpKey) => (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="text-[22px] font-normal text-on-surface flex items-center gap-2">
          {text}
          {helpKey && <HelpTooltip helpKey={helpKey} align="left" />}
        </h2>
        <div className="h-px w-12 bg-accent mt-2" />
      </div>
      {extra}
    </div>
  );
  const countChip = (n: number) => (
    <span className="text-[12px] text-sec tabular-nums whitespace-nowrap mt-1.5">{n} item(ns)</span>
  );

  return (
    <div className="flex flex-col gap-8">
      {/* CABEÇALHO — rótulo + display + abas (Stitch) */}
      <section className="flex flex-col gap-4">
        <div>
          <p className="rf-label text-on-surface-variant mb-2">Dados · {data.site.slug}</p>
          <h1 className="rf-display text-on-surface mb-2">Dados, Marcos &amp; <em className="accent-word">Configurações</em></h1>
          <p className="text-[14px] text-sec max-w-[720px]">
            CSVs do GSC/GA4 com cabeçalhos em português e inglês, normalização de URLs (
            <code className="font-mono-code text-[12px] text-accent-text">/slug/ → /blog/slug/</code>), aliases com{" "}
            <code className="font-mono-code text-[12px] text-accent-text">merge_metrics</code> e a Ponte com o Claude.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Seções de dados"
          className="inline-flex flex-wrap items-center gap-1 rounded-full bg-surface-deep border border-white/[.08] p-1 self-start"
        >
          <button type="button" role="tab" aria-selected={headerTab === "importacoes"} onClick={() => setHeaderTab("importacoes")} className={tabClass(headerTab === "importacoes")}>
            Importações
          </button>
          <button type="button" role="tab" aria-selected={headerTab === "marcos"} onClick={() => setHeaderTab("marcos")} className={tabClass(headerTab === "marcos")}>
            Marcos <span className="text-[11px] text-on-surface-variant tabular-nums">{data.annotations.length + data.aliases.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={headerTab === "configuracoes"} onClick={() => setHeaderTab("configuracoes")} className={tabClass(headerTab === "configuracoes")}>
            Configurações{" "}
            <span className={`text-[11px] tabular-nums ${checkedCount < checklist.length ? "text-accent-text" : "text-on-surface-variant"}`}>
              {checkedCount}/{checklist.length}
            </span>
          </button>
          <button type="button" role="tab" aria-selected={headerTab === "retencao"} onClick={() => setHeaderTab("retencao")} className={tabClass(headerTab === "retencao")}>
            Exclusão de dados
          </button>
        </div>
      </section>

      {headerTab === "importacoes" && (
        <>
          {/* FAIXA 1 — Importar CSV: 2 cartões maiores (6 + 6) e 4 menores (3 + 3 + 3 + 3) */}
          <section aria-label="Importar CSV" className="flex flex-col gap-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-[22px] font-normal text-on-surface flex items-center gap-2">
                  Importar CSV <HelpTooltip helpKey="dados.importar-csv" align="left" />
                </h2>
                <div className="h-px w-12 bg-accent mt-2" />
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-sec">
                <span>{SOURCE_CARDS.length} fontes suportadas · clique para escolher</span>
                <span className="inline-flex items-center gap-1">
                  Search Console <HelpTooltip helpKey="dados.fonte-gsc" align="right" />
                </span>
                <span className="inline-flex items-center gap-1">
                  GA4 <HelpTooltip helpKey="dados.fonte-ga4" align="right" />
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <LightBox
                photo={PHOTO_BY_SCREEN.dados}
                alt="Notebook conectado a fontes de dados do Search Console"
                priority
                className={`lg:col-span-6 min-h-[200px] ${sourceType === bigA.value ? "ring-2 ring-accent" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="rf-label text-on-surface/85 flex items-center gap-1.5">
                      {bigA.group}
                      <HelpTooltip helpKey="dados.fonte-gsc" align="left" />
                    </p>
                    <h3 className="text-[22px] font-normal text-on-surface mt-1.5">{bigA.name}</h3>
                    <p className="text-[14px] text-on-surface/85 mt-1">{bigA.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => pickSource(bigA.value)}
                    aria-label={`Enviar CSV para ${bigA.name}`}
                    className="btn-amber h-10 w-10 shrink-0 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Upload className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-[12px] text-on-surface/80 tabular-nums">{lastLoadText(bigA.value)}</p>
              </LightBox>

              <article
                className={`glass-2 rf-card lg:col-span-6 p-6 flex flex-col justify-between gap-6 ${
                  sourceType === bigB.value ? "ring-2 ring-accent" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="rf-label text-on-surface-variant flex items-center gap-1.5">
                      {bigB.group}
                      <HelpTooltip helpKey="dados.fonte-gsc" align="left" />
                    </p>
                    <h3 className="text-[22px] font-normal text-on-surface mt-1.5">{bigB.name}</h3>
                    <p className="text-[14px] text-sec mt-1">{bigB.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => pickSource(bigB.value)}
                    aria-label={`Enviar CSV para ${bigB.name}`}
                    className="btn-secondary h-10 w-10 shrink-0 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Upload className="h-4 w-4 text-accent-text" />
                  </button>
                </div>
                <p className="text-[12px] text-sec tabular-nums">{lastLoadText(bigB.value)}</p>
              </article>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-6">
              {smallCards.map((src) => (
                <button
                  key={src.value}
                  type="button"
                  onClick={() => pickSource(src.value)}
                  aria-label={`Enviar CSV para ${src.name}`}
                  className={`solid-panel rf-card lg:col-span-3 p-5 flex flex-col justify-between gap-4 text-left cursor-pointer ${
                    sourceType === src.value ? "ring-2 ring-accent" : ""
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[16px] font-medium text-on-surface">{src.name}</h3>
                      <Upload className="h-4 w-4 text-accent-text shrink-0 mt-0.5" />
                    </div>
                    <p className="text-[12px] text-on-surface-variant mt-0.5">{src.group}</p>
                    <p className="mt-2 text-[13px] text-sec leading-snug">{src.desc}</p>
                  </div>
                  <p className="text-[12px] text-sec/80 tabular-nums">{lastLoadText(src.value)}</p>
                </button>
              ))}
            </div>
          </section>

          {/* FAIXA 2 — Enviar CSV (Painel Sólido, 7) + Histórico de cargas (Sólido Escuro, 5) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <article id="enviar-csv" className="solid-panel lg:col-span-7 p-6 flex flex-col gap-5 scroll-mt-24">
              {h2(
                "Enviar CSV",
                <select
                  aria-label="Período"
                  disabled={!selectedSourceMeta?.hasPeriod}
                  value={periodLabel}
                  onChange={(e) => setPeriodLabel(e.target.value as "current" | "previous")}
                  className="input-dark rounded-lg text-[13px] px-3 py-1.5 disabled:opacity-45"
                >
                  <option value="current" className="bg-surface text-on-surface">Período atual</option>
                  <option value="previous" className="bg-surface text-on-surface">Período anterior (comparação)</option>
                </select>
              )}
              <div>
                <label htmlFor="csv-source" className="block text-[12px] font-medium text-sec mb-1.5">Fonte</label>
                <select
                  id="csv-source"
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value)}
                  className="input-dark w-full rounded-lg text-[13px] px-3 py-2"
                >
                  {SOURCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-surface text-on-surface">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            <form onSubmit={handleImportCsv} className="flex flex-col gap-4">
              {/* File Upload Dropzone */}
              <div className="rounded-xl border border-dashed border-[rgba(255,255,255,0.22)] bg-surface/40 p-6 flex flex-col items-center justify-center text-center gap-3">
                <Upload className="h-7 w-7 text-on-surface" />
                <p className="text-[13px] text-sec">
                  Selecionar arquivo <span className="font-mono-code text-[12px] text-on-surface">.csv</span> do Search Console ou GA4
                </p>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  className="w-full text-[12px] text-sec file:mr-3 file:py-1.5 file:px-3.5 file:rounded-full file:border file:border-[rgba(255,255,255,0.22)] file:bg-primary file:text-on-surface file:text-[12px] file:font-medium hover:file:bg-outline file:cursor-pointer"
                />
                {selectedFile && (
                  <span className="px-3 py-1 rounded-full bg-surface-deep/60 border border-white/[.08] font-mono-code text-[11px] text-accent-text truncate max-w-full">
                    {selectedFile.name}
                  </span>
                )}
              </div>

              {/* Paste Textarea + Action */}
              <div className="flex flex-col gap-3">
                <textarea
                  rows={4}
                  aria-label="Colar CSV"
                  value={csvPaste}
                  onChange={(e) => setCsvPaste(e.target.value)}
                  placeholder={"Cole as linhas do CSV aqui (opcional se anexou arquivo)...\nPrincipais páginas,Cliques,Impressões,CTR,Posição\nhttps://rafaelmoura.net/blog/quanto-custa-criar-site/,120,4500,2.67%,5.4"}
                  className="input-dark w-full rounded-xl font-mono-code text-[12px] p-3.5"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[12px] text-sec">
                    Normalização: trailing slash unificado, <code className="font-mono-code text-accent-text">/blog/</code> padronizado e remoção de UTMs.
                  </span>
                  <button
                    type="submit"
                    disabled={importing || (!selectedFile && !csvPaste.trim())}
                    className="btn-amber h-10 px-5 text-[13px] inline-flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="h-4 w-4" />
                    <span>{importing ? "Processando CSV..." : "Processar CSV"}</span>
                  </button>
                </div>

                {importFeedback && (
                  <div
                    className={`text-[12px] flex items-center gap-2 px-3.5 py-2.5 rounded-xl ${
                      importFeedback.ok
                        ? "bg-surface-deep/60 border border-white/[.08] border-outline text-on-surface"
                        : "border border-accent/60 bg-accent/15 text-accent-text-hover"
                    }`}
                  >
                    {importFeedback.ok ? (
                      <CheckCircle2 className="h-4 w-4 text-outline shrink-0" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-accent shrink-0" />
                    )}
                    <span>{importFeedback.message}</span>
                  </div>
                )}
              </div>
            </form>

            </article>

            <aside className="solid-deep lg:col-span-5 p-6 flex flex-col gap-5">
              {h2("Histórico recente de cargas", undefined, "dados.historico-cargas")}
              {data.importLogs.length === 0 ? (
                <p className="text-[13px] text-sec">Nenhuma carga registrada para este site ainda.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/[.08]">
                        <th scope="col" className={thClass}>Fonte</th>
                        <th scope="col" className={thClass}>Linhas</th>
                        <th scope="col" className={thClass}>Data</th>
                        <th scope="col" className={`${thClass} text-right pr-0`}>Tipo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[.06]">
                      {data.importLogs.slice(0, 8).map((log) => (
                        <tr key={log.id}>
                          <td className="py-2.5 pr-4">
                            <div className="text-[13px] text-on-surface whitespace-nowrap">{sourceLabel(log.source_type)}</div>
                            <div className="font-mono-code text-[11px] text-sec truncate max-w-[180px]" title={log.filename}>
                              {log.filename}
                            </div>
                          </td>
                          <td className="py-2.5 pr-4 text-[13px] text-on-surface tabular-nums">{log.rows_imported}</td>
                          <td className="py-2.5 pr-4 font-mono-code text-[12px] text-sec tabular-nums whitespace-nowrap">
                            {formatDateBr(log.imported_at)}
                          </td>
                          <td className="py-2.5 text-right">
                            {log.is_demo ? (
                              <span className="px-2.5 py-0.5 rounded-full border border-accent/60 text-[11px] font-medium text-accent-text-hover">Demo</span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full bg-outline text-[11px] font-medium text-on-surface">Real</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </aside>
          </section>

          {/* FAIXA 3 — Ponte JSON ↔ Claude (moura-ponte v1) */}
          <ClaudeBridgePanel activeSiteId={activeSiteId} activeSite={activeSite ?? data.site} />
        </>
      )}

      {headerTab === "retencao" && <RetencaoPanel />}

      {headerTab === "marcos" && (
        /* Marcos históricos (Painel Sólido, 7) + Aliases de URL (Sólido Escuro, 5) */
        <section aria-label="Marcos e aliases" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <article className="solid-panel lg:col-span-7 p-6 flex flex-col gap-5">
            {h2("Marcos históricos", countChip(data.annotations.length), "dados.marcos")}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!annDate || !annTitle.trim()) return;
                const erro = await postEntity({
                  entity: "annotation",
                  event_date: annDate,
                  category: annCat,
                  title: annTitle,
                  description: annDesc || annTitle,
                  page_path: annPagina,
                });
                setAnnErro(erro);
                if (erro) return;
                setAnnPagina("");
                setAnnDate("");
                setAnnTitle("");
                setAnnDesc("");
              }}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
            >
              <input
                type="date"
                required
                value={annDate}
                onChange={(e) => setAnnDate(e.target.value)}
                className="sm:col-span-4 input-dark rounded-lg px-3 py-2 text-[12px] font-mono-code"
              />
              <select
                value={annCat}
                onChange={(e) => setAnnCat(e.target.value as AnnotationCategory)}
                className="sm:col-span-3 input-dark rounded-lg px-3 py-2 text-[12px]"
              >
                <option value="coleta" className="bg-surface text-on-surface">Coleta</option>
                <option value="layout" className="bg-surface text-on-surface">Layout</option>
                <option value="seo" className="bg-surface text-on-surface">SEO</option>
                <option value="migracao" className="bg-surface text-on-surface">Migração</option>
                <option value="comercial" className="bg-surface text-on-surface">Comercial</option>
                <option value="conteudo" className="bg-surface text-on-surface">Conteúdo</option>
              </select>
              <input
                type="text"
                required
                placeholder="Título do marco"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                className="sm:col-span-5 input-dark rounded-lg px-3 py-2 text-[12px]"
              />
              <input
                type="text"
                placeholder="Descrição / nota de impacto"
                value={annDesc}
                onChange={(e) => setAnnDesc(e.target.value)}
                className="sm:col-span-5 input-dark rounded-lg px-3 py-2 text-[12px]"
              />
              <div className="sm:col-span-5 flex items-center gap-1.5">
                <input
                  type="text"
                  list={LISTA_PAGINAS_ID}
                  aria-label="Página ligada ao marco (opcional)"
                  placeholder="Página (opcional)"
                  value={annPagina}
                  onChange={(e) => setAnnPagina(e.target.value)}
                  className="flex-1 min-w-0 input-dark rounded-lg px-3 py-2 text-[12px] font-mono-code"
                />
                <HelpTooltip helpKey="dados.marco-pagina" align="right" />
              </div>
              <button
                type="submit"
                className="sm:col-span-2 btn-secondary h-[36px] px-3 text-[12px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Novo</span>
              </button>
              {annErro && (
                <p role="alert" className="sm:col-span-12 text-[12px] text-accent-text">
                  {annErro}
                </p>
              )}
              <datalist id={LISTA_PAGINAS_ID}>
                {doSite?.paginas.map((p) => <option key={p} value={p} />)}
              </datalist>
            </form>

            {data.annotations.length > 0 && (
              <p className="text-[12px] text-sec flex items-center gap-1.5">
                Antes e depois: 28 dias de cada lado, Google, site inteiro ou a página ligada
                <HelpTooltip helpKey="dados.antes-depois" align="left" />
              </p>
            )}

            <ul className="divide-y divide-white/[.06] text-[13px] tabular-nums">
              {data.annotations.map((ann) => (
                <li key={ann.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code text-[12px] text-accent-text-hover">
                        {formatDateBr(ann.event_date)}
                      </span>
                      <span className="uppercase text-[10px] font-medium px-2 py-0.5 rounded-full bg-surface-deep/60 border border-white/[.08] text-sec">
                        {ann.category}
                      </span>
                      <strong className="font-medium text-on-surface">{ann.title}</strong>
                    </div>
                    <p className="text-[12px] text-sec mt-1 leading-relaxed">{ann.description}</p>
                    <MarcoPagina pagina={ann.page_path ?? null} onSalvar={(p) => ligarMarco(ann.id, p)} />
                    {ann.impacto && <MarcoAntesDepois impacto={ann.impacto} />}
                    {ann.page_path &&
                      (doSite?.impactos[ann.id] ? (
                        <MarcoAntesDepois impacto={doSite.impactos[ann.id]} />
                      ) : (
                        <p className="text-[12px] text-on-surface-variant mt-2">
                          {doSite?.erro ?? "Lendo a página no Google..."}
                        </p>
                      ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteEntity("annotation", ann.id)}
                    title="Remover marco"
                    className="text-on-surface-variant hover:text-accent-text transition-colors cursor-pointer p-1 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </article>
          <aside className="solid-deep lg:col-span-5 p-6 flex flex-col gap-5">
            {h2("Aliases de URL", countChip(data.aliases.length), "dados.aliases")}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!aliasOld.trim() || !aliasNew.trim()) return;
                await postEntity({
                  entity: "alias",
                  old_path: aliasOld,
                  new_path: aliasNew,
                  merge_metrics: aliasMerge,
                  note: aliasNote,
                });
                setAliasOld("");
                setAliasNew("");
                setAliasNote("");
              }}
              className="flex flex-col gap-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Path antigo (/slug-antigo/)"
                  value={aliasOld}
                  onChange={(e) => setAliasOld(e.target.value)}
                  className="input-dark rounded-lg px-3 py-2 text-[12px] font-mono-code"
                />
                <input
                  type="text"
                  required
                  placeholder="Path novo (/blog/slug-novo/)"
                  value={aliasNew}
                  onChange={(e) => setAliasNew(e.target.value)}
                  className="input-dark rounded-lg px-3 py-2 text-[12px] font-mono-code"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  placeholder="Nota (ex.: intenção diferente)"
                  value={aliasNote}
                  onChange={(e) => setAliasNote(e.target.value)}
                  className="input-dark flex-1 min-w-[160px] rounded-lg px-3 py-2 text-[12px]"
                />
                <label className="inline-flex items-center gap-2 text-[12px] text-sec cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aliasMerge}
                    onChange={(e) => setAliasMerge(e.target.checked)}
                    className="rounded border-[rgba(255,255,255,0.22)] bg-surface accent-accent"
                  />
                  <span>Fundir métricas</span>
                </label>
                <button
                  type="submit"
                  className="btn-secondary h-[36px] px-4 text-[12px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Salvar alias</span>
                </button>
              </div>
            </form>

            <ul className="divide-y divide-white/[.06] text-[13px]">
              {data.aliases.map((al) => (
                <li key={al.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <div className="font-mono-code text-[12px] text-on-surface break-all">
                      {al.old_path} <span className="text-accent-text">→</span> {al.new_path}
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                          !al.merge_metrics
                            ? "border border-accent text-accent-text-hover"
                            : "bg-outline text-on-surface"
                        }`}
                      >
                        {!al.merge_metrics
                          ? "merge_metrics = false (manter separado)"
                          : "merge_metrics = true (fundir)"}
                      </span>
                    </div>
                    {al.note && <p className="text-[12px] text-sec leading-relaxed">{al.note}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteEntity("alias", al.id)}
                    title="Remover alias"
                    className="text-on-surface-variant hover:text-accent-text transition-colors cursor-pointer p-1 shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        </section>
      )}

      {headerTab === "configuracoes" && (
        <>
          {/* FAIXA 1 — Checklist GA4 (Painel Sólido, 7) + Regex de marca & WP REST (Vidro 2.0, 5) */}
          <section id="checklist-ga4" aria-label="Confiabilidade GA4" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch scroll-mt-24">
            <article className="solid-panel lg:col-span-7 p-6 flex flex-col gap-5">
              {h2(
                "Checklist GA4",
                <span className="text-[12px] text-sec tabular-nums whitespace-nowrap mt-1.5">
                  {checkedCount} de {checklist.length} confirmados
                </span>,
                "dados.checklist-ga4"
              )}
              <p className="text-[13px] text-sec -mt-1">
                Marque cada item apenas após confirmação real no DebugView / rede do navegador.
              </p>
              <div className="flex flex-col gap-2.5">
                {checklist.map((item) => (
                  <label
                    key={item.id}
                    className={`flex items-start gap-3 p-3.5 rounded-xl cursor-pointer transition-colors duration-150 ${
                      item.checked
                        ? "bg-surface-deep/60 border border-white/[.08] text-on-surface"
                        : "border border-accent bg-accent/10 text-accent-text-hover"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => {
                        const next = checklist.map((c) =>
                          c.id === item.id ? { ...c, checked: e.target.checked } : c
                        );
                        setChecklist(next);
                        void saveSiteConfig(next);
                      }}
                      className="mt-0.5 h-4 w-4 rounded border-[rgba(255,255,255,0.22)] bg-surface accent-accent cursor-pointer"
                    />
                    <div className="text-[13px] min-w-0">
                      <div className={`font-medium ${item.checked ? "text-on-surface" : "text-accent-text-hover"}`}>
                        {item.label}
                      </div>
                      <div className="text-[12px] text-sec mt-0.5 leading-relaxed">{item.note}</div>
                    </div>
                  </label>
                ))}
              </div>
            </article>

            <article className="glass-2 rf-card lg:col-span-5 p-6 flex flex-col gap-4">
              {h2("Regex de marca & WP REST", undefined, "dados.regex-marca")}
              <p className="text-[13px] text-sec -mt-1">
                Classifica consultas de marca (Métrica #2) e define onde ler as publicações do WordPress.
              </p>
              <div>
                <label htmlFor="brand-regex" className="block text-[12px] font-medium text-sec mb-1.5">
                  Brand Regex (consultas com marca)
                </label>
                <input
                  id="brand-regex"
                  type="text"
                  value={brandRegex}
                  onChange={(e) => setBrandRegex(e.target.value)}
                  className="input-dark w-full rounded-lg font-mono-code text-[12px] px-3.5 py-2.5"
                />
              </div>

              <div>
                <label htmlFor="wp-rest-url" className="block text-[12px] font-medium text-sec mb-1.5">
                  WP REST Endpoint
                </label>
                <input
                  id="wp-rest-url"
                  type="url"
                  value={wpRestUrl}
                  onChange={(e) => setWpRestUrl(e.target.value)}
                  className="input-dark w-full rounded-lg font-mono-code text-[12px] px-3.5 py-2.5"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  disabled={savingSiteCfg}
                  onClick={() => void saveSiteConfig()}
                  className="btn-secondary h-10 px-5 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{savingSiteCfg ? "Salvando..." : "Salvar configurações"}</span>
                </button>
              </div>
            </article>
          </section>

          {/* FAIXA 2 — Listas de controle com pesos desiguais (5 + 4 + 3) */}
          <section aria-label="Listas de controle" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <article className="solid-panel lg:col-span-5 p-6 flex flex-col gap-4">
              {h2("Consultas-alvo", countChip(data.targetQueries.length), "dados.consultas-alvo")}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!tqQuery.trim()) return;
                  await postEntity({
                    entity: "target_query",
                    query: tqQuery,
                    silo_id: tqSiloId || null,
                    target_url: tqUrl || null,
                  });
                  setTqQuery("");
                  setTqUrl("");
                }}
                className="flex flex-col gap-2"
              >
                <input
                  type="text"
                  required
                  placeholder="Consulta (ex.: orcamento de site)"
                  value={tqQuery}
                  onChange={(e) => setTqQuery(e.target.value)}
                  className="input-dark w-full rounded-lg px-3 py-2 text-[12px]"
                />
                <div className="flex gap-2">
                  <select
                    value={tqSiloId}
                    onChange={(e) => setTqSiloId(e.target.value)}
                    className="input-dark flex-1 rounded-lg px-2.5 py-2 text-[12px]"
                  >
                    <option value="" className="bg-surface text-on-surface">Silo...</option>
                    {data.silos.map((s) => (
                      <option key={s.id} value={s.id} className="bg-surface text-on-surface">
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="btn-secondary px-3.5 py-1.5 text-[12px] shrink-0 cursor-pointer"
                  >
                    Adicionar
                  </button>
                </div>
              </form>

              <ul className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-0.5">
                {data.targetQueries.map((tq) => (
                  <li
                    key={tq.id}
                    className="p-2.5 rounded-lg bg-surface-deep/60 border border-white/[.08] flex items-center justify-between gap-2 text-[13px]"
                  >
                    <div className="min-w-0">
                      <div className="text-on-surface truncate">{tq.query}</div>
                      <div className="text-[11px] text-sec">{tq.silo_name ?? "Sem silo"}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteEntity("target_query", tq.id)}
                      title="Remover consulta"
                      className="text-on-surface-variant hover:text-accent-text transition-colors cursor-pointer p-1 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </article>
            <article className="solid-panel lg:col-span-4 p-6 flex flex-col gap-4">
              {h2("Objeções do WhatsApp", countChip(data.objections.length), "dados.objecoes")}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!objText.trim()) return;
                  await postEntity({
                    entity: "objection",
                    objection: objText,
                    silo_id: objSiloId || null,
                    frequency: Number(objFreq) || 1,
                    pauta_idea: objPauta || null,
                  });
                  setObjText("");
                  setObjPauta("");
                }}
                className="flex flex-col gap-2"
              >
                <input
                  type="text"
                  required
                  placeholder="Pergunta / objeção real recebida"
                  value={objText}
                  onChange={(e) => setObjText(e.target.value)}
                  className="input-dark w-full rounded-lg px-3 py-2 text-[12px]"
                />
                <div className="flex gap-2">
                  <select
                    value={objSiloId}
                    onChange={(e) => setObjSiloId(e.target.value)}
                    className="input-dark flex-1 rounded-lg px-2.5 py-2 text-[12px]"
                  >
                    <option value="" className="bg-surface text-on-surface">Silo...</option>
                    {data.silos.map((s) => (
                      <option key={s.id} value={s.id} className="bg-surface text-on-surface">
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={objFreq}
                    onChange={(e) => setObjFreq(e.target.value)}
                    className="input-dark w-16 rounded-lg px-2.5 py-2 text-[12px] tabular-nums"
                    title="Frequência"
                  />
                  <button
                    type="submit"
                    className="btn-secondary px-3.5 py-1.5 text-[12px] shrink-0 cursor-pointer"
                  >
                    Salvar
                  </button>
                </div>
              </form>

              <ul className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-0.5 tabular-nums">
                {data.objections.map((obj) => (
                  <li
                    key={obj.id}
                    className="p-2.5 rounded-lg bg-surface-deep/60 border border-white/[.08] flex items-start justify-between gap-2 text-[13px]"
                  >
                    <div className="min-w-0">
                      <div className="text-on-surface leading-snug">{obj.objection}</div>
                      <div className="text-[11px] text-sec mt-1">
                        {obj.silo_name ?? "Geral"} · {obj.frequency}x
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteEntity("objection", obj.id)}
                      title="Remover objeção"
                      className="text-on-surface-variant hover:text-accent-text transition-colors cursor-pointer p-1 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </article>
            <aside className="solid-deep lg:col-span-3 p-6 flex flex-col gap-4">
              {h2("Taxonomia", countChip(data.taxonomy.length), "dados.taxonomia")}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!taxName.trim()) return;
                  await postEntity({ entity: "taxonomy", type: taxType, name: taxName });
                  setTaxName("");
                }}
                className="flex flex-wrap gap-2"
              >
                <select
                  value={taxType}
                  onChange={(e) => setTaxType(e.target.value as "category" | "tag")}
                  className="input-dark rounded-lg px-2.5 py-2 text-[12px]"
                >
                  <option value="category" className="bg-surface text-on-surface">Categoria</option>
                  <option value="tag" className="bg-surface text-on-surface">Tag</option>
                </select>
                <input
                  type="text"
                  required
                  placeholder="Nome oficial"
                  value={taxName}
                  onChange={(e) => setTaxName(e.target.value)}
                  className="input-dark flex-1 min-w-[110px] rounded-lg px-3 py-2 text-[12px]"
                />
                <button
                  type="submit"
                  aria-label="Adicionar taxonomia"
                  className="btn-secondary px-3 py-1.5 text-[12px] inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </form>

              <div className="flex flex-wrap gap-2 max-h-72 overflow-y-auto content-start">
                {data.taxonomy.map((t) => (
                  <div
                    key={t.id}
                    className="px-3 py-1.5 rounded-full bg-primary border border-[rgba(255,255,255,0.12)] text-[12px] font-medium text-on-surface inline-flex items-center gap-2"
                  >
                    <span className="text-[10px] uppercase tracking-wider text-accent-text">
                      {t.type === "category" ? "Cat" : "Tag"}
                    </span>
                    <span>{t.name}</span>
                    <button
                      type="button"
                      onClick={() => void deleteEntity("taxonomy", t.id)}
                      title="Remover item"
                      className="text-on-surface-variant hover:text-accent-text transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </aside>
          </section>

          {/* Gestão de clientes & acessos (RLS) — somente admin */}
          {activeSite && <SiteMembersPanel site={activeSite} />}
        </>
      )}
    </div>
  );
}
