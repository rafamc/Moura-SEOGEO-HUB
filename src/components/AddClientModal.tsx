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
  Lock,
  PlugZap,
  Plus,
  ShieldAlert,
  X,
} from "lucide-react";
import { useAppContext } from "./AppProvider";
import LightBox, { PHOTO_BY_SCREEN } from "./LightBox";
import type { BusinessVertical, OnboardResponse } from "@/lib/types";
import { getVerticalDefinition, VERTICAL_LIST } from "@/lib/verticals/registry";
import { HelpTooltip } from "./HelpTooltip";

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

  const STEPS = [
    { id: 1 as const, num: "01", title: "Identidade & vertical" },
    { id: 2 as const, num: "02", title: "Propriedades (GA4 / GSC)" },
    { id: 3 as const, num: "03", title: "Automação & disparo" },
  ];

  function goToStepFromTimeline(id: WizardStep) {
    if (result || submitting) return;
    if (id === 1) {
      setError(null);
      setStep(1);
    } else if (id === 2) {
      goToStep2();
    } else if (name.trim() && domain.trim()) {
      goToStep3(false);
    }
  }

  const currentStep = STEPS.find((s) => s.id === step) ?? STEPS[0];
  const lockedSteps = result ? [] : STEPS.filter((s) => s.id > step);
  const labelCls = "block rf-label text-sec mb-2";
  const optionalCls = "normal-case tracking-normal font-normal text-on-surface-variant/80";

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-surface/85 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Adicionar um site ao Hub"
    >
      <div className="w-full max-w-[1180px] mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6 text-on-surface">
        {/* FAIXA 1 — Box de Luz com o cabeçalho da tela */}
        <LightBox
          photo={PHOTO_BY_SCREEN.novoSite}
          alt="Reunião de diagnóstico com o cliente"
          className="min-h-[200px]"
          priority
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="rf-label text-on-surface/80">Novo site</p>
              <h1 className="rf-display text-on-surface mt-2">
                {result ? `Onboarding concluído — ${result.site.name}` : <>Adicionar um site ao <em className="accent-word">Hub</em></>}
              </h1>
              <p className="text-[15px] text-on-surface/85 mt-2">
                {result
                  ? `${result.site.slug} pronto para monitoramento`
                  : "Três etapas, uns 5 minutos"}
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={resetAndClose}
              aria-label="Fechar"
              className="p-2 rounded-full bg-surface/60 border border-white/15 text-on-surface/80 hover:text-on-surface hover:border-white/30 cursor-pointer disabled:opacity-40 shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </LightBox>

        {/* FAIXA 2 — 4 (Vidro 2.0) + 8 (painel sólido) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="glass-2 lg:col-span-4 lg:sticky lg:top-6 p-6 flex flex-col gap-6">
            <div>
              <h2 className="text-[20px] heading-tight text-on-surface">Etapas do cadastro</h2>
              <div className="h-px w-12 bg-accent mt-2 mb-5" aria-hidden="true" />
              <div className="relative pl-1 flex flex-col gap-5">
                <div className="absolute left-[19px] top-4 bottom-4 w-px bg-white/15" aria-hidden="true" />
                {STEPS.map((s) => {
                  const isDone = Boolean(result) || step > s.id;
                  const isCurrent = !result && step === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => goToStepFromTimeline(s.id)}
                      disabled={Boolean(result) || submitting}
                      className="relative flex items-center gap-3.5 text-left cursor-pointer disabled:cursor-default"
                    >
                      <span
                        className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-medium shrink-0 tabular-nums ${
                          isDone
                            ? "bg-accent text-on-accent"
                            : isCurrent
                              ? "bg-primary border border-positive/60 text-on-surface"
                              : "bg-surface-deep border border-white/20 text-on-surface/70"
                        }`}
                      >
                        {isDone ? <Check className="h-4 w-4" /> : s.num}
                      </span>
                      <span>
                        <span className={`block text-[15px] ${isCurrent ? "font-medium text-on-surface" : "text-on-surface/70"}`}>
                          {s.title}
                        </span>
                        {isCurrent && (
                          <span className="inline-flex items-center rounded-full bg-surface-deep/80 border border-positive/40 px-2 py-0.5 text-[11px] text-positive mt-1">
                            {submitting ? "Executando…" : "Etapa atual"}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-5 border-t border-white/10">
              <div className="rf-label text-on-surface/75 mb-3">Resumo vivo</div>
              <dl className="flex flex-col gap-2.5 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-on-surface/70">Site</dt>
                  <dd className="text-on-surface font-medium truncate">{name.trim() || "—"}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-on-surface/70">Domínio</dt>
                  <dd className="font-mono-code text-[12px] text-on-surface truncate">{domain.trim() || "—"}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-on-surface/70">Tipo</dt>
                  <dd className="text-on-surface">{siteType === "cliente" ? "Cliente" : "Próprio"}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-on-surface/70">Vertical</dt>
                  <dd className="inline-flex items-center rounded-full bg-surface-deep/80 border border-accent-text/30 px-2.5 py-0.5 text-[11px] text-accent-text truncate">
                    {selectedVerticalDef.shortLabel}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-on-surface/70">GA4</dt>
                  <dd className="font-mono-code text-[12px] text-on-surface truncate">{ga4PropertyId.trim() || "—"}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-on-surface/70">Search Console</dt>
                  <dd className="font-mono-code text-[12px] text-on-surface truncate">{gscSiteUrl.trim() || "—"}</dd>
                </div>
              </dl>
            </div>
          </aside>

          <article className="solid-panel lg:col-span-8 p-6 sm:p-7 flex flex-col gap-6">
            <div>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[20px] heading-tight text-on-surface">
                  {result
                    ? "Resumo do onboarding"
                    : submitting
                      ? `Configurando ${name || domain}…`
                      : `${currentStep.num} · ${currentStep.title}`}
                </h2>
                {!result && !submitting && (
                  <span className="inline-flex items-center rounded-full bg-primary/70 border border-positive/40 px-3 py-0.5 text-[11px] text-positive whitespace-nowrap">
                    Etapa {step} de 3
                  </span>
                )}
              </div>
              <div className="h-px w-12 bg-accent mt-2" aria-hidden="true" />
            </div>

            {submitting ? (
              <div className="space-y-2.5">
                <p className="text-[13px] text-sec">
                  Criando o projeto no Supabase, inicializando o checklist de integrações e
                  executando as validações iniciais.
                </p>
                <div className="solid-deep px-4 py-3 flex items-center gap-3 text-[13px]">
                  <Loader2 className="h-4 w-4 text-accent animate-spin shrink-0" />
                  <div>
                    <div className="font-medium">1. Cadastro, silos &amp; checklist de integrações</div>
                    <div className="text-[12px] text-on-surface-variant">
                      Normalizando domínio, vertical de negócio, regex de marca e silos padrão.
                    </div>
                  </div>
                </div>
                {syncWp && (
                  <div className="solid-deep px-4 py-3 flex items-center gap-3 text-[13px]">
                    <Loader2 className="h-4 w-4 text-outline animate-spin shrink-0" />
                    <div>
                      <div className="font-medium">2. WordPress REST API (wp-json/wp/v2)</div>
                      <div className="text-[12px] text-on-surface-variant">Detectando posts, categorias e tags publicadas.</div>
                    </div>
                  </div>
                )}
                {runAudit && (
                  <div className="solid-deep px-4 py-3 flex items-center gap-3 text-[13px]">
                    <Loader2 className="h-4 w-4 text-outline animate-spin shrink-0" />
                    <div>
                      <div className="font-medium">3. Auditoria ao vivo SEO/GEO</div>
                      <div className="text-[12px] text-on-surface-variant">
                        Checando robots.txt, llms.txt, sitemap, Home e posts recentes.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : result ? (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                  <div className="solid-deep p-4">
                    <div className="rf-label text-on-surface-variant">WordPress</div>
                    <div className="text-[15px] font-medium mt-2">
                      {result.summary.wpDetected ? "Detectado" : "Não detectado"}
                    </div>
                  </div>
                  <div className="solid-deep p-4">
                    <div className="rf-label text-on-surface-variant">Posts WP</div>
                    <div className="text-[28px] font-light mt-1">{result.summary.postsSynced}</div>
                  </div>
                  <div className="solid-deep p-4">
                    <div className="rf-label text-on-surface-variant">Achados SEO</div>
                    <div className="text-[28px] font-light text-accent-text mt-1">{result.summary.findingsCreated}</div>
                  </div>
                  <div className="solid-deep p-4">
                    <div className="rf-label text-on-surface-variant">SEO · GEO · Conv</div>
                    <div className="text-[15px] font-medium text-positive mt-2">
                      {result.summary.scores
                        ? `${result.summary.scores.seo ?? "—"} · ${result.summary.scores.geo ?? "—"} · ${result.summary.scores.conversao ?? "—"}`
                        : "Pendente"}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="rf-label text-on-surface-variant">Etapas executadas</h3>
                  {result.steps.map((s) => (
                    <div
                      key={s.step}
                      className={`rounded-[14px] px-4 py-3 border text-[13px] flex items-start gap-2.5 ${
                        s.status === "ok"
                          ? "bg-positive/10 border-positive/25"
                          : s.status === "skipped"
                            ? "solid-deep text-sec"
                            : "bg-accent/12 border-accent/35"
                      }`}
                    >
                      {s.status === "ok" ? (
                        <CheckCircle2 className="h-4 w-4 text-positive shrink-0 mt-0.5" />
                      ) : s.status === "skipped" ? (
                        <Info className="h-4 w-4 text-on-surface-variant shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-accent-text shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-medium text-on-surface">{s.step}</div>
                        <div className="text-[12px] text-sec mt-0.5">{s.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-5 border-t border-white/[.08] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void openClientDestination("/onboarding")}
                      className="btn-secondary px-4 py-2 text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <PlugZap className="h-3.5 w-3.5 text-accent-text" />
                      Conectar Google
                    </button>
                    <button
                      type="button"
                      onClick={() => void openClientDestination("/auditoria")}
                      className="btn-secondary px-4 py-2 text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ShieldAlert className="h-3.5 w-3.5 text-accent-text" />
                      Auditoria SEO/GEO
                    </button>
                    <button
                      type="button"
                      onClick={() => void openClientDestination("/", "cliente")}
                      className="btn-secondary px-4 py-2 text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5 text-accent-text" />
                      Visão Cliente (4)
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => void openClientDestination("/", "estrategica")}
                    className="group btn-amber px-6 py-2.5 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
                  >
                    <span>Abrir painel</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-6">
                {error && (
                  <div className="rounded-[12px] border border-accent/60 bg-accent/15 px-4 py-3 text-[13px] text-accent-text-hover flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {step === 1 && (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label htmlFor="site-name" className={labelCls}>Nome do site *</label>
                        <input
                          id="site-name"
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Ex.: Calibratec"
                          className="input-dark w-full px-3.5 py-2.5 text-[14px]"
                        />
                      </div>
                      <div>
                        <label htmlFor="site-domain" className={labelCls}>Domínio / URL *</label>
                        <div className="relative">
                          <Globe className="h-4 w-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="site-domain"
                            type="text"
                            required
                            value={domain}
                            onChange={(e) => setDomain(e.target.value)}
                            placeholder="https://calibratec.net.br"
                            className="input-dark w-full pl-10 pr-3.5 py-2.5 text-[13px] font-mono-code"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <span className={labelCls}>Tipo</span>
                      <div role="radiogroup" aria-label="Tipo de site" className="inline-flex items-center rounded-full bg-surface-deep border border-white/[.08] p-1">
                        {(
                          [
                            { id: "cliente", label: "Cliente" },
                            { id: "proprio", label: "Próprio" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={siteType === opt.id}
                            onClick={() => setSiteType(opt.id)}
                            className={`rounded-full px-5 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                              siteType === opt.id
                                ? "bg-primary border-white/20 text-on-surface"
                                : "border-transparent text-sec hover:text-on-surface"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className={labelCls}>
                        Vertical * <HelpTooltip helpKey="onboarding.vertical" />
                      </span>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {VERTICAL_LIST.map((v) => {
                          const vId = v.id as BusinessVertical;
                          const active = businessVertical === vId;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              aria-pressed={active}
                              title={v.description}
                              onClick={() => setBusinessVertical(vId)}
                              className={`rounded-full px-4 py-1.5 text-[13px] whitespace-nowrap transition-colors cursor-pointer border ${
                                active
                                  ? "bg-primary border-positive/50 font-medium text-on-surface"
                                  : "bg-surface-deep border-white/15 text-sec hover:text-on-surface"
                              }`}
                            >
                              {v.label}
                            </button>
                          );
                        })}
                      </div>
                      <div className="solid-deep mt-3 px-4 py-3 text-[12px] leading-relaxed">
                        <p className="text-on-surface/85">{selectedVerticalDef.description}</p>
                        <p className="text-positive mt-1">
                          Silos: {selectedVerticalDef.defaultSilos.map((s) => s.name).join(" · ")}
                        </p>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="brand-terms" className={labelCls}>
                        Termos de marca <span className={optionalCls}>(opcional)</span>
                      </label>
                      <input
                        id="brand-terms"
                        type="text"
                        value={brandTerms}
                        onChange={(e) => setBrandTerms(e.target.value)}
                        placeholder="Ex.: calibratec, cali bratec"
                        className="input-dark w-full px-3.5 py-2.5 text-[13px] font-mono-code"
                      />
                      <p className="text-[12px] text-on-surface-variant mt-1.5">
                        Separe por vírgula para classificar cliques com marca vs. sem marca no Search Console.
                      </p>
                    </div>

                    <div className="pt-5 border-t border-white/[.08] flex flex-wrap items-center justify-between gap-4">
                      <button type="button" onClick={resetAndClose} className="btn-secondary px-5 py-2.5 text-[13px] cursor-pointer">
                        Cancelar
                      </button>
                      <button type="button" onClick={goToStep2} className="group btn-amber px-6 py-2.5 text-[13px] inline-flex items-center gap-2 cursor-pointer">
                        <span>Continuar para propriedades</span>
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </button>
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
                    <div className="solid-deep p-4 flex items-start gap-2.5 text-[12px] text-sec">
                      <PlugZap className="h-4 w-4 text-accent-text shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-on-surface font-medium">Conexão segura via Google OAuth 2.0</strong>
                        <p className="mt-0.5 leading-relaxed">
                          Preencha os IDs agora (ou deixe em branco). Depois do cadastro, você ou o cliente
                          autoriza GA4 e Search Console com 1 clique em{" "}
                          <strong className="text-on-surface">/onboarding</strong>.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label htmlFor="ga4-prop" className={labelCls}>
                          GA4 Property ID <span className={optionalCls}>(opcional)</span>
                        </label>
                        <input
                          id="ga4-prop"
                          type="text"
                          value={ga4PropertyId}
                          onChange={(e) => setGa4PropertyId(e.target.value)}
                          placeholder="Ex.: 384920145"
                          className="input-dark w-full px-3.5 py-2.5 text-[13px] font-mono-code"
                        />
                        <p className={`text-[12px] mt-1.5 ${ga4LooksLikeMeasurement ? "text-accent-text" : "text-on-surface-variant"}`}>
                          {ga4LooksLikeMeasurement
                            ? "Use o ID numérico de ~9 dígitos aqui (coloque o G-... no campo ao lado)."
                            : "Usado pela GA4 Data API para puxar eventos e sessões de IA."}
                        </p>
                      </div>
                      <div>
                        <label htmlFor="ga4-mid" className={labelCls}>
                          GA4 Measurement ID <span className={optionalCls}>(opcional)</span>
                        </label>
                        <input
                          id="ga4-mid"
                          type="text"
                          value={ga4Id}
                          onChange={(e) => setGa4Id(e.target.value)}
                          placeholder="Ex.: G-XXXXXXXXXX"
                          className="input-dark w-full px-3.5 py-2.5 text-[13px] font-mono-code"
                        />
                        <p className="text-[12px] text-on-surface-variant mt-1.5">Tag instalada no site para auditoria de disparo.</p>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="gsc-url" className={labelCls}>
                        Propriedade Search Console <span className={optionalCls}>(pré-preenchida)</span>
                      </label>
                      <input
                        id="gsc-url"
                        type="text"
                        value={gscSiteUrl}
                        onChange={(e) => {
                          setGscTouched(true);
                          setGscSiteUrl(e.target.value);
                        }}
                        placeholder="https://calibratec.net.br/ ou sc-domain:calibratec.net.br"
                        className="input-dark w-full px-3.5 py-2.5 text-[13px] font-mono-code"
                      />
                    </div>

                    <div>
                      <label htmlFor="looker-url" className={labelCls}>
                        URL de embed Looker Studio <span className={optionalCls}>(opcional)</span>
                      </label>
                      <input
                        id="looker-url"
                        type="url"
                        value={lookerEmbedUrl}
                        onChange={(e) => setLookerEmbedUrl(e.target.value)}
                        placeholder="https://lookerstudio.google.com/embed/reporting/..."
                        className="input-dark w-full px-3.5 py-2.5 text-[13px] font-mono-code"
                      />
                    </div>

                    <div className="pt-5 border-t border-white/[.08] flex flex-wrap items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setStep(1);
                        }}
                        className="btn-secondary px-5 py-2.5 text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Voltar</span>
                      </button>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button type="button" onClick={() => goToStep3(true)} className="btn-secondary px-5 py-2.5 text-[13px] cursor-pointer">
                          Pular e configurar depois
                        </button>
                        <button type="button" onClick={() => goToStep3(false)} className="group btn-amber px-6 py-2.5 text-[13px] inline-flex items-center gap-2 cursor-pointer">
                          <span>Continuar para automação</span>
                          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {step === 3 && (
                  <>
                    <div className="solid-deep p-4 space-y-4">
                      <div className="rf-label text-on-surface-variant">Ações automáticas no onboarding</div>
                      {[
                        {
                          checked: createDefaultSilos,
                          set: setCreateDefaultSilos,
                          title: `Criar ${selectedVerticalDef.defaultSilos.length} silos padrão da vertical ${selectedVerticalDef.label} + vocabulário controlado`,
                          detail: `${selectedVerticalDef.defaultSilos.map((s) => s.name).join(", ")}.`,
                        },
                        {
                          checked: syncWp,
                          set: setSyncWp,
                          title: "Sincronizar WordPress REST API (se disponível)",
                          detail: "Importa posts, categorias e tags de /wp-json/wp/v2. Se não for WP, segue normalmente.",
                        },
                        {
                          checked: runAudit,
                          set: setRunAudit,
                          title: `Executar auditoria inicial SEO/GEO v2 (${selectedVerticalDef.shortLabel})`,
                          detail: "Audita robots.txt, llms.txt, sitemap, Home + até 8 páginas estratégicas e calcula Score SEO, GEO e Conversão.",
                        },
                      ].map((opt) => (
                        <label key={opt.title} className="flex items-start gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={opt.checked}
                            onChange={(e) => opt.set(e.target.checked)}
                            className="mt-1 accent-accent"
                          />
                          <span className="text-[13px]">
                            <strong className="text-on-surface font-medium block">{opt.title}</strong>
                            <span className="text-[12px] text-sec">{opt.detail}</span>
                          </span>
                        </label>
                      ))}
                    </div>

                    <div className="pt-5 border-t border-white/[.08] flex flex-wrap items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setStep(2);
                        }}
                        className="btn-secondary px-5 py-2.5 text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Voltar</span>
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="btn-amber px-6 py-2.5 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Criar site e executar onboarding</span>
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}
          </article>
        </section>

        {/* FAIXA 3 — etapas ainda bloqueadas */}
        {lockedSteps.length > 0 && !submitting && (
          <section className={`grid grid-cols-1 gap-6 ${lockedSteps.length > 1 ? "md:grid-cols-2" : ""}`}>
            {lockedSteps.map((s) => (
              <div
                key={s.id}
                className="rounded-[14px] border border-dashed border-white/15 bg-surface/60 px-6 py-5 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-[15px] text-sec">
                    {s.num} · {s.title}
                  </div>
                  <div className="text-[13px] text-sec/75 mt-0.5">
                    Disponível após concluir a etapa {String(s.id - 1).padStart(2, "0")}
                  </div>
                </div>
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-white/15 bg-surface-deep text-sec shrink-0" aria-hidden="true">
                  <Lock className="h-4 w-4" />
                </span>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
