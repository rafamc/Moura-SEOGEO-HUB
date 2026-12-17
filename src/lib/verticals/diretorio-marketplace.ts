import type { VerticalAuditContext, VerticalAuditFinding, VerticalDefinition } from "./types";

type Page = VerticalAuditContext["pages"][number];

function hasAnySchema(schemaTypes: string[], expected: string[]): boolean {
  const lower = new Set(schemaTypes.map((s) => s.toLowerCase()));
  return expected.some((e) => lower.has(e.toLowerCase()));
}

const LISTING_SCHEMAS = ["ItemList", "CollectionPage", "SearchResultsPage"];
const PROFILE_SCHEMAS = ["Person", "ProfessionalService", "LocalBusiness", "Organization", "ProfilePage"];

function textOf(page: Page): string {
  return `${page.title} ${page.h1s.join(" ")} ${page.links.map((l) => `${l.text} ${l.href}`).join(" ")} ${page.bodyText}`;
}

/** Lado da OFERTA: o profissional consegue entrar no diretório? */
function hasSupplySideCta(pages: Page[]): boolean {
  const rx = /cadastr(e|ar|o)|anuncie|seja\s+(um\s+)?parceiro|sou\s+(engenheir|profissional)|criar\s+perfil|planos?\s+para\s+profissionais/i;
  return pages.some((p) => rx.test(textOf(p)));
}

/** Lado da DEMANDA: quem procura consegue buscar e contatar alguém? */
function hasDemandSideCta(pages: Page[]): boolean {
  const rx = /buscar|encontr(e|ar)|solicitar\s+(or[çc]amento|contato)|falar\s+com|entrar\s+em\s+contato|ver\s+perfil|contratar/i;
  return pages.some((p) => p.formsCount > 0 || p.hasWhatsAppLink || p.hasTelOrMailLink || rx.test(textOf(p)));
}

