"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  Layers,
  Linkedin,
  Plus,
  Sparkles,
} from "lucide-react";
import type { SiloRecord } from "@/lib/types";
import { siloAllowsFaq, type SiteCta } from "@/lib/site-ctas";
import {
  buildChannelDrafts,
  guessSiloFromText,
  type ChannelTab,
  type SitePalette,
  type VerticalContentTemplate,
} from "@/lib/verticals/content-template";
import { HelpTooltip } from "@/components/HelpTooltip";

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/** Pedido de pré-preenchimento vindo de uma pauta/ideia ("Gerar peças"). */
export interface GeneratorPrefill {
  /** Muda a cada clique, para o mesmo item poder ser reenviado. */
  nonce: number;
  tema: string;
  consulta: string;
  /** Silo escolhido na pauta; null = deixa o Gerador inferir. */
  siloId: string | null;
}

export function MultichannelGenerator({
  silos,
  ctas,
  contentTemplate,
  palette,
  postBase,
  initialTema,
  initialUrl,
  prefill,
  onSaveAsPauta,
}: {
  silos: SiloRecord[];
  ctas: SiteCta[];
  /** Voz da vertical do site ativo (src/lib/verticals/content/*). */
  contentTemplate: VerticalContentTemplate;
  /** Paleta do site ativo (vertical_config.palette); null = marcadores neutros. */
  palette: SitePalette | null;
  /** Prefixo real dos posts do site ("/" na Aline); null = não detectado. */
  postBase: string | null;
  initialTema: string;
  initialUrl: string;
  prefill: GeneratorPrefill | null;
  onSaveAsPauta: (payload: {
    title: string;
    silo_id: string | null;
    target_query: string;
    notes: string;
  }) => Promise<void>;
}) {
  const [tema, setTema] = useState(initialTema);
  const [consulta, setConsulta] = useState("");
  const [refUrl, setRefUrl] = useState(initialUrl);
  const [siloId, setSiloId] = useState<string>("");
  // true quando o silo foi escolhido por gente (select ou pauta): a inferência não sobrescreve.
  const [siloManual, setSiloManual] = useState(false);
  const [prefillSource, setPrefillSource] = useState<"gsc" | "pauta" | null>(initialTema ? "gsc" : null);
  const [ctaId, setCtaId] = useState<string>(ctas[0]?.id ?? "");
  // Sem escolha válida (ex.: CTA cadastrado depois de abrir a tela) → primeiro CTA do site.
  const selectedCta = useMemo(() => ctas.find((c) => c.id === ctaId) ?? ctas[0] ?? null, [ctas, ctaId]);
  const buildTemplates = (p: { tema: string; url: string; consulta: string; silo: SiloRecord | null; cta: SiteCta | null }) =>
    buildChannelDrafts({ ...p, template: contentTemplate, palette, postBase });
  const [activeTab, setActiveTab] = useState<ChannelTab>("blog");
  const [drafts, setDrafts] = useState<Record<ChannelTab, string>>(() =>
    buildTemplates({ tema: initialTema, url: initialUrl, consulta: "", silo: null, cta: ctas[0] ?? null })
  );
  const [copied, setCopied] = useState(false);
  const [savingPauta, setSavingPauta] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const temaInputRef = useRef<HTMLInputElement>(null);
  const sectionRef = useRef<HTMLElement>(null);

  // Oportunidade GSC (?tema=...&url=...): preenche e gera com o silo inferido.
  useEffect(() => {
    if (!initialTema && !initialUrl) return;
    if (initialTema) setTema(initialTema);
    if (initialUrl) setRefUrl(initialUrl);
    setPrefillSource("gsc");
    setSiloManual(false);
    const matched = guessSiloFromText(`${initialTema} ${initialUrl}`, silos);
    setSiloId(matched ? String(matched.id) : "");
    setDrafts(buildTemplates({ tema: initialTema, url: initialUrl, consulta: "", silo: matched, cta: selectedCta }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTema, initialUrl, silos.length]);

  // "Gerar peças" numa pauta/ideia: preenche, gera e rola até o Gerador (atrito A1).
  useEffect(() => {
    if (!prefill) return;
    const pautaSilo = prefill.siloId ? silos.find((s) => String(s.id) === prefill.siloId) ?? null : null;
    const silo = pautaSilo ?? guessSiloFromText(`${prefill.tema} ${prefill.consulta}`, silos);
    setTema(prefill.tema);
    setConsulta(prefill.consulta);
    setRefUrl("");
    setSiloId(silo ? String(silo.id) : "");
    setSiloManual(Boolean(pautaSilo));
    setPrefillSource("pauta");
    setActiveTab("blog");
    setDrafts(buildTemplates({ tema: prefill.tema, url: "", consulta: prefill.consulta, silo, cta: selectedCta }));
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    temaInputRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill?.nonce]);

  // Silo acompanha o tema digitado, sem sobrescrever escolha manual (atritos A2/B3).
  useEffect(() => {
    if (siloManual) return;
    const timer = setTimeout(() => {
      const matched = guessSiloFromText(`${tema} ${consulta} ${refUrl}`, silos);
      setSiloId(matched ? String(matched.id) : "");
    }, 300);
    return () => clearTimeout(timer);
  }, [tema, consulta, refUrl, silos, siloManual]);

  const selectedSilo = useMemo(
    () => silos.find((s) => String(s.id) === siloId) ?? null,
    [silos, siloId]
  );

  function handleRegenerate() {
    setDrafts(buildTemplates({ tema, url: refUrl, consulta, silo: selectedSilo, cta: selectedCta }));
  }

  async function handleCopy() {
    const content = drafts[activeTab];
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleSaveIdea() {
    if (!tema.trim()) return;
    setSavingPauta(true);
    setSavedNotice(false);
    try {
      await onSaveAsPauta({
        title: tema.trim(),
        silo_id: selectedSilo?.id ?? null,
        target_query: consulta.trim() || tema.trim(),
        notes: `Gerado a partir do Motor Multicanal · Ref: ${refUrl || "nova pauta"} · CTA: ${selectedCta?.label ?? "sem CTA cadastrado"}`,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSavingPauta(false);
    }
  }

  const activeText = drafts[activeTab];
  const wordCount = countWords(activeText);

  return (
    <section ref={sectionRef} id="motor-multicanal" aria-label="Gerador multicanal" className="space-y-5 scroll-mt-24">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="rf-label text-[#A8B5B3] mb-1.5">SEO + GEO + Social</p>
          <h2 className="text-[22px] font-normal text-[#F4F7F6]">Gerador multicanal</h2>
          <div className="h-px w-12 bg-[#D77E36] mt-2" />
          <p className="text-[13px] text-sec mt-2.5 max-w-[640px]">
            Transforme oportunidades do Search Console em estrutura pronta para Blog, LinkedIn Nativo e Carrossel respeitando regras de silo e schema.
          </p>
        </div>
        {prefillSource && (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-[12px] font-medium bg-[rgba(215,126,54,0.18)] text-[#F0A868] border border-[#D77E36]/40 self-start sm:self-auto">
            {prefillSource === "pauta" ? "Pré-preenchido pela pauta" : "Pré-preenchido via Oportunidade GSC"}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Briefing Form on Solid Panel */}
        <div className="lg:col-span-5 glass-2 p-6 flex flex-col gap-4">
          <h3 className="text-[15px] heading-tight text-[#F4F7F6]">
            Motor Multicanal — Briefing
          </h3>

          <div>
            <label
              htmlFor="brief-tema"
              className="block text-[12px] font-medium text-sec mb-1.5"
            >
              Tema / Palavra-chave (GSC)
            </label>
            <input
              ref={temaInputRef}
              id="brief-tema"
              type="text"
              value={tema}
              onChange={(e) => setTema(e.target.value)}
              placeholder={`Ex.: ${contentTemplate.defaultTema}`}
              className="input-dark w-full px-3 py-2 text-[13px]"
            />
          </div>

          <div>
            <label htmlFor="brief-consulta" className="block text-[12px] font-medium text-sec mb-1.5">
              Consulta-alvo (opcional)
            </label>
            <input
              id="brief-consulta"
              type="text"
              value={consulta}
              onChange={(e) => setConsulta(e.target.value)}
              placeholder="O que a pessoa digita no Google"
              className="input-dark w-full px-3 py-2 font-mono-code text-[12px]"
            />
          </div>

          <div>
            <label
              htmlFor="brief-url"
              className="block text-[12px] font-medium text-sec mb-1.5"
            >
              URL de referência (atualização ou linkagem)
            </label>
            <input
              id="brief-url"
              type="text"
              value={refUrl}
              onChange={(e) => setRefUrl(e.target.value)}
              placeholder={`${postBase ?? "/"}slug-do-artigo/`}
              className="input-dark w-full px-3 py-2 font-mono-code text-[12px]"
            />
          </div>

          <div>
            <div className="flex items-center gap-1.5 mb-1.5">
              <label htmlFor="brief-silo" className="block text-[12px] font-medium text-sec">
                Silo
              </label>
              <HelpTooltip helpKey="conteudo.gerador-silo" align="left" />
              {siloId && !siloManual && (
                <span className="text-[11px] text-[#7FB8C9]">sugerido pelo tema</span>
              )}
            </div>
            <select
              id="brief-silo"
              value={siloId}
              onChange={(e) => {
                setSiloId(e.target.value);
                // Voltar para "Selecionar silo..." devolve a escolha para a inferência.
                setSiloManual(e.target.value !== "");
              }}
              className="input-dark w-full px-3 py-2 text-[13px] cursor-pointer"
            >
              <option value="" className="bg-[#0F1B1F] text-[#F4F7F6]">
                Selecionar silo...
              </option>
              {silos.map((s) => (
                <option key={s.id} value={s.id} className="bg-[#0F1B1F] text-[#F4F7F6]">
                  {s.name} ({s.role === "trafego" ? "Tráfego" : "Autoridade"})
                </option>
              ))}
            </select>
            {selectedSilo && (
              <p className="text-[12px] text-sec mt-1.5">
                Regra de schema:{" "}
                <strong
                  className={
                    siloAllowsFaq(selectedSilo.schema_rule)
                      ? "font-medium text-[#F0A868]"
                      : "font-medium text-[#F4F7F6]"
                  }
                >
                  {selectedSilo.schema_rule}
                </strong>{" "}
                · Hub:{" "}
                <span className="font-mono-code text-[#F4F7F6]">
                  {selectedSilo.hub_url || "/"}
                </span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="brief-cta"
              className="block text-[12px] font-medium text-sec mb-1.5"
            >
              CTA Principal
            </label>
{ctas.length === 0 ? (
              <p
                id="brief-cta"
                role="alert"
                className="rounded-xl border border-[#D77E36]/40 bg-[#D77E36]/10 px-3 py-2 text-[12px] text-[#F0A868] flex items-center gap-2"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>Cadastre um CTA para este site (em “Silos e CTAs deste site”, acima).</span>
              </p>
            ) : (
              <select
                id="brief-cta"
                value={selectedCta?.id ?? ""}
                onChange={(e) => setCtaId(e.target.value)}
                className="input-dark w-full px-3 py-2 text-[13px] cursor-pointer"
              >
                {ctas.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#0F1B1F] text-[#F4F7F6]">
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 mt-auto">
            <button
              type="button"
              onClick={handleRegenerate}
              className="btn-amber h-10 px-4 text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer flex-1"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Gerar Estrutura</span>
            </button>
            <button
              type="button"
              disabled={savingPauta || !tema.trim()}
              onClick={() => void handleSaveIdea()}
              className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{savingPauta ? "Salvando..." : "Salvar em Ideias"}</span>
            </button>
          </div>

          {savedNotice && (
            <p className="text-[12px] text-[#7FB8C9] font-medium">
              Salvo na Caixa de Ideias abaixo (sem data = ideia).
            </p>
          )}
        </div>

        {/* Right: Tabbed Markdown Editor on Solid Panel */}
        <div className="lg:col-span-7 solid-panel p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(255,255,255,0.08)] pb-3">
            <div role="tablist" aria-label="Canais" className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-full glass-tile">
              {(
                [
                  { id: "blog", label: "Blog SEO+GEO", icon: FileText },
                  { id: "linkedin", label: "LinkedIn Nativo", icon: Linkedin },
                  { id: "carrossel", label: "Carrossel", icon: Layers },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(t.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium cursor-pointer transition-all duration-150 ${
                      active
                        ? "bg-[#234048] border border-[rgba(255,255,255,0.22)] text-[#F4F7F6]"
                        : "border border-transparent text-sec hover:text-[#F4F7F6]"
                    }`}
                  >
                    <Icon
                      className="h-3.5 w-3.5"
                      strokeWidth={1.5}
                      color={active ? "#D77E36" : "currentColor"}
                    />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[12px] text-sec tabular-nums">
                {wordCount} palavras · {activeText.length} caracteres
              </span>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="btn-secondary shrink-0 px-3.5 py-1.5 text-[12px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#7FB8C9]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? "Copiado!" : "Copiar Markdown"}</span>
              </button>
            </div>
          </div>

          <textarea
            rows={17}
            aria-label="Editor Markdown"
            value={activeText}
            onChange={(e) =>
              setDrafts((prev) => ({
                ...prev,
                [activeTab]: e.target.value,
              }))
            }
            className="w-full flex-1 rounded-xl bg-[#0F1B1F] border border-[rgba(255,255,255,0.08)] font-mono-code text-[12px] text-[#F4F7F6] p-4 leading-relaxed focus:outline-none focus:border-[#3E7788]"
          />
        </div>
      </div>
    </section>
  );
}
