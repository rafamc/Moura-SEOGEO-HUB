import type { VerticalAuditContext, VerticalAuditFinding, VerticalDefinition } from "./types";

function hasAnySchema(schemaTypes: string[], expected: string[]): boolean {
  const lower = new Set(schemaTypes.map((s) => s.toLowerCase()));
  return expected.some((e) => lower.has(e.toLowerCase()));
}

function hasCommercialOrDiagnosticCta(page: VerticalAuditContext["pages"][number]): boolean {
  if (page.hasWhatsAppLink || page.formsCount > 0) return true;
  const ctaRegex =
    /or[çc]amento|diagn[óo]stico|falar\s+no\s+whatsapp|solicitar\s+proposta|agendar\s+conversa|entrar\s+em\s+contato|conversar\s+sobre|pedir\s+or[çc]amento/i;
  if (page.links.some((l) => ctaRegex.test(l.text) || /contato|orcamento|diagnostico|whatsapp/i.test(l.href))) {
    return true;
  }
  return ctaRegex.test(page.bodyText);
}

function hasClearAuthorSignal(page: VerticalAuditContext["pages"][number]): boolean {
  if (page.hasAuthorInJsonLd) return true;
  return /por\s+[A-ZÁÉÍÓÚÂÊÔÃÕ][a-zà-ú]+\s+[A-ZÁÉÍÓÚÂÊÔÃÕ]|escrito\s+por|autor(?:a)?\s*:|revisado\s+por/i.test(
    page.bodyText
  );
}

function hasDirectAnswerStructure(page: VerticalAuditContext["pages"][number]): boolean {
  const hasStructuredHeadings = page.h2s.length >= 2 || page.h3s.length >= 2;
  const hasScannableBlocks = page.listsCount >= 1 || page.tablesCount >= 1 || page.hasFaqAccordionOrQa;
  return hasStructuredHeadings && hasScannableBlocks;
}