export const diretorioMarketplaceVertical: VerticalDefinition = {
  id: "diretorio_marketplace",
  label: "Diretório & Marketplace",
  shortLabel: "Diretório",
  description:
    "Diretório ou marketplace de profissionais/empresas com dois públicos: quem se cadastra (oferta) e quem procura e contrata (demanda). Foco em páginas de perfil, categoria × cidade e SEO programático.",
  defaultSilos: [
    {
      name: "Categorias & Cidades",
      slug: "categorias",
      role: "trafego",
      hub_url: "/",
      schema_rule: "CollectionPage + ItemList + BreadcrumbList",
      description: "Páginas de listagem por especialidade e local ('engenheiro civil em Florianópolis'): o grosso da busca.",
    },
    {
      name: "Perfis",
      slug: "perfis",
      role: "trafego",
      hub_url: "/",
      schema_rule: "ProfilePage com Person ou ProfessionalService",
      description: "Página individual de cada profissional: precisa de conteúdo único, não só nome e telefone.",
    },
    {
      name: "Guias para Contratantes",
      slug: "guias",
      role: "autoridade",
      hub_url: "/",
      schema_rule: "Article + FAQPage permitido",
      description: "Quanto custa, quando contratar, o que exigir: responde a dúvida antes da busca pelo profissional.",
    },
    {
      name: "Para Profissionais",
      slug: "para-profissionais",
      role: "trafego",
      hub_url: "/",
      schema_rule: "WebPage / Service (planos e cadastro)",
      description: "Lado da oferta: por que se cadastrar, planos e como aparecer melhor no diretório.",
    },
  ],
  outboundPains: [
    "Perfis de profissionais rasos e parecidos entre si — o Google trata como conteúdo duplicado",
    "Sem páginas de categoria × cidade indexáveis, perdendo a busca local de quem quer contratar",
    "Ausência de Schema ItemList/ProfilePage — listagens e perfis invisíveis para IAs e rich results",
    "Diretório atrai visitas mas não mede contatos gerados para os profissionais cadastrados",
    "Lado do profissional esquecido: sem página clara de cadastro, planos e benefícios",
    "Busca interna e filtros gerando milhares de URLs duplicadas sem canonical ou noindex",
  ],
  expectedSchemas: {
    home: ["Organization", "WebSite"],
    internal: [...LISTING_SCHEMAS, ...PROFILE_SCHEMAS, "BreadcrumbList"],
    notes:
      "Valida Organization/WebSite na Home, ItemList/CollectionPage nas listagens e ProfilePage/Person/ProfessionalService nos perfis. Cobra CTA dos DOIS lados (cadastro do profissional e contato de quem contrata).",
  },
  auditRules(context: VerticalAuditContext): VerticalAuditFinding[] {
    const findings: VerticalAuditFinding[] = [];
    const home = context.pages.find((p) => p.isHome) ?? context.pages[0];
    if (!home) return findings;
    const internal = context.pages.filter((p) => !p.isHome);

    // 1. Home: Organization / WebSite
    if (home.isHome && !hasAnySchema(home.schemaTypes, ["Organization", "WebSite"])) {
      findings.push({
        ruleKey: "diretorio.schema_home_website",
        area: "geo",
        severity: "medio",
        category: "GEO / Schema do Diretório",
        url: home.url,
        title: "Home sem Schema Organization/WebSite",
        details: `O diretório não se apresenta como entidade para buscadores e IAs. Detectados: ${
          home.schemaTypes.length > 0 ? home.schemaTypes.join(", ") : "nenhum"
        }.`,
        recommendation: "Inserir JSON-LD Organization + WebSite com SearchAction apontando para a busca interna.",
      });
    }

    // 2. Listagens e perfis sem schema estruturado
    if (internal.length > 0) {
      const structured = internal.some((p) => hasAnySchema(p.schemaTypes, [...LISTING_SCHEMAS, ...PROFILE_SCHEMAS]));
      if (!structured) {
        findings.push({
          ruleKey: "diretorio.schema_listing_profile_missing",
          area: "geo",
          severity: "alto",
          category: "GEO / Schema do Diretório",
          url: internal[0].url,
          title: "Listagens e perfis sem ItemList, ProfilePage ou ProfessionalService",
          details:
            "Nenhuma página interna amostrada declara listagem (ItemList/CollectionPage) nem perfil (ProfilePage/Person/ProfessionalService). É o que permite a uma IA responder 'quem faz X em Y' citando o diretório.",
          recommendation:
            "Gerar ItemList nas páginas de categoria/cidade e ProfilePage + Person/ProfessionalService (com areaServed e knowsAbout) em cada perfil.",
        });
      }

      // 3. Perfis/listagens rasos
      const thin = internal.filter((p) => p.wordCount < 200);
      if (thin.length >= Math.ceil(internal.length * 0.6)) {
        findings.push({
          ruleKey: "diretorio.thin_pages",
          area: "seo",
          severity: "medio",
          category: "SEO / Conteúdo Único",
          url: thin[0].url,
          title: `${thin.length} páginas internas com menos de 200 palavras`,
          details:
            "Perfis e listagens que só repetem nome, cidade e telefone viram conteúdo quase duplicado em escala, e o Google deixa de indexar boa parte.",
          recommendation:
            "Exigir no cadastro um texto próprio do profissional (especialidades, obras, registro no conselho) e dar a cada categoria × cidade uma introdução única.",
        });
      }
    }

    // 4. CTA dos dois lados do marketplace
    const supply = hasSupplySideCta(context.pages);
    const demand = hasDemandSideCta(context.pages);
    if (!supply || !demand) {
      const missing = !supply && !demand ? "dos dois lados" : !supply ? "para o profissional se cadastrar" : "para quem quer contratar";
      findings.push({
        ruleKey: "diretorio.two_sided_cta_missing",
        area: "conversao",
        severity: "alto",
        category: "Conversão / Marketplace",
        url: home.url,
        title: `CTA ${missing} não detectado`,
        details:
          "Diretório vive de dois públicos: o profissional que entra (oferta) e quem procura e contata (demanda). Faltando um dos lados, o outro esvazia.",
        recommendation:
          "Ter na Home e nas listagens um 'Cadastre-se como profissional' e, em cada perfil, um 'Solicitar contato' rastreado no GA4.",
      });
    }

    return findings;
  },
};
