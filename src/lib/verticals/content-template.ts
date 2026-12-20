import type { SiloRecord } from "@/lib/types";
import { siloAllowsFaq, type SiteCta } from "@/lib/site-ctas";

/**
 * Textos do Gerador multicanal (blog, LinkedIn, carrossel).
 * O ESQUELETO (estrutura dos 3 canais) fica aqui e é igual para todos.
 * A VOZ (frases, exemplos, checklist) vem de um template por vertical em ./content/*.
 * A PALETA vem de sites.vertical_config.palette — cada site tem a sua.
 */

export type ChannelTab = "blog" | "linkedin" | "carrossel";

export interface SitePalette {
  /** Cor base (fundo de capa e fechamento). */
  primary: string;
  /** Cor de destaque (títulos de atenção, botão). */
  accent: string;
  /** Fundo escuro dos slides de miolo. */
  dark: string;
  /** Fonte dos títulos (opcional). */
  font?: string;
}

export interface VerticalContentTemplate {
  /** Tema usado quando o campo vem vazio. */
  defaultTema: string;
  blog: {
    respostaDireta: string;
    pontos: [string, string, string];
    comparativo: Array<{ cenario: string; funciona: string; quebra: string }>;
    checklist: string[];
    faqInvestimento: string;
    faqFases: string;
    fechamentoSemFaq: string;
  };
  linkedin: {
    gancho: string;
    diagnostico: string;
    problemas: [string, string, string];
    regra: string;
    convite: string;
  };
  carrossel: {
    subtitulo: string;
    erro: { titulo: string; texto: string };
    pontos: [
      { titulo: string; texto: string },
      { titulo: string; texto: string },
      { titulo: string; texto: string }
    ];
    checklist: string[];
    fechamento: string;
  };
}

const HEX = /^#[0-9a-f]{6}$/i;

/** Lê e higieniza vertical_config.palette. Sem as 3 cores válidas → null. */
export function readSitePalette(verticalConfig: unknown): SitePalette | null {
  if (!verticalConfig || typeof verticalConfig !== "object") return null;
  const raw = (verticalConfig as Record<string, unknown>).palette;
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const pick = (v: unknown) => (typeof v === "string" && HEX.test(v.trim()) ? v.trim().toUpperCase() : null);
  const primary = pick(r.primary);
  const accent = pick(r.accent);
  const dark = pick(r.dark);
  if (!primary || !accent || !dark) return null;
  const font = typeof r.font === "string" && r.font.trim() ? r.font.trim().slice(0, 40) : undefined;
  return { primary, accent, dark, font };
}

export function isValidPaletteHex(v: string): boolean {
  return HEX.test(v.trim());
}

/** {tema} e {silo} dentro das frases do template viram os valores reais. */
function fill(text: string, vars: { tema: string; silo: string }): string {
  return text.replace(/\{tema\}/g, vars.tema).replace(/\{silo\}/g, vars.silo);
}

