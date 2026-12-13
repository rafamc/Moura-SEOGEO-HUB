"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  FileText,
  Layers,
  Linkedin,
  Plus,
  Sparkles,
} from "lucide-react";
import type { SiloRecord } from "@/lib/types";

type ChannelTab = "blog" | "linkedin" | "carrossel";
type CtaOption = "whatsapp" | "orcamento" | "diagnostico";

const CTA_META: Record<CtaOption, { label: string; url: string; copy: string }> = {
  whatsapp: {
    label: "WhatsApp direto (+55 35 99118-7710)",
    url: "https://wa.me/5535991187710",
    copy: "Se você quiser olhar o seu site comigo em 30 minutos para identificar o que está travando resultado, me chama no WhatsApp.",
  },
  orcamento: {
    label: "Formulário de Orçamento (/contato/orcamento/)",
    url: "https://rafaelmoura.net/contato/orcamento/",
    copy: "Quer um orçamento direto ao ponto, com escopo claro e sem surpresa? Preencha o formulário em rafaelmoura.net/contato/orcamento/.",
  },
  diagnostico: {
    label: "Diagnóstico de Site Grátis (/diagnostico-de-site-gratis/)",
    url: "https://rafaelmoura.net/diagnostico-de-site-gratis/",
    copy: "Antes de investir em layout ou tráfego, rode seu domínio no Diagnóstico de Site Grátis em rafaelmoura.net/diagnostico-de-site-gratis/ (sem pedir e-mail).",
  },
};

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function buildTemplates(params: {
  tema: string;
  url: string;
  silo: SiloRecord | null;
  cta: CtaOption;
}): Record<ChannelTab, string> {
  const tema = params.tema.trim() || "Como estruturar um site profissional que gera contatos reais";
  const url = params.url.trim() || "/blog/";
  const siloName = params.silo?.name || "Criação de Sites";
  const siloSlug = params.silo?.slug || "criacao-de-sites";
  const hubUrl = params.silo?.hub_url || "/como-posso-te-ajudar/";
  const allowFaqSchema = siloSlug === "preco";
  const ctaInfo = CTA_META[params.cta];

  const slugSuggestion = tema
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const blog = `# ${tema}

> **Metadados editoriais (uso interno — NÃO colar em JSON-LD):**
> - Silo: **${siloName}** (${params.silo?.role === "autoridade" ? "Autoridade" : "Tráfego"})
> - URL de referência / atualização: \`${url}\`
> - Slug sugerido (se artigo novo): \`/blog/${slugSuggestion}/\`
> - Link interno obrigatório para o hub do silo: \`${hubUrl}\`
> - Regra de Schema: **${allowFaqSchema ? "BlogPosting + FAQPage separado em 2 tags <script type='application/ld+json'> válidas (silo Preço)" : "Apenas BlogPosting válido (sem FAQPage neste silo)"}**
> - CTA principal: ${ctaInfo.label}

## Resposta direta (AEO / GEO — primeiros 60 a 90 palavras)

Escreva aqui a resposta objetiva para "${tema}" logo no primeiro parágrafo, sem rodeios. Diga o critério prático, o que realmente muda o resultado na ponta e qual erro mais comum faz empresas perderem tempo ou orçamento.

## O que quase ninguém olha antes de decidir

- **Ponto 1 — Contexto técnico real:** explique o que você vê na prática em auditorias de sites WordPress e projetos B2B.
- **Ponto 2 — Custo oculto ou gargalo de conversão:** mostre onde o visitante trava (velocidade, clareza da oferta, formulário, ausência de prova).
- **Ponto 3 — Critério de decisão sênior:** dê uma régua clara para o leitor avaliar fornecedores ou o próprio site.

## Comparativo objetivo

| Cenário | O que funciona bem | Onde costuma quebrar |
| :--- | :--- | :--- |
| Operação improvisada | Coloca algo no ar rápido | Falta base técnica, SEO e manutenção contínua |
| Projeto sob medida com diagnóstico | Arquitetura alinhada ao funil real | Exige briefing bem entregue antes do layout |

## Checklist prático antes de agir

- [ ] Conferir se a página principal responde o que a empresa faz em menos de 5 segundos.
- [ ] Validar se o botão de WhatsApp e os formulários disparam eventos reais no GA4.
- [ ] Revisar se há link interno claro ligando este conteúdo a \`${hubUrl}\`.
- [ ] Garantir \`mainEntityOfPage\` com o prefixo \`/blog/\` e zero texto solto dentro de \`application/ld+json\`.

${
  allowFaqSchema
    ? `## Perguntas frequentes (Elegível para FAQPage — Silo Preço)

### 1. O que mais altera o investimento em relação a "${tema}"?
Responda de forma direta com faixas transparentes e variáveis reais de escopo (páginas, integrações, conteúdo e manutenção).

### 2. Vale começar menor e evoluir por fases?
Explique quando faz sentido lançar enxuto mantendo base sólida em WordPress para escalar sem retrabalho.
`
    : `## Erros práticos para evitar (sem bloco FAQPage neste silo)

Feche conectando o tema à experiência real de campo (25 anos em UX/UI e desenvolvimento web), sem promessas genéricas.
`
}
## Próximo passo

${ctaInfo.copy}
- Link oficial: ${ctaInfo.url}
`;

  const linkedin = `Muita empresa pesquisa "${tema}" achando que o problema é só visual.

Na prática, quando abro o site para auditar, o gargalo quase sempre está antes do layout:

1. A página não responde nos primeiros segundos para quem é o serviço.
2. O conteúdo tenta falar de tudo e não conduz para uma ação clara.
3. Ninguém conferiu se o WhatsApp ou o formulário estão medindo contatos de verdade no GA4.

${url !== "/blog/" ? `Revisei esse ponto em detalhe no material de referência (${url}) para o silo ${siloName}.` : `Organizei um guia direto sobre isso no silo ${siloName}.`}

A regra que uso há 25 anos fazendo sites: clareza + base técnica limpa convertem mais do que efeito visual.

Se quiser olhar o seu caso sem compromisso:
${ctaInfo.copy}
${ctaInfo.url}`;

  const carrossel = `# Carrossel Editorial (7 Slides — Paleta #234048 / #D77E36 / #0F1B1F)

**Tema:** ${tema}
**Silo:** ${siloName} · **Referência:** \`${url}\`

---

### Slide 1 — Capa (Fundo Mar Fundo #234048 · Título em Geist 500)
**Headline:** ${tema}
**Subtítulo:** O que quase ninguém confere antes de gastar tempo e dinheiro no site.

### Slide 2 — O erro mais comum (Fundo Teal Profundo #0F1B1F)
**Título:** Começar pelo visual antes da estrutura
**Texto:** Um site bonito com arquitetura confusa ou sem rastreamento real só mascara o problema — não resolve geração de contatos.

### Slide 3 — Ponto de atenção #1 (Destaque Âmbar #D77E36)
**Título:** Resposta direta nos primeiros segundos
**Texto:** O visitante (e as buscas por IA) precisam entender exatamente o que você faz, para quem e qual o próximo passo.

### Slide 4 — Ponto de atenção #2
**Título:** Base técnica limpa
**Texto:** URLs coerentes, H1 único, JSON-LD válido e carregamento rápido evitam desperdício de tráfego orgânico.

### Slide 5 — Ponto de atenção #3
**Título:** Medição confiável de contatos
**Texto:** Sem confirmar \`clique_whatsapp\` e formulários no GA4, você decide no escuro quais páginas trazem negócio.

### Slide 6 — Checklist rápido
- Oferta clara acima da dobra
- Link interno para \`${hubUrl}\`
- CTA coerente com o momento do leitor
- Rotina de revisão contínua

### Slide 7 — Fechamento & CTA (Fundo Mar Fundo #234048 · Botão Âmbar #D77E36)
**Título:** Quer ver o que está travando o seu site hoje?
**CTA:** ${ctaInfo.copy}
**Link:** ${ctaInfo.url}`;

  return { blog, linkedin, carrossel };
}

