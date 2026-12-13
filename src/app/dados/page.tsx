"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  GitMerge,
  MessageCircle,
  Plus,
  Save,
  Tag,
  Target,
  Trash2,
  Upload,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { ClaudeBridgePanel } from "@/components/ClaudeBridgePanel";
import { SiteMembersPanel } from "@/components/SiteMembersPanel";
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

  async function postEntity(payload: Record<string, unknown>) {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ siteId: activeSiteId, ...payload }),
    });
    if (res.ok) await loadSettings();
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
  const activeSourceGroup = sourceType.startsWith("ga4_") ? "ga4" : "gsc";

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div>
        <p className="text-[12px] font-medium uppercase tracking-wider text-[#F0A868]">
          Ingestão Real · Governança de Dados
        </p>
        <h1 className="text-[28px] leading-tight heading-tight text-[#F4F7F6] mt-1">
          Dados, Marcos &amp; Configurações
        </h1>
        <p className="text-[14px] text-sec mt-1">
          Importação de CSVs (GSC/GA4) com cabeçalhos em Português e Inglês, normalização de URLs (
          <code className="font-mono-code text-[12px] text-[#F0A868]">/slug/ → /blog/slug/</code>) e aliases com{" "}
          <code className="font-mono-code text-[12px] text-[#F0A868]">merge_metrics = 0</code>.
        </p>
      </div>

      {/* 0. PONTE JSON <-> CLAUDE (moura-ponte v1) */}
      <ClaudeBridgePanel
        activeSiteId={activeSiteId}
        activeSite={activeSite ?? data.site}
      />

      {/* 1. CSV IMPORTER (6 sources) */}
      <section aria-label="Importador CSV" className="solid-panel p-6 flex flex-col gap-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-[#F0A868] shrink-0" />
            <div>
              <h2 className="text-[15px] heading-tight text-[#F4F7F6]">
                1. Importador CSV (6 fontes · GSC &amp; GA4)
              </h2>
              <p className="text-[12px] text-sec">
                Envie arquivos exportados diretamente do Google Search Console ou Google Analytics 4.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* GSC / GA4 Group Tabs */}
            <div role="tablist" aria-label="Origem CSV" className="p-0.5 rounded-full glass-tile inline-flex items-center">
              <button
                type="button"
                role="tab"
                aria-selected={activeSourceGroup === "gsc"}
                onClick={() => {
                  if (activeSourceGroup !== "gsc") setSourceType("gsc_pages");
                }}
                className={`px-3.5 py-1 rounded-full text-[12px] font-medium cursor-pointer transition-colors duration-150 ${
                  activeSourceGroup === "gsc"
                    ? "bg-[#234048] text-[#F4F7F6] border border-[rgba(255,255,255,0.18)]"
                    : "text-sec hover:text-[#F4F7F6]"
                }`}
              >
                GSC (4)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSourceGroup === "ga4"}
                onClick={() => {
                  if (activeSourceGroup !== "ga4") setSourceType("ga4_contacts");
                }}
                className={`px-3.5 py-1 rounded-full text-[12px] font-medium cursor-pointer transition-colors duration-150 ${
                  activeSourceGroup === "ga4"
                    ? "bg-[#234048] text-[#F4F7F6] border border-[rgba(255,255,255,0.18)]"
                    : "text-sec hover:text-[#F4F7F6]"
                }`}
              >
                GA4 (2)
              </button>
            </div>

            <select
              aria-label="Fonte CSV"
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value)}
              className="input-dark rounded-lg text-[13px] px-3 py-1.5 max-w-full"
            >
              {SOURCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-[#0F1B1F] text-[#F4F7F6]">
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Período"
              disabled={!selectedSourceMeta?.hasPeriod}
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value as "current" | "previous")}
              className="input-dark rounded-lg text-[13px] px-3 py-1.5 disabled:opacity-45"
            >
              <option value="current" className="bg-[#0F1B1F] text-[#F4F7F6]">
                Período atual
              </option>
              <option value="previous" className="bg-[#0F1B1F] text-[#F4F7F6]">
                Período anterior (comparação)
              </option>
            </select>
          </div>
        </div>

        <form onSubmit={handleImportCsv} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* File Upload Dropzone */}
          <div className="lg:col-span-5 rounded-xl border border-dashed border-[rgba(255,255,255,0.22)] bg-[#0F1B1F]/40 p-6 flex flex-col items-center justify-center text-center gap-3">
            <Upload className="h-7 w-7 text-[#F4F7F6]" />
            <p className="text-[13px] text-sec">
              Selecionar arquivo <span className="font-mono-code text-[12px] text-[#F4F7F6]">.csv</span> do Search Console ou GA4
            </p>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="w-full text-[12px] text-sec file:mr-3 file:py-1.5 file:px-3.5 file:rounded-full file:border file:border-[rgba(255,255,255,0.22)] file:bg-[#234048] file:text-[#F4F7F6] file:text-[12px] file:font-medium hover:file:bg-[#3E7788] file:cursor-pointer"
            />
            {selectedFile && (
              <span className="px-3 py-1 rounded-full glass-tile font-mono-code text-[11px] text-[#F0A868] truncate max-w-full">
                {selectedFile.name}
              </span>
            )}
          </div>

          {/* Paste Textarea + Action */}
          <div className="lg:col-span-7 flex flex-col gap-3">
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
                Normalização: trailing slash unificado, <code className="font-mono-code text-[#F0A868]">/blog/</code> padronizado e remoção de UTMs.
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
                    ? "glass-tile border-[#3E7788] text-[#F4F7F6]"
                    : "border border-[#D77E36]/60 bg-[#D77E36]/15 text-[#F6BA85]"
                }`}
              >
                {importFeedback.ok ? (
                  <CheckCircle2 className="h-4 w-4 text-[#3E7788] shrink-0" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-[#D77E36] shrink-0" />
                )}
                <span>{importFeedback.message}</span>
              </div>
            )}
          </div>
        </form>

        {/* Recent Imports */}
        {data.importLogs.length > 0 && (
          <div className="pt-4 border-t border-[rgba(255,255,255,0.08)] flex flex-col gap-2.5">
            <h3 className="text-[12px] font-medium uppercase tracking-wider text-[#A8B5B3]">
              Histórico recente de cargas
            </h3>
            <div className="flex flex-wrap gap-2 tabular-nums">
              {data.importLogs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="rounded-full glass-tile px-3 py-1 text-[12px] flex items-center gap-2 text-sec"
                >
                  <Database className="h-3 w-3 text-[#F0A868]" />
                  <span className="font-mono-code text-[#F4F7F6]">{log.source_type}</span>
                  <span>({log.rows_imported} linhas)</span>
                  {log.is_demo && (
                    <span className="px-2 py-0.5 rounded-full bg-[#D77E36] text-[#141A1C] font-medium text-[10px]">
                      DEMO
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 2. GA4 RELIABILITY CHECKLIST + BRAND REGEX & WP REST */}
      <section
        id="checklist-ga4"
        aria-label="Confiabilidade GA4"
        className="solid-panel p-6 grid grid-cols-1 lg:grid-cols-12 gap-6"
      >
        {/* Left 6 cols: GA4 Checklist */}
        <div className="lg:col-span-6 flex flex-col gap-3">
          <div>
            <h2 className="text-[15px] heading-tight text-[#F4F7F6]">
              2. Checklist de Confiabilidade GA4
            </h2>
            <p className="text-[12px] text-sec mt-0.5">
              Marque cada item apenas após confirmação real no DebugView / rede do navegador.
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            {checklist.map((item) => (
              <label
                key={item.id}
                className={`flex items-start gap-3 p-3.5 rounded-xl cursor-pointer transition-colors duration-150 ${
                  item.checked
                    ? "glass-tile text-[#F4F7F6]"
                    : "border border-[#D77E36] bg-[#D77E36]/10 text-[#F6BA85]"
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
                  className="mt-0.5 h-4 w-4 rounded border-[rgba(255,255,255,0.22)] bg-[#0F1B1F] accent-[#D77E36] cursor-pointer"
                />
                <div className="text-[13px] min-w-0">
                  <div className={`font-medium ${item.checked ? "text-[#F4F7F6]" : "text-[#F6BA85]"}`}>
                    {item.label}
                  </div>
                  <div className="text-[12px] text-sec mt-0.5 leading-relaxed">{item.note}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Right 6 cols: Brand Regex & WP REST */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div>
            <h2 className="text-[15px] heading-tight text-[#F4F7F6]">
              Regex de Marca &amp; WP REST
            </h2>
            <p className="text-[12px] text-sec mt-0.5">
              Parâmetros usados para classificar consultas de marca (Métrica #2) e consultar publicações WordPress.
            </p>
          </div>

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
        </div>
      </section>

      {/* 3. SIDE-BY-SIDE CRUD: MARCOS HISTÓRICOS & ALIASES DE URL */}
      <section aria-label="Marcos e Aliases" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Marcos Históricos (site_annotations) */}
        <div className="solid-panel p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#F0A868]" />
              <h2 className="text-[15px] heading-tight text-[#F4F7F6] tabular-nums">
                Marcos Históricos ({data.annotations.length})
              </h2>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!annDate || !annTitle.trim()) return;
              await postEntity({
                entity: "annotation",
                event_date: annDate,
                category: annCat,
                title: annTitle,
                description: annDesc || annTitle,
              });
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
              <option value="coleta" className="bg-[#0F1B1F] text-[#F4F7F6]">Coleta</option>
              <option value="layout" className="bg-[#0F1B1F] text-[#F4F7F6]">Layout</option>
              <option value="seo" className="bg-[#0F1B1F] text-[#F4F7F6]">SEO</option>
              <option value="migracao" className="bg-[#0F1B1F] text-[#F4F7F6]">Migração</option>
              <option value="comercial" className="bg-[#0F1B1F] text-[#F4F7F6]">Comercial</option>
              <option value="conteudo" className="bg-[#0F1B1F] text-[#F4F7F6]">Conteúdo</option>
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
              className="sm:col-span-9 input-dark rounded-lg px-3 py-2 text-[12px]"
            />
            <button
              type="submit"
              className="sm:col-span-3 btn-secondary h-[36px] px-3 text-[12px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Novo</span>
            </button>
          </form>

          <ul className="divide-y divide-[rgba(255,255,255,0.06)] text-[13px] tabular-nums">
            {data.annotations.map((ann) => (
              <li key={ann.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-code text-[12px] text-[#F6BA85]">
                      {formatDateBr(ann.event_date)}
                    </span>
                    <span className="uppercase text-[10px] font-medium px-2 py-0.5 rounded-full glass-tile text-sec">
                      {ann.category}
                    </span>
                    <strong className="font-medium text-[#F4F7F6]">{ann.title}</strong>
                  </div>
                  <p className="text-[12px] text-sec mt-1 leading-relaxed">{ann.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteEntity("annotation", ann.id)}
                  title="Remover marco"
                  className="text-[#A8B5B3] hover:text-[#F0A868] transition-colors cursor-pointer p-1 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Aliases de URL (url_aliases) */}
        <div className="solid-panel p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GitMerge className="h-4 w-4 text-[#F0A868]" />
              <h2 className="text-[15px] heading-tight text-[#F4F7F6] tabular-nums">
                Aliases de URL ({data.aliases.length})
              </h2>
            </div>
          </div>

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
                  className="rounded border-[rgba(255,255,255,0.22)] bg-[#0F1B1F] accent-[#D77E36]"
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

          <ul className="divide-y divide-[rgba(255,255,255,0.06)] text-[13px]">
            {data.aliases.map((al) => (
              <li key={al.id} className="py-3 flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1.5 min-w-0">
                  <div className="font-mono-code text-[12px] text-[#F4F7F6] break-all">
                    {al.old_path} <span className="text-[#F0A868]">→</span> {al.new_path}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                        !al.merge_metrics
                          ? "border border-[#D77E36] text-[#F6BA85]"
                          : "bg-[#3E7788] text-[#F4F7F6]"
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
                  className="text-[#A8B5B3] hover:text-[#F0A868] transition-colors cursor-pointer p-1 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4. THREE-COLUMN CRUD ROW: CONSULTAS-ALVO, OBJEÇÕES DO WHATSAPP, TAXONOMIA CONTROLADA */}
      <section aria-label="Listas de controle" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Consultas-Alvo */}
        <div className="solid-panel p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-[#F0A868]" />
            <h2 className="text-[15px] heading-tight text-[#F4F7F6] tabular-nums">
              Consultas-Alvo ({data.targetQueries.length})
            </h2>
          </div>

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
                <option value="" className="bg-[#0F1B1F] text-[#F4F7F6]">Silo...</option>
                {data.silos.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[#0F1B1F] text-[#F4F7F6]">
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
                className="p-2.5 rounded-lg glass-tile flex items-center justify-between gap-2 text-[13px]"
              >
                <div className="min-w-0">
                  <div className="text-[#F4F7F6] truncate">{tq.query}</div>
                  <div className="text-[11px] text-sec">{tq.silo_name ?? "Sem silo"}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteEntity("target_query", tq.id)}
                  title="Remover consulta"
                  className="text-[#A8B5B3] hover:text-[#F0A868] transition-colors cursor-pointer p-1 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Objeções do WhatsApp */}
        <div className="solid-panel p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-[#F0A868]" />
            <h2 className="text-[15px] heading-tight text-[#F4F7F6] tabular-nums">
              Objeções do WhatsApp ({data.objections.length})
            </h2>
          </div>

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
                <option value="" className="bg-[#0F1B1F] text-[#F4F7F6]">Silo...</option>
                {data.silos.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[#0F1B1F] text-[#F4F7F6]">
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
                className="p-2.5 rounded-lg glass-tile flex items-start justify-between gap-2 text-[13px]"
              >
                <div className="min-w-0">
                  <div className="text-[#F4F7F6] leading-snug">{obj.objection}</div>
                  <div className="text-[11px] text-sec mt-1">
                    {obj.silo_name ?? "Geral"} · {obj.frequency}x
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteEntity("objection", obj.id)}
                  title="Remover objeção"
                  className="text-[#A8B5B3] hover:text-[#F0A868] transition-colors cursor-pointer p-1 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Taxonomia Controlada */}
        <div className="solid-panel p-5 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-[#F0A868]" />
            <h2 className="text-[15px] heading-tight text-[#F4F7F6] tabular-nums">
              Taxonomia Controlada ({data.taxonomy.length})
            </h2>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!taxName.trim()) return;
              await postEntity({ entity: "taxonomy", type: taxType, name: taxName });
              setTaxName("");
            }}
            className="flex gap-2"
          >
            <select
              value={taxType}
              onChange={(e) => setTaxType(e.target.value as "category" | "tag")}
              className="input-dark rounded-lg px-2.5 py-2 text-[12px]"
            >
              <option value="category" className="bg-[#0F1B1F] text-[#F4F7F6]">Categoria</option>
              <option value="tag" className="bg-[#0F1B1F] text-[#F4F7F6]">Tag</option>
            </select>
            <input
              type="text"
              required
              placeholder="Nome oficial"
              value={taxName}
              onChange={(e) => setTaxName(e.target.value)}
              className="input-dark flex-1 min-w-0 rounded-lg px-3 py-2 text-[12px]"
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
                className="px-3 py-1.5 rounded-full bg-[#234048] border border-[rgba(255,255,255,0.12)] text-[12px] font-medium text-[#F4F7F6] inline-flex items-center gap-2"
              >
                <span className="text-[10px] uppercase tracking-wider text-[#F0A868]">
                  {t.type === "category" ? "Cat" : "Tag"}
                </span>
                <span>{t.name}</span>
                <button
                  type="button"
                  onClick={() => void deleteEntity("taxonomy", t.id)}
                  title="Remover item"
                  className="text-[#A8B5B3] hover:text-[#F0A868] transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
      {/* Gestão de Clientes & Acessos (RLS) — Somente Admin */}
      {activeSite && <SiteMembersPanel site={activeSite} />}
    </div>
  );
}