export function buildChannelDrafts(params: {
  template: VerticalContentTemplate;
  palette: SitePalette | null;
  tema: string;
  url: string;
  silo: SiloRecord | null;
  cta: SiteCta | null;
  /** Consulta-alvo da pauta (o que a pessoa digita no Google). */
  consulta?: string;
  /** Prefixo real dos posts do site (inferPostBase); null = não detectado. */
  postBase?: string | null;
}): Record<ChannelTab, string> {
  const t = params.template;
  const tema = params.tema.trim() || t.defaultTema;
  // URL de referência vazia não aparece no texto (atrito A3).
  const url = params.url.trim();
  const consulta = params.consulta?.trim() ?? "";
  const postBase = params.postBase ?? null;
  // Sem silo/CTA/paleta do site ativo: marcadores neutros (nunca dados de outro site).
  const siloName = params.silo?.name || "[selecione um silo]";
  const hubUrl = params.silo?.hub_url || "[hub do silo]";
  const allowFaqSchema = siloAllowsFaq(params.silo?.schema_rule);
  const ctaInfo = params.cta
    ? { label: params.cta.label, url: params.cta.url, copy: params.cta.copy || params.cta.label }
    : {
        label: "[sem CTA — cadastre um CTA para este site]",
        url: "[link do CTA]",
        copy: "[Cadastre um CTA para este site em Silos e CTAs deste site.]",
      };
  const pal = params.palette ?? {
    primary: "[cor base]",
    accent: "[cor de destaque]",
    dark: "[fundo escuro]",
  };
  const fontNote = params.palette?.font ? ` · Título em ${params.palette.font}` : "";
  const v = { tema, silo: siloName };
  const f = (s: string) => fill(s, v);

  const slugSuggestion = tema
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const blog = `# ${tema}

> **Metadados editoriais (uso interno — NÃO colar em JSON-LD):**
> - Silo: **${siloName}** (${params.silo?.role === "autoridade" ? "Autoridade" : "Tráfego"})
${consulta ? `> - Consulta-alvo: "${consulta}"\n` : ""}${url ? `> - URL de referência / atualização: \`${url}\`\n` : ""}> - Slug sugerido (se artigo novo): \`${postBase ?? "/"}${slugSuggestion}/\`${postBase ? "" : " (estrutura de URL não detectada — sincronize os posts do WP)"}
> - Link interno obrigatório para o hub do silo: \`${hubUrl}\`
> - Regra de Schema: **${allowFaqSchema ? "BlogPosting + FAQPage separado em 2 tags <script type='application/ld+json'> válidas (silo permite FAQPage)" : "Apenas BlogPosting válido (sem FAQPage neste silo)"}**
> - CTA principal: ${ctaInfo.label}

## Resposta direta (AEO / GEO — primeiros 60 a 90 palavras)

${f(t.blog.respostaDireta)}

## O que quase ninguém olha antes de decidir

${t.blog.pontos.map((p, i) => `- **Ponto ${i + 1} — ${f(p)}`).join("\n")}

## Comparativo objetivo

| Cenário | O que funciona bem | Onde costuma quebrar |
| :--- | :--- | :--- |
${t.blog.comparativo.map((r) => `| ${f(r.cenario)} | ${f(r.funciona)} | ${f(r.quebra)} |`).join("\n")}

## Checklist prático antes de agir

${t.blog.checklist.map((c) => `- [ ] ${f(c)}`).join("\n")}
- [ ] Revisar se há link interno claro ligando este conteúdo a \`${hubUrl}\`.

${
  allowFaqSchema
    ? `## Perguntas frequentes (Elegível para FAQPage — ${siloName})

### 1. O que mais pesa na decisão sobre "${tema}"?
${f(t.blog.faqInvestimento)}

### 2. Dá para começar aos poucos?
${f(t.blog.faqFases)}
`
    : `## Erros práticos para evitar (sem bloco FAQPage neste silo)

${f(t.blog.fechamentoSemFaq)}
`
}
## Próximo passo

${ctaInfo.copy}
- Link oficial: ${ctaInfo.url}
`;

  const linkedin = `${f(t.linkedin.gancho)}

${f(t.linkedin.diagnostico)}

${t.linkedin.problemas.map((p, i) => `${i + 1}. ${f(p)}`).join("\n")}

${url ? `Aprofundei esse ponto no material de referência (${url}), no tema ${siloName}.` : `Organizei um guia direto sobre isso no tema ${siloName}.`}

${f(t.linkedin.regra)}

${f(t.linkedin.convite)}
${ctaInfo.copy}
${ctaInfo.url}`;

  const c = t.carrossel;
  const carrossel = `# Carrossel Editorial (7 Slides — Paleta ${pal.primary} / ${pal.accent} / ${pal.dark})

**Tema:** ${tema}
**Silo:** ${siloName}${url ? ` · **Referência:** \`${url}\`` : ""}

---

### Slide 1 — Capa (Fundo ${pal.primary}${fontNote})
**Headline:** ${tema}
**Subtítulo:** ${f(c.subtitulo)}

### Slide 2 — O erro mais comum (Fundo ${pal.dark})
**Título:** ${f(c.erro.titulo)}
**Texto:** ${f(c.erro.texto)}

${c.pontos
  .map(
    (p, i) => `### Slide ${i + 3} — Ponto de atenção #${i + 1}${i === 0 ? ` (Destaque ${pal.accent})` : ""}
**Título:** ${f(p.titulo)}
**Texto:** ${f(p.texto)}`
  )
  .join("\n\n")}

### Slide 6 — Checklist rápido
${c.checklist.map((x) => `- ${f(x)}`).join("\n")}
- Link interno para \`${hubUrl}\`

### Slide 7 — Fechamento & CTA (Fundo ${pal.primary} · Botão ${pal.accent})
**Título:** ${f(c.fechamento)}
**CTA:** ${ctaInfo.copy}
**Link:** ${ctaInfo.url}`;

  return { blog, linkedin, carrossel };
}

// ---------------------------------------------------------------------------
// Inferência de silo pelo tema (Gerador multicanal)
// ---------------------------------------------------------------------------