export const portfolioSeniorVertical: VerticalDefinition = {
  id: "portfolio_senior",
  label: "Portfólio Sênior",
  shortLabel: "Portfólio Sênior",
  description:
    "Consultor, designer, agência boutique ou especialista autônomo com foco em autoridade, artigos profundos, citabilidade GEO e leads de ticket alto.",
  defaultSilos: [
    {
      name: "Serviços",
      slug: "servicos",
      role: "trafego",
      hub_url: "/",
      schema_rule: "ProfessionalService / Service + prova de autoridade",
      description: "Páginas comerciais e conteúdos de entrada ligados aos serviços principais.",
    },
    {
      name: "Preço & Escopo",
      slug: "preco-e-escopo",
      role: "trafego",
      hub_url: "/",
      schema_rule: "Article/BlogPosting + FAQPage permitido",
      description: "Dúvidas de investimento, escopo, prazos e decisão de contratação.",
    },
    {
      name: "SEO & Autoridade",
      slug: "seo-e-autoridade",
      role: "trafego",
      hub_url: "/",
      schema_rule: "Article/BlogPosting com autoria Person clara",
      description: "Artigos técnicos aprofundados para captação orgânica e citabilidade em IA.",
    },
    {
      name: "Cases & Bastidores",
      slug: "cases-e-bastidores",
      role: "autoridade",
      hub_url: "/",
      schema_rule: "Article / CreativeWork sem excesso de marcação promocional",
      description: "Cases reais, método de trabalho e entregas que comprovam senioridade.",
    },
  ],
  outboundPains: [
    "Site fora das regras de SEO e buscas em IA (GEO/AEO) — especialista não é citado",
    "Portfólio forte, mas visitas orgânicas não viram pedidos de orçamento ou reuniões",
    "Ausência de Schema Person/ProfessionalService e sinais claros de autoridade (E-E-A-T)",
    "Artigos e páginas comerciais sem blocos de resposta direta para citabilidade em IA",
    "Posicionamento genérico de lista de serviços sem diferenciação de senioridade",
    "Falta de diagnóstico gratuito ou CTA claro de contato/escopo nas páginas principais",
    "WordPress sem manutenção, lento ou arquitetura de blog sem silos estratégicos",
  ],
  expectedSchemas: {
    home: ["Person", "ProfessionalService"],
    internal: ["Article", "BlogPosting"],
    optional: ["FAQPage"],
    notes:
      "Home deve explicitar entidade Person ou ProfessionalService; artigos devem declarar Article/BlogPosting com autoria clara; FAQPage opcional em páginas comerciais e de preço.",
  },
  auditRules(context: VerticalAuditContext): VerticalAuditFinding[] {
    const findings: VerticalAuditFinding[] = [];
    const home = context.pages.find((p) => p.isHome) ?? context.pages[0];
    if (!home) return findings;

    // 1. Entity Schema (Person / ProfessionalService) on Home
    if (home.isHome && !hasAnySchema(home.schemaTypes, ["Person", "ProfessionalService"])) {
      const detected = home.schemaTypes.length > 0 ? home.schemaTypes.join(", ") : "nenhum";
      findings.push({
        ruleKey: "portfolio_senior.schema_home_entity",
        area: "geo",
        severity: "alto",
        category: "GEO / Entidade",
        url: home.url,
        title: "Home sem Schema Person ou ProfessionalService",
        details: `Para verticais de portfólio/consultoria sênior, a Home precisa declarar explicitamente a entidade Person e/ou ProfessionalService em JSON-LD. Tipos detectados: ${detected}.`,
        recommendation:
          "Adicionar bloco JSON-LD com @type Person e ProfessionalService contendo nome, especialidade, área de atuação, sameAs (LinkedIn/redes) e URL de contato.",
      });
    }

    // 2. Clear authorship & Article/BlogPosting schema on sampled blog posts
    const blogPages = context.pages.filter((p) => p.isBlogPost);
    if (blogPages.length > 0) {
      const missingAuthor = blogPages.filter((p) => !hasClearAuthorSignal(p));
      if (missingAuthor.length > 0) {
        const urls = missingAuthor.map((p) => p.url);
        findings.push({
          ruleKey: "portfolio_senior.article_author_eeat",
          area: "geo",
          severity: "medio",
          category: "GEO / E-E-A-T",
          url: urls[0],
          title:
            missingAuthor.length === 1
              ? "Artigo sem sinal claro de autoria (E-E-A-T)"
              : `${missingAuthor.length} artigos amostrados sem sinal claro de autoria (E-E-A-T)`,
          details: `Não foi encontrado autor declarado em JSON-LD (campo author) nem byline textual explícita em: ${urls.join(", ")}.`,
          recommendation:
            "Declarar author (@type Person com URL e mini-bio) no JSON-LD Article/BlogPosting e exibir assinatura de autoria visível no topo ou rodapé do artigo.",
        });
      }

      const missingArticleSchema = blogPages.filter(
        (p) => !hasAnySchema(p.schemaTypes, ["Article", "BlogPosting", "NewsArticle", "TechArticle"])
      );
      if (missingArticleSchema.length > 0) {
        const urls = missingArticleSchema.map((p) => p.url);
        findings.push({
          ruleKey: "portfolio_senior.article_schema_missing",
          area: "geo",
          severity: "medio",
          category: "GEO / Schema",
          url: urls[0],
          title:
            missingArticleSchema.length === 1
              ? "Artigo sem Schema Article/BlogPosting"
              : `${missingArticleSchema.length} artigos sem Schema Article/BlogPosting`,
          details: `Páginas editoriais sem marcação Article/BlogPosting perdem contexto estruturado para buscas orgânicas e LLMs: ${urls.join(", ")}.`,
          recommendation:
            "Garantir JSON-LD BlogPosting/Article válido com headline, datePublished, dateModified, author e mainEntityOfPage canônico.",
        });
      }
    }

    // 3. Direct-answer / GEO citability structure on substantial pages
    const substantivePages = context.pages.filter((p) => p.wordCount >= 220);
    if (substantivePages.length > 0) {
      const lowCitability = substantivePages.filter((p) => !hasDirectAnswerStructure(p));
      if (lowCitability.length >= Math.ceil(substantivePages.length * 0.6)) {
        findings.push({
          ruleKey: "portfolio_senior.geo_direct_answer_blocks",
          area: "geo",
          severity: "medio",
          category: "GEO / Citabilidade",
          url: lowCitability[0].url,
          title: "Baixa estrutura de resposta direta (blocos objetivos/listas/FAQs) para IA",
          details: `${lowCitability.length} de ${substantivePages.length} páginas analisadas (${lowCitability
            .slice(0, 3)
            .map((p) => p.url)
            .join(", ")}) têm poucos blocos escaneáveis (subtítulos H2/H3 combinados com listas, tabelas ou perguntas diretas).`,
          recommendation:
            "Inserir blocos de resposta direta logo abaixo dos H2 principais, listas comparativas objetivas e FAQs curtas em páginas comerciais/preço para aumentar citabilidade em IAs.",
        });
      }
    }

    // 4. Diagnostic / high-ticket contact CTA presence
    const pagesWithCta = context.pages.filter((p) => hasCommercialOrDiagnosticCta(p));
    if (pagesWithCta.length === 0) {
      findings.push({
        ruleKey: "portfolio_senior.conversion_cta_missing",
        area: "conversao",
        severity: "alto",
        category: "Conversão / CTA",
        url: home.url,
        title: "CTA claro de diagnóstico, orçamento ou contato não detectado",
        details:
          "Nenhuma das páginas amostradas apresentou botão/link claro de WhatsApp, formulário de contato ou chamada explícita para orçamento/diagnóstico.",
        recommendation:
          "Destacar acima da dobra e ao final das páginas comerciais um CTA objetivo para diagnóstico gratuito, formulário de escopo ou WhatsApp direto.",
      });
    }

    // 5. llms.txt curation quality (only when /llms.txt exists)
    if (context.mode === "site_core" && context.siteFiles.llmsTxt) {
      const legalMatches =
        context.siteFiles.llmsTxt.match(
          /politica-de-privacidade|termos-de-servico|cancelamento|termos-e-condicoes|privacy-policy|terms/gi
        ) || [];
      const commercialMatches =
        context.siteFiles.llmsTxt.match(
          /servi[çc]o|contato|or[çc]amento|diagnostico|sobre|portfolio|case|consultoria|como-posso-te-ajudar|eu-faco-sites|manutencao/gi
        ) || [];
      if (legalMatches.length >= 2 && commercialMatches.length === 0) {
        findings.push({
          ruleKey: "portfolio_senior.llms_txt_curation",
          area: "geo",
          severity: "medio",
          category: "GEO / llms.txt",
          url: "/llms.txt",
          title: "/llms.txt destaca páginas jurídicas em vez da oferta comercial",
          details: `O arquivo /llms.txt contém ${legalMatches.length} referências a páginas jurídicas e não destaca páginas comerciais, serviços ou diagnóstico.`,
          recommendation:
            "Curar manualmente o /llms.txt listando primeiro a página de oferta principal, serviços, diagnóstico/orçamento e os artigos-pilar de maior autoridade.",
        });
      }
    }

    return findings;
  },
};