export function MultichannelGenerator({
  silos,
  initialTema,
  initialUrl,
  onSaveAsPauta,
}: {
  silos: SiloRecord[];
  initialTema: string;
  initialUrl: string;
  onSaveAsPauta: (payload: {
    title: string;
    silo_id: string | null;
    target_query: string;
    notes: string;
  }) => Promise<void>;
}) {
  const [tema, setTema] = useState(initialTema);
  const [refUrl, setRefUrl] = useState(initialUrl);
  const [siloId, setSiloId] = useState<string>("");
  const [cta, setCta] = useState<CtaOption>("diagnostico");
  const [activeTab, setActiveTab] = useState<ChannelTab>("blog");
  const [drafts, setDrafts] = useState<Record<ChannelTab, string>>(() =>
    buildTemplates({ tema: initialTema, url: initialUrl, silo: null, cta: "diagnostico" })
  );
  const [copied, setCopied] = useState(false);
  const [savingPauta, setSavingPauta] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync incoming query params (?tema=...&url=...) and infer best silo
  useEffect(() => {
    if (initialTema) setTema(initialTema);
    if (initialUrl) setRefUrl(initialUrl);

    if (silos.length > 0) {
      const hay = `${initialTema} ${initialUrl}`.toLowerCase();
      let matched: SiloRecord | undefined;
      if (/preco|custa|orcamento|valor/.test(hay)) matched = silos.find((s) => s.slug === "preco");
      else if (/manutencao|malware|backup|velocidade|lento/.test(hay))
        matched = silos.find((s) => s.slug === "manutencao");
      else if (/seo|google|maps|avaliac/.test(hay))
        matched = silos.find((s) => s.slug === "seo-e-google");
      else if (/varginha|itajuba|pouso|sul-de-minas|florianopolis/.test(hay))
        matched = silos.find((s) => s.slug === "local");
      else if (/ux|microcopy|formulario|usabilidade|arquitetura/.test(hay))
        matched = silos.find((s) => s.slug === "negocios-e-ux");
      else matched = silos.find((s) => s.slug === "criacao-de-sites") ?? silos[0];

      if (matched) {
        setSiloId(String(matched.id));
        setDrafts(
          buildTemplates({
            tema: initialTema || tema,
            url: initialUrl || refUrl,
            silo: matched,
            cta,
          })
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTema, initialUrl, silos.length]);

  const selectedSilo = useMemo(
    () => silos.find((s) => String(s.id) === siloId) ?? null,
    [silos, siloId]
  );

  function handleRegenerate() {
    setDrafts(buildTemplates({ tema, url: refUrl, silo: selectedSilo, cta }));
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
        target_query: tema.trim(),
        notes: `Gerado a partir do Motor Multicanal · Ref: ${refUrl || "nova pauta"} · CTA: ${CTA_META[cta].label}`,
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
    <section id="motor-multicanal" aria-label="Motor Multicanal" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-5 w-5 text-[#D77E36] shrink-0" strokeWidth={1.5} />
          <div>
            <h2 className="text-[18px] leading-[24px] heading-tight text-[#F4F7F6]">
              Motor Multicanal (SEO + GEO + Social)
            </h2>
            <p className="text-[13px] text-sec">
              Transforme oportunidades do Search Console em estrutura pronta para Blog, LinkedIn Nativo e Carrossel respeitando regras de silo e schema.
            </p>
          </div>
        </div>
        {initialTema && (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-[12px] font-medium bg-[rgba(215,126,54,0.18)] text-[#F0A868] border border-[#D77E36]/40 self-start sm:self-auto">
            Pré-preenchido via Oportunidade GSC
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Briefing Form on Solid Panel */}
        <div className="lg:col-span-5 solid-panel p-6 flex flex-col gap-4">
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
              id="brief-tema"
              type="text"
              value={tema}
              onChange={(e) => setTema(e.target.value)}
              placeholder="Ex.: quanto custa manter um site wordpress"
              className="input-dark w-full px-3 py-2 text-[13px]"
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
              placeholder="/blog/quanto-custa-criar-site/"
              className="input-dark w-full px-3 py-2 font-mono-code text-[12px]"
            />
          </div>

          <div>
            <label
              htmlFor="brief-silo"
              className="block text-[12px] font-medium text-sec mb-1.5"
            >
              Silo
            </label>
            <select
              id="brief-silo"
              value={siloId}
              onChange={(e) => setSiloId(e.target.value)}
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
                    selectedSilo.slug === "preco"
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
            <select
              id="brief-cta"
              value={cta}
              onChange={(e) => setCta(e.target.value as CtaOption)}
              className="input-dark w-full px-3 py-2 text-[13px] cursor-pointer"
            >
              <option value="diagnostico" className="bg-[#0F1B1F] text-[#F4F7F6]">
                /diagnostico-de-site-gratis/ (Isca meio de funil)
              </option>
              <option value="whatsapp" className="bg-[#0F1B1F] text-[#F4F7F6]">
                WhatsApp direto (+55 35 99118-7710)
              </option>
              <option value="orcamento" className="bg-[#0F1B1F] text-[#F4F7F6]">
                Formulário de Orçamento (/contato/orcamento/)
              </option>
            </select>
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