/** Palavras que não dizem nada sobre o assunto (ficam fora da comparação). */
const STOPWORDS = new Set(
  "para pelo pela pelos pelas como mais menos sobre entre quando onde porque qual quais quem cada esse essa este esta isso isto aqui depois antes ainda muito muita muitos muitas outro outra outros outras mesmo mesma desde sobre seus suas nossa nosso voce voces fazer fica ficar precisa pode podem deve devem item itens dele dela deles delas numa nuns umas apenas tambem".split(" ")
);

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Quebra em palavras de 4+ letras, sem acento e sem stopwords. */
export function tokenize(text: string): string[] {
  return normalizeText(text)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
}

/**
 * "Mesma família" de palavra: compara só o começo (5 letras), o que junta
 * perfil/perfis, video/videos, noticia/noticias, transformacao/transformar.
 */
export function sameStem(a: string, b: string): boolean {
  const n = Math.min(5, a.length, b.length);
  return a.slice(0, n) === b.slice(0, n);
}

/** Quantas palavras de `vocab` aparecem (mesma família) nas palavras do tema. */
export function countHits(temaTokens: string[], vocab: string[]): number {
  return vocab.filter((v) => temaTokens.some((t) => sameStem(t, v))).length;
}

export interface SiloVocabulary {
  /** Palavras do nome + slug do silo (ex.: "Notícias do Dia" / noticias). */
  nameTokens: string[];
  /** Palavras da descrição do silo (ex.: "Matérias quentes e curadoria diária…"). */
  descTokens: string[];
}

export function siloVocabulary(silo: SiloRecord): SiloVocabulary {
  const nameTokens = Array.from(new Set(tokenize(`${silo.name} ${silo.slug}`)));
  const descTokens = Array.from(new Set(tokenize(silo.description ?? ""))).filter(
    (d) => !nameTokens.some((n) => sameStem(n, d))
  );
  return { nameTokens, descTokens };
}

/**
 * Pontuação de UM silo para o tema digitado. 0 = não tem a ver.
 * O vencedor é o silo com maior pontuação; empate ou tudo 0 → nenhum silo
 * (o Gerador fica em "Selecionar silo..." e o humano escolhe).
 */
export function scoreSilo(temaTokens: string[], vocab: SiloVocabulary): number {
  // Nome/slug é a escolha explícita de quem montou o silo: vale 3.
  // Descrição é contexto (exemplos, sinônimos): cada palavra vale 1.
  // Assim 1 palavra do nome vence até 2 da descrição de outro silo, e a
  // descrição sozinha ainda resolve temas que não citam o nome do silo
  // ("Engenheiro civil em Florianópolis" → Categorias & Cidades).
  const nameHits = countHits(temaTokens, vocab.nameTokens);
  const descHits = countHits(temaTokens, vocab.descTokens);
  return nameHits * 3 + descHits;
}

/**
 * Palpite de silo a partir do tema/consulta/URL, usando os silos DO PRÓPRIO site.
 * Sem sinal claro devolve null — nunca "o primeiro da lista" (atrito A2/B3).
 */
export function guessSiloFromText(text: string, silos: SiloRecord[]): SiloRecord | null {
  const temaTokens = tokenize(text);
  if (silos.length === 0 || temaTokens.length === 0) return null;
  let best: SiloRecord | null = null;
  let bestScore = 0;
  let tie = false;
  for (const silo of silos) {
    const score = scoreSilo(temaTokens, siloVocabulary(silo));
    if (score > bestScore) {
      best = silo;
      bestScore = score;
      tie = false;
    } else if (score > 0 && score === bestScore) {
      tie = true;
    }
  }
  return tie ? null : best;
}

/**
 * Prefixo real dos posts do site, lido do inventário sincronizado do WP
 * (posts.slug guarda o caminho do link: "/recomecar-apos-separacao/" ou "/blog/x/").
 * Usa o prefixo mais comum; sem posts suficientes → null (estrutura desconhecida).
 */
export function inferPostBase(postPaths: string[]): string | null {
  const counts = new Map<string, number>();
  for (const path of postPaths) {
    const parts = path.split("/").filter(Boolean);
    if (parts.length === 0) continue;
    const prefix = parts.length === 1 ? "/" : `/${parts.slice(0, -1).join("/")}/`;
    // Permalink com data (/2025/03/slug/) vira um padrão só.
    const key = prefix.replace(/\/\d{4}\//, "/{ano}/").replace(/\/\d{2}\//, "/{mes}/");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  counts.forEach((n, k) => {
    if (n > bestCount) {
      best = k;
      bestCount = n;
    }
  });
  return best;
}
