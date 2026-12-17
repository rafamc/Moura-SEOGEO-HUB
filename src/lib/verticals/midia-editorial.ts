import type { VerticalAuditContext, VerticalAuditFinding, VerticalDefinition } from "./types";

type Page = VerticalAuditContext["pages"][number];

function hasAnySchema(schemaTypes: string[], expected: string[]): boolean {
  const lower = new Set(schemaTypes.map((s) => s.toLowerCase()));
  return expected.some((e) => lower.has(e.toLowerCase()));
}

const ARTICLE_SCHEMAS = ["NewsArticle", "Article", "BlogPosting", "ReportageNewsArticle", "AnalysisNewsArticle", "OpinionNewsArticle"];

function hasBylineSignal(page: Page): boolean {
  if (page.hasAuthorInJsonLd) return true;
  return /por\s+[A-ZÁÉÍÓÚÂÊÔÃÕ][a-zà-ú]+|escrito\s+por|reda[çc][ãa]o|autor(?:a)?\s*:|publicado\s+em|atualizado\s+em/i.test(
    page.bodyText
  );
}

/**
 * Num site de mídia, "conversão" é o leitor voltar: newsletter, canal no YouTube,
 * RSS, seguir nas redes, notificação. Retorna true se o site oferece pelo menos
 * um caminho claro de retenção nas páginas amostradas.
 */
function hasAudienceRetentionSignal(pages: Page[]): boolean {
  // Canal próprio onde o leitor "assina": YouTube, feed, canal de WhatsApp/Telegram, newsletter hospedada.
  const channelHref =
    /youtube\.com\/(@|channel\/|c\/|user\/)|\/feed\/?$|\/rss|\.xml$|whatsapp\.com\/channel|t\.me\/|substack\.com|beehiiv\.com|mailchi\.mp|list-manage\.com/i;
  // Convite explícito em texto (botão, link ou chamada no corpo).
  const inviteText =
    /newsletter|inscreva-se|assine|receba\s+(no|por)\s+e-?mail|seguir\s+o\s+canal|no\s+youtube|ative\s+as\s+notifica/i;
  return pages.some(
    (p) =>
      p.links.some((l) => channelHref.test(l.href) || inviteText.test(l.text)) ||
      // Formulário só conta se vier acompanhado de convite (evita contar caixa de busca).
      (p.formsCount > 0 && inviteText.test(p.bodyText))
  );
}

