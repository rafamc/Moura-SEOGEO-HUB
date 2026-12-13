"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  Globe,
  Info,
  Loader2,
  PlugZap,
  Plus,
  ShieldAlert,
  X,
} from "lucide-react";
import { useAppContext } from "./AppProvider";
import type { BusinessVertical, OnboardResponse } from "@/lib/types";
import { getVerticalDefinition, VERTICAL_LIST } from "@/lib/verticals/registry";

type WizardStep = 1 | 2 | 3;

function deriveDefaultGscUrl(rawDomain: string): string {
  const trimmed = rawDomain.trim();
  if (!trimmed) return "";
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}/`;
  } catch {
    return "";
  }
}

export function AddClientModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { setActiveSiteId, setViewMode, refreshSites } = useAppContext();

  const [step, setStep] = useState<WizardStep>(1);

  // Step 1 — Identidade
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [siteType, setSiteType] = useState<"cliente" | "proprio">("cliente");
  const [businessVertical, setBusinessVertical] =
    useState<BusinessVertical>("b2b_servicos_produtos");
  const [brandTerms, setBrandTerms] = useState("");

  // Step 2 — Conexões
  const [ga4PropertyId, setGa4PropertyId] = useState("");
  const [ga4Id, setGa4Id] = useState("");
  const [gscSiteUrl, setGscSiteUrl] = useState("");
  const [gscTouched, setGscTouched] = useState(false);
  const [lookerEmbedUrl, setLookerEmbedUrl] = useState("");

  // Step 3 — Automação
  const [syncWp, setSyncWp] = useState(true);
  const [runAudit, setRunAudit] = useState(true);
  const [createDefaultSilos, setCreateDefaultSilos] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OnboardResponse | null>(null);

  if (!open) return null;

  function resetAndClose() {
    if (submitting) return;
    setStep(1);
    setName("");
    setDomain("");
    setSiteType("cliente");
    setBusinessVertical("b2b_servicos_produtos");
    setBrandTerms("");
    setGa4PropertyId("");
    setGa4Id("");
    setGscSiteUrl("");
    setGscTouched(false);
    setLookerEmbedUrl("");
    setSyncWp(true);
    setRunAudit(true);
    setCreateDefaultSilos(true);
    setError(null);
    setResult(null);
    onClose();
  }

  function goToStep2() {
    setError(null);
    if (!name.trim()) {
      setError("Informe o nome do cliente ou projeto.");
      return;
    }
    if (!domain.trim()) {
      setError("Informe o domínio ou URL do site (ex.: https://calibratec.net.br).");
      return;
    }
    if (!gscTouched) {
      const derived = deriveDefaultGscUrl(domain);
      if (derived) setGscSiteUrl(derived);
    }
    setStep(2);
  }

  function goToStep3(skipConnections = false) {
    setError(null);
    if (skipConnections) {
      setGa4PropertyId("");
      setLookerEmbedUrl("");
      setStep(3);
      return;
    }
    const cleanProp = ga4PropertyId.trim();
    if (cleanProp && /^G-/i.test(cleanProp)) {
      setError(
        `O valor "${cleanProp}" é um Measurement ID (G-...). Coloque o ID numérico de ~9 dígitos ou limpe o campo para configurar depois.`
      );
      return;
    }
    if (cleanProp && !/^\d{6,12}$/.test(cleanProp)) {
      setError("GA4 Property ID deve conter apenas números (6 a 12 dígitos).");
      return;
    }
    setStep(3);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !domain.trim()) return;
    setSubmitting(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/sites/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          domain: domain.trim(),
          siteType,
          businessVertical,
          brandTerms: brandTerms.trim() || undefined,
          ga4Id: ga4Id.trim() || undefined,
          ga4PropertyId: ga4PropertyId.trim() || undefined,
          gscSiteUrl: gscSiteUrl.trim() || undefined,
          lookerEmbedUrl: lookerEmbedUrl.trim() || undefined,
          syncWp,
          runAudit,
          createDefaultSilos,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Não foi possível concluir o onboarding do site.");
      }
      setResult(json as OnboardResponse);
      await refreshSites();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado ao adicionar cliente.");
    } finally {
      setSubmitting(false);
    }
  }

  async function openClientDestination(path: string, mode?: "estrategica" | "cliente") {
    if (!result?.site) return;
    await refreshSites();
    setActiveSiteId(result.site.id);
    if (mode) setViewMode(mode);
    resetAndClose();
    router.push(path);
  }

  const ga4LooksLikeMeasurement = /^G-/i.test(ga4PropertyId.trim());
  const selectedVerticalDef = getVerticalDefinition(businessVertical);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F1B1F]/80 backdrop-blur-md flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Adicionar Cliente ou Projeto"
    >
      <div className="glass-surface rounded-[20px] max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden text-[#F4F7F6]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[rgba(255,255,255,0.12)] flex items-center justify-between gap-3 bg-[rgba(15,27,31,0.55)]">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full btn-amber shrink-0">
              <Plus className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-[18px] heading-tight text-[#F4F7F6]">
                {result
                  ? `Onboarding concluído — ${result.site.name}`
                  : "Adicionar Cliente ou Projeto"}
              </h2>
              <p className="text-[12px] text-sec mt-0.5">
                {result
                  ? `${result.site.slug} pronto para monitoramento no Moura Content Hub`
                  : "Assistente de onboarding em 3 passos com vertical de negócio, GA4/GSC, WordPress REST e auditoria SEO/GEO."}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={resetAndClose}
            aria-label="Fechar modal"
            className="p-2 rounded-full text-sec hover:bg-white/10 hover:text-[#F4F7F6] cursor-pointer disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3-Step Indicator Pill Bar */}
        {!result && !submitting && (
          <div className="px-6 py-3 border-b border-[rgba(255,255,255,0.08)] bg-[rgba(15,27,31,0.75)] flex flex-wrap items-center gap-2">
            {(
              [
                { id: 1, label: "1. Identidade & Vertical" },
                { id: 2, label: "2. Propriedades (GA4 / GSC)" },
                { id: 3, label: "3. Automação & Disparo" },
              ] as const
            ).map((item) => {
              const active = step === item.id;
              const completed = step > item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 1) {
                      setError(null);
                      setStep(1);
                    } else if (item.id === 2) {
                      goToStep2();
                    } else if (item.id === 3 && name.trim() && domain.trim()) {
                      goToStep3(false);
                    }
                  }}
                  className={`px-3 py-1 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    active
                      ? "bg-[#234048] border border-[rgba(255,255,255,0.22)] text-[#F4F7F6]"
                      : completed
                        ? "bg-[#3E7788]/30 border border-[#3E7788]/60 text-[#F4F7F6]"
                        : "glass-tile text-sec hover:text-[#F4F7F6]"
                  }`}
                >
                  {completed && <Check className="h-3 w-3 text-[#7FB8C9]" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 bg-[rgba(15,27,31,0.68)]">
          {submitting ? (
            <div className="py-8 space-y-6">
              <div className="text-center space-y-2">
                <Loader2 className="h-9 w-9 text-[#D77E36] animate-spin mx-auto" />
                <h3 className="text-[18px] heading-tight text-[#F4F7F6]">
                  Configurando {name || domain}...
                </h3>
                <p className="text-[13px] text-sec max-w-md mx-auto">
                  Criando o projeto no Supabase (PostgreSQL), inicializando o checklist de
                  integrações e executando as validações iniciais.
                </p>
              </div>

              <div className="max-w-md mx-auto space-y-2.5">
                <div className="solid-panel px-4 py-3 flex items-center gap-3 text-[13px]">
                  <Loader2 className="h-4 w-4 text-[#D77E36] animate-spin shrink-0" />
                  <div>
                    <div className="font-medium text-[#F4F7F6]">
                      1. Cadastro Supabase, Silos &amp; Checklist de Integrações
                    </div>
                    <div className="text-[12px] text-[#A8B5B3]">
                      Normalizando domínio, vertical de negócio, regex de marca e silos padrão.
                    </div>
                  </div>
                </div>
                {syncWp && (
                  <div className="solid-panel px-4 py-3 flex items-center gap-3 text-[13px]">
                    <Loader2 className="h-4 w-4 text-[#3E7788] animate-spin shrink-0" />
                    <div>
                      <div className="font-medium text-[#F4F7F6]">
                        2. WordPress REST API (wp-json/wp/v2)
                      </div>
                      <div className="text-[12px] text-[#A8B5B3]">
                        Detectando posts, categorias e tags publicadas.
                      </div>
                    </div>
                  </div>
                )}
                {runAudit && (
                  <div className="solid-panel px-4 py-3 flex items-center gap-3 text-[13px]">
                    <Loader2 className="h-4 w-4 text-[#3E7788] animate-spin shrink-0" />
                    <div>
                      <div className="font-medium text-[#F4F7F6]">3. Auditoria ao vivo SEO/GEO</div>
                      <div className="text-[12px] text-[#A8B5B3]">
                        Checando robots.txt, llms.txt, sitemap, Home e posts recentes.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : result ? (
            <div className="space-y-5">
              {/* Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                <div className="solid-panel p-4 text-center">
                  <div className="text-[12px] text-[#A8B5B3]">WordPress</div>
                  <div className="text-[15px] font-medium text-[#F4F7F6] mt-1">
                    {result.summary.wpDetected ? "Detectado" : "Não detectado"}
                  </div>
                </div>
                <div className="solid-panel p-4 text-center">
                  <div className="text-[12px] text-[#A8B5B3]">Posts WP</div>
                  <div className="text-[24px] font-medium text-[#F4F7F6] mt-0.5">
                    {result.summary.postsSynced}
                  </div>
                </div>
                <div className="solid-panel p-4 text-center">
                  <div className="text-[12px] text-[#A8B5B3]">Achados SEO</div>
                  <div className="text-[24px] font-medium text-[#F0A868] mt-0.5">
                    {result.summary.findingsCreated}
                  </div>
                </div>
                <div className="solid-panel p-4 text-center">
                  <div className="text-[12px] text-[#A8B5B3]">Scores (SEO/GEO/Conv)</div>
                  <div className="text-[15px] font-medium text-[#7FB8C9] mt-1 tabular-nums">
                    {result.summary.scores
                      ? `${result.summary.scores.seo ?? "—"} · ${result.summary.scores.geo ?? "—"} · ${result.summary.scores.conversao ?? "—"}`
                      : "Pendente"}
                  </div>
                </div>
              </div>

              {/* Step-by-step log */}
              <div className="space-y-2">
                <h3 className="text-[12px] font-medium uppercase tracking-wider text-[#A8B5B3]">
                  Resumo das etapas executadas
                </h3>
                {result.steps.map((s) => (
                  <div
                    key={s.step}
                    className={`rounded-[14px] px-4 py-3 border text-[13px] flex items-start gap-2.5 ${
                      s.status === "ok"
                        ? "bg-emerald-500/10 border-emerald-400/25 text-[#F4F7F6]"
                        : s.status === "skipped"
                          ? "solid-panel text-sec"
                          : "bg-[#D77E36]/12 border-[#D77E36]/35 text-[#F4F7F6]"
                    }`}
                  >
                    {s.status === "ok" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : s.status === "skipped" ? (
                      <Info className="h-4 w-4 text-[#A8B5B3] shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 text-[#F0A868] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-medium text-[#F4F7F6]">{s.step}</div>
                      <div className="text-[12px] text-sec mt-0.5">{s.detail}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Action buttons */}
              <div className="pt-4 border-t border-[rgba(255,255,255,0.10)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void openClientDestination("/onboarding")}
                    className="btn-secondary px-3.5 py-2 text-[12px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PlugZap className="h-3.5 w-3.5 text-[#F0A868]" />
                    Conectar Google
                  </button>
                  <button
                    type="button"
                    onClick={() => void openClientDestination("/auditoria")}
                    className="btn-secondary px-3.5 py-2 text-[12px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShieldAlert className="h-3.5 w-3.5 text-[#F0A868]" />
                    Auditoria SEO/GEO
                  </button>
                  <button
                    type="button"
                    onClick={() => void openClientDestination("/", "cliente")}
                    className="px-3.5 py-2 rounded-full border border-[#D77E36]/50 bg-[#D77E36]/15 hover:bg-[#D77E36]/25 text-[12px] font-medium text-[#F0A868] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Visão Cliente (4)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void openClientDestination("/", "estrategica")}
                  className="btn-amber px-5 py-2.5 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
                >
                  <span>Abrir painel</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-[12px] border border-[#D77E36]/60 bg-[#D77E36]/15 px-4 py-3 text-[13px] text-[#F6BA85] flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#D77E36] shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* PASSO 1 — IDENTIDADE DO SITE & VERTICAL DE NEGÓCIO */}
              {step === 1 && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                    <div className="sm:col-span-7">
                      <label className="block text-[12px] font-medium text-sec mb-1.5">
                        Nome do Cliente / Projeto *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ex.: Calibratec"
                        className="input-dark w-full px-3.5 py-2.5 text-[13px]"
                      />
                    </div>

                    <div className="sm:col-span-5">
                      <label className="block text-[12px] font-medium text-sec mb-1.5">Tipo</label>
                      <div className="grid grid-cols-2 rounded-full glass-tile p-1">
                        {(
                          [
                            { id: "cliente", label: "Cliente" },
                            { id: "proprio", label: "Próprio" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSiteType(opt.id)}
                            className={`py-1.5 rounded-full text-[12px] font-medium cursor-pointer transition-colors ${
                              siteType === opt.id
                                ? "bg-[#234048] border border-[rgba(255,255,255,0.22)] text-[#F4F7F6]"
                                : "text-sec hover:text-[#F4F7F6]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="sm:col-span-12">
                      <label className="block text-[12px] font-medium text-sec mb-1.5">
                        Domínio / URL *
                      </label>
                      <div className="relative">
                        <Globe className="h-4 w-4 text-[#A8B5B3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={domain}
                          onChange={(e) => setDomain(e.target.value)}
                          placeholder="https://calibratec.net.br"
                          className="input-dark w-full pl-10 pr-3.5 py-2.5 text-[13px] font-mono-code"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-12">
                      <label className="block text-[12px] font-medium text-sec mb-1.5">
                        Vertical de Negócio *
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {VERTICAL_LIST.map((v) => {
                          const vId = v.id as BusinessVertical;
                          const selected = businessVertical === vId;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => setBusinessVertical(vId)}
                              className={`rounded-xl p-3 text-left border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                                selected
                                  ? "bg-[#234048] border-[#D77E36] text-[#F4F7F6]"
                                  : "glass-tile border-[rgba(255,255,255,0.12)] text-sec hover:text-[#F4F7F6]"
                              }`}
                            >
                              <div>
                                <div className="text-[12px] font-medium text-[#F4F7F6]">
                                  {v.label}
                                </div>
                                <div className="text-[11px] text-[#A8B5B3] mt-0.5 leading-snug">
                                  {v.description}
                                </div>
                              </div>
                              <div className="text-[10px] text-[#7FB8C9] leading-snug border-t border-white/10 pt-1.5">
                                Silos: {v.defaultSilos.map((s) => s.name).join(" · ")}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="sm:col-span-12">
                      <label className="block text-[12px] font-medium text-sec mb-1.5">
                        Termos de Marca{" "}
                        <span className="text-[#A8B5B3] font-normal">(opcional)</span>
                      </label>
                      <input
                        type="text"
                        value={brandTerms}
                        onChange={(e) => setBrandTerms(e.target.value)}
                        placeholder="Ex.: calibratec, cali bratec"
                        className="input-dark w-full px-3.5 py-2 text-[13px]"
                      />
                      <p className="text-[11px] text-[#A8B5B3] mt-1">
                        Separe por vírgula para classificar cliques com marca vs. sem marca no
                        Search Console.
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 flex items-center justify-end gap-3 border-t border-[rgba(255,255,255,0.08)]">
                    <button
                      type="button"
                      onClick={resetAndClose}
                      className="btn-secondary px-4 py-2 text-[13px] cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={goToStep2}
                      className="btn-amber px-5 py-2.5 text-[13px] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <span>Próximo: Propriedades (GA4 / GSC)</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </>
              )}

              {/* PASSO 2 — PROPRIEDADES (GA4, SEARCH CONSOLE & LOOKER) */}
              {step === 2 && (
                <>
                  <div className="solid-panel p-4 flex items-start gap-2.5 text-[12px] text-sec">
                    <PlugZap className="h-4 w-4 text-[#F0A868] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-[#F4F7F6] font-medium">
                        Conexão segura via Google OAuth 2.0
                      </strong>
                      <p className="mt-0.5 leading-relaxed">
                        Preencha os IDs abaixo agora (ou deixe em branco). Depois do cadastro, você
                        ou o próprio cliente poderá autorizar o acesso ao GA4 e Search Console com 1
                        clique em <strong className="text-[#F4F7F6]">/onboarding</strong>.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                    <div className="sm:col-span-6">
                      <label className="block text-[12px] font-medium text-sec mb-1.5">
                        GA4 Property ID (numérico){" "}
                        <span className="text-[#A8B5B3] font-normal">(opcional)</span>
                      </label>
                      <input
                        type="text"
                        value={ga4PropertyId}
                        onChange={(e) => setGa4PropertyId(e.target.value)}
                        placeholder="Ex.: 384920145"
                        className="input-dark w-full px-3.5 py-2 text-[13px] font-mono-code"
                      />
                      {ga4LooksLikeMeasurement ? (
                        <p className="text-[11px] text-[#F0A868] mt-1">
                          Use o ID numérico de ~9 dígitos aqui (coloque o G-... no campo ao lado).
                        </p>
                      ) : (
                        <p className="text-[11px] text-[#A8B5B3] mt-1">
                          Usado pela GA4 Data API para puxar eventos e sessões de IA.
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-6">
                      <label className="block text-[12px] font-medium text-sec mb-1.5">
                        GA4 Measurement ID{" "}
                        <span className="text-[#A8B5B3] font-normal">(opcional)</span>
                      </label>
                      <input
                        type="text"
                        value={ga4Id}
                        onChange={(e) => setGa4Id(e.target.value)}
                        placeholder="Ex.: G-XXXXXXXXXX"
                        className="input-dark w-full px-3.5 py-2 text-[13px] font-mono-code"
                      />
                      <p className="text-[11px] text-[#A8B5B3] mt-1">
                        Tag instalada no site para auditoria de disparo.
                      </p>
                    </div>

                    <div className="sm:col-span-12">
                      <label className="block text-[12px] font-medium text-sec mb-1.5">
                        Propriedade Search Console{" "}
                        <span className="text-[#A8B5B3] font-normal">(pré-preenchida)</span>
                      </label>
                      <input
                        type="text"
                        value={gscSiteUrl}
                        onChange={(e) => {
                          setGscTouched(true);
                          setGscSiteUrl(e.target.value);
                        }}
                        placeholder="https://calibratec.net.br/ ou sc-domain:calibratec.net.br"
                        className="input-dark w-full px-3.5 py-2 text-[13px] font-mono-code"
                      />
                    </div>

                    <div className="sm:col-span-12">
                      <label className="block text-[12px] font-medium text-sec mb-1.5">
                        URL de Embed Looker Studio{" "}
                        <span className="text-[#A8B5B3] font-normal">(opcional)</span>
                      </label>
                      <input
                        type="url"
                        value={lookerEmbedUrl}
                        onChange={(e) => setLookerEmbedUrl(e.target.value)}
                        placeholder="https://lookerstudio.google.com/embed/reporting/..."
                        className="input-dark w-full px-3.5 py-2 text-[13px] font-mono-code"
                      />
                    </div>
                  </div>

                  <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(255,255,255,0.08)]">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setStep(1);
                      }}
                      className="btn-secondary px-4 py-2 text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Voltar</span>
                    </button>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => goToStep3(true)}
                        className="btn-secondary px-4 py-2 text-[12px] cursor-pointer"
                      >
                        Pular e configurar depois
                      </button>
                      <button
                        type="button"
                        onClick={() => goToStep3(false)}
                        className="btn-amber px-5 py-2 text-[13px] inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span>Próximo: Automação</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* PASSO 3 — AUTOMAÇÃO & DISPARO */}
              {step === 3 && (
                <>
                  <div className="glass-tile rounded-xl p-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-sec">
                    <span>
                      Site: <strong className="text-[#F4F7F6]">{name}</strong> (
                      <code className="font-mono-code text-[#F0A868]">{domain}</code>)
                    </span>
                    <span>
                      Vertical:{" "}
                      <strong className="text-[#F4F7F6]">{selectedVerticalDef.label}</strong>
                    </span>
                    {ga4PropertyId.trim() && (
                      <span>
                        GA4 ID:{" "}
                        <code className="font-mono-code text-[#F4F7F6]">{ga4PropertyId}</code>
                      </span>
                    )}
                  </div>

                  <div className="solid-panel p-4 space-y-3">
                    <div className="text-[12px] font-medium uppercase tracking-wider text-[#A8B5B3]">
                      Ações automáticas no onboarding
                    </div>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={createDefaultSilos}
                        onChange={(e) => setCreateDefaultSilos(e.target.checked)}
                        className="mt-1 accent-[#D77E36]"
                      />
                      <span className="text-[13px]">
                        <strong className="text-[#F4F7F6] font-medium block">
                          Criar {selectedVerticalDef.defaultSilos.length} silos padrão da vertical{" "}
                          {selectedVerticalDef.label} + vocabulário controlado
                        </strong>
                        <span className="text-[12px] text-sec">
                          {selectedVerticalDef.defaultSilos.map((s) => s.name).join(", ")}.
                        </span>
                      </span>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={syncWp}
                        onChange={(e) => setSyncWp(e.target.checked)}
                        className="mt-1 accent-[#D77E36]"
                      />
                      <span className="text-[13px]">
                        <strong className="text-[#F4F7F6] font-medium block">
                          Sincronizar WordPress REST API (se disponível)
                        </strong>
                        <span className="text-[12px] text-sec">
                          Importa posts, categorias e tags de{" "}
                          <code className="font-mono-code">/wp-json/wp/v2</code>. Se não for WP,
                          segue normalmente.
                        </span>
                      </span>
                    </label>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={runAudit}
                        onChange={(e) => setRunAudit(e.target.checked)}
                        className="mt-1 accent-[#D77E36]"
                      />
                      <span className="text-[13px]">
                        <strong className="text-[#F4F7F6] font-medium block">
                          Executar auditoria inicial SEO/GEO v2 ({selectedVerticalDef.shortLabel})
                        </strong>
                        <span className="text-[12px] text-sec">
                          Audita robots.txt, llms.txt, sitemap, Home + até 8 páginas estratégicas e
                          calcula Score SEO, Score GEO e Score Conversão.
                        </span>
                      </span>
                    </label>
                  </div>

                  <div className="pt-3 flex items-center justify-between gap-3 border-t border-[rgba(255,255,255,0.08)]">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setStep(2);
                      }}
                      className="btn-secondary px-4 py-2 text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Voltar</span>
                    </button>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn-amber px-5 py-2.5 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Criar Cliente e Executar Onboarding</span>
                    </button>
                  </div>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