export const midiaEditorialVertical: VerticalDefinition = {
  id: "midia_editorial",
  label: "Mídia & Notícias",
  shortLabel: "Mídia",
  description:
    "Portal de notícias, blog editorial, curadoria ou criador de conteúdo (com canal de vídeo) cuja conversão é audiência recorrente: leitor que volta, inscrito, assinante de newsletter.",
  defaultSilos: [
    {
      name: "Notícias do Dia",
      slug: "noticias",
      role: "trafego",
      hub_url: "/",
      schema_rule: "NewsArticle com datePublished/dateModified e autor",
      description: "Matérias quentes e curadoria diária: volume, velocidade e Google Discover/Notícias.",
    },
    {
      name: "Análises & Opinião",
      slug: "analises",
      role: "autoridade",
      hub_url: "/",
      schema_rule: "AnalysisNewsArticle / OpinionNewsArticle com autoria Person clara",
      description: "Leitura própria do autor sobre os fatos: o que diferencia o site de um agregador e é citado por IAs.",
    },
    {
      name: "Guias & Explicadores",
      slug: "guias",
      role: "trafego",
      hub_url: "/",
      schema_rule: "Article + FAQPage permitido",
      description: "Conteúdo perene (o que é, como funciona) que segue trazendo busca depois que a notícia esfria.",
    },
    {
      name: "Vídeos",
      slug: "videos",
      role: "autoridade",
      hub_url: "/",
      schema_rule: "VideoObject embutido na matéria correspondente",
      description: "Ponte entre o canal de vídeo e o site: cada vídeo com página própria, transcrição e resumo.",
    },
  ],
  outboundPains: [
    "Matérias sem Schema NewsArticle/Article — o Google não entende o que é notícia nem a data",
    "Conteúdo agregado ou resumido por IA sem análise própria — risco de ser lido como conteúdo raso em escala",
    "Sem autoria e data visíveis — falta de E-E-A-T para Google Notícias, Discover e citação em IAs",
    "Canal de vídeo e site não se alimentam: vídeos sem página, transcrição nem VideoObject",
    "Leitor chega, lê e não volta: sem newsletter, RSS ou convite claro para seguir o canal",
    "Meta description e títulos genéricos na Home e nas matérias, desperdiçando clique da busca",
  ],
  expectedSchemas: {
    home: ["NewsMediaOrganization", "Organization", "WebSite"],
    internal: ["NewsArticle", "Article", "BlogPosting"],
    optional: ["VideoObject", "BreadcrumbList", "FAQPage"],
    notes:
      "Valida NewsMediaOrganization/Organization/WebSite na Home e NewsArticle/Article nas matérias. NUNCA cobra CTA de orçamento, WhatsApp comercial nem formulário de lead.",
  },
  auditRules(context: VerticalAuditContext): VerticalAuditFinding[] {
    const findings: VerticalAuditFinding[] = [];
    const home = context.pages.find((p) => p.isHome) ?? context.pages[0];
    if (!home) return findings;
    const articles = context.pages.filter((p) => !p.isHome);

    // 1. Identidade do veículo na Home
    if (home.isHome && !hasAnySchema(home.schemaTypes, ["NewsMediaOrganization", "Organization", "WebSite"])) {
      findings.push({
        ruleKey: "midia.schema_home_publisher",
        area: "geo",
        severity: "medio",
        category: "GEO / Schema de Veículo",
        url: home.url,
        title: "Home sem Schema de veículo (NewsMediaOrganization/Organization/WebSite)",
        details: `Buscadores e IAs não conseguem identificar quem publica o site. Detectados: ${
          home.schemaTypes.length > 0 ? home.schemaTypes.join(", ") : "nenhum"
        }.`,
        recommendation:
          "Inserir JSON-LD NewsMediaOrganization (ou Organization) com nome, logo, sameAs (YouTube, redes) e um WebSite com SearchAction.",
      });
    }

    // 2. Matérias sem Schema de artigo
    if (articles.length > 0) {
      const withoutArticle = articles.filter((p) => !hasAnySchema(p.schemaTypes, ARTICLE_SCHEMAS));
      if (withoutArticle.length >= Math.ceil(articles.length * 0.5)) {
        findings.push({
          ruleKey: "midia.schema_article_missing",
          area: "geo",
          severity: "alto",
          category: "GEO / Schema de Matéria",
          url: withoutArticle[0].url,
          title: `${withoutArticle.length} de ${articles.length} matérias sem Schema NewsArticle/Article`,
          details:
            "Sem NewsArticle/Article com datePublished e autor, a matéria perde elegibilidade para Google Notícias, Discover e resultados com data, e fica menos citável por IAs.",
          recommendation:
            "Gerar JSON-LD NewsArticle em todo /article/: headline, datePublished, dateModified, author (Person), publisher e image.",
        });
      }

      // 3. Autoria e data
      const noByline = articles.filter((p) => !hasBylineSignal(p));
      if (noByline.length >= Math.ceil(articles.length * 0.5)) {
        findings.push({
          ruleKey: "midia.byline_missing",
          area: "geo",
          severity: "medio",
          category: "GEO / E-E-A-T",
          url: noByline[0].url,
          title: "Matérias sem autoria ou data de publicação visíveis",
          details:
            "Notícia sem autor e sem data é o primeiro sinal de baixa confiança para o Google e para as IAs na hora de escolher fonte.",
          recommendation:
            "Exibir 'Por [Nome]' com link para página de autor e 'Publicado em / Atualizado em' no topo de cada matéria.",
        });
      }

      // 4. Matérias rasas (resumo curto sem análise)
      const thin = articles.filter((p) => p.wordCount < 300);
      if (thin.length >= Math.ceil(articles.length * 0.6)) {
        findings.push({
          ruleKey: "midia.thin_articles",
          area: "seo",
          severity: "medio",
          category: "SEO / Conteúdo Próprio",
          url: thin[0].url,
          title: `${thin.length} matérias com menos de 300 palavras`,
          details:
            "Resumos curtos de notícias de terceiros competem com a fonte original e com milhares de agregadores. Sem análise própria, o Google tende a ranquear a fonte, não o resumo.",
          recommendation:
            "Acrescentar em cada matéria um bloco próprio ('Por que importa', 'O que muda pra você', contexto do autor) e linkar o vídeo relacionado.",
        });
      }
    }

    // 5. Retenção de audiência
    if (!hasAudienceRetentionSignal(context.pages)) {
      findings.push({
        ruleKey: "midia.retention_missing",
        area: "conversao",
        severity: "medio",
        category: "Conversão / Audiência",
        url: home.url,
        title: "Nenhum caminho claro para o leitor voltar (newsletter, canal, RSS)",
        details:
          "Em mídia, a conversão é recorrência. Sem newsletter, convite para o canal ou feed, cada visita da busca é uma visita única.",
        recommendation:
          "Inserir um convite fixo no fim de cada matéria: newsletter diária e/ou 'Inscreva-se no canal', com evento no GA4.",
      });
    }

    // GUARDRAIL: nunca cobrar CTA de orçamento/WhatsApp comercial nesta vertical.
    return findings;
  },
};
