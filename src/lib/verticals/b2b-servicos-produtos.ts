import type { VerticalAuditContext, VerticalAuditFinding, VerticalDefinition } from "./types";

function hasAnySchema(schemaTypes: string[], expected: string[]): boolean {
  const lower = new Set(schemaTypes.map((s) => s.toLowerCase()));
  return expected.some((e) => lower.has(e.toLowerCase()));
}

function hasStandardsOrCertifications(pages: VerticalAuditContext["pages"]): boolean {
  const combined = pages.map((p) => p.bodyText).join("\n");
  return /\b(ISO\s*\d*|RBC|INMETRO|ABNT|NBR|NR-?\d+|IPEM|certifica[çc][ãa]o|certificado|acredita[çc][ãa]o|rastre[áa]vel|norma[s]?\s+t[ée]cnica|laudo\s+t[ée]cnico|garantia\s+da\s+qualidade)\b/i.test(
    combined
  );
}

function hasQuoteOrCommercialCta(pages: VerticalAuditContext["pages"]): boolean {
  const quoteRegex =
    /cota[çc][ãa]o|or[çc]amento|solicitar\s+(or[çc]amento|cota[çc][ãa]o|proposta)|falar\s+com\s+(consultor|especialista|vendas|comercial)|whatsapp|pedir\s+or[çc]amento|contato\s+comercial/i;
  return pages.some(
    (p) =>
      p.hasWhatsAppLink ||
      p.formsCount > 0 ||
      p.links.some((l) => quoteRegex.test(l.text) || /cotacao|orcamento|contato|whatsapp/i.test(l.href)) ||
      quoteRegex.test(p.bodyText)
  );
}

function hasTechnicalServiceExplanation(pages: VerticalAuditContext["pages"]): boolean {
  const combined = pages
    .map((p) => `${p.title} ${p.h1s.join(" ")} ${p.h2s.join(" ")} ${p.bodyText}`)
    .join("\n");
  return /calibra[çc][ãa]o|instrumento|manuten[çc][ãa]o|ensaio|medi[çc][ãa]o|para\s+que\s+serve|como\s+funciona|especifica[çc][ãa]o|aplica[çc][ãa]o|servi[çc]o[s]?\s+t[ée]cnico|solu[çc][õo]es\s+industriais|equipamento/i.test(
    combined
  );
}

export const b2bServicosProdutosVertical: VerticalDefinition = {
  id: "b2b_servicos_produtos",
  label: "B2B Serviços & Produtos",
  shortLabel: "B2B Técnico",
  description:
    "Indústria, calibração, engenharia, logística e serviços técnicos B2B com foco em páginas de serviço/instrumento, normas/certificações e funil Clique → Cotação.",
  defaultSilos: [
    {
      name: "Serviços & Calibração",
      slug: "servicos-e-calibracao",
      role: "trafego",
      hub_url: "/",
      schema_rule: "Service / Organization + BreadcrumbList",
      description: "Páginas comerciais e técnicas dos serviços prestados pela empresa.",
    },
    {
      name: "Instrumentos & Normas",
      slug: "instrumentos-e-normas",
      role: "trafego",
      hub_url: "/",
      schema_rule: "Service ou Product técnico (sem exigência de Offer/preço público)",
      description: "Páginas explicativas por instrumento/produto: para que serve, quando calibrar e normas aplicáveis.",
    },
    {
      name: "Certificações & Qualidade",
      slug: "certificacoes-e-qualidade",
      role: "autoridade",
      hub_url: "/",
      schema_rule: "Organization com acreditações (RBC/Inmetro/ISO)",
      description: "Provas técnicas, acreditações, rastreabilidade e estrutura do laboratório/empresa.",
    },
    {
      name: "Solicitar Cotação",
      slug: "solicitar-cotacao",
      role: "trafego",
      hub_url: "/",
      schema_rule: "ContactPage / Service com CTA direto de orçamento",
      description: "Páginas de conversão B2B, escopo de orçamento e canais comerciais.",
    },
  ],
  outboundPains: [
    "Páginas técnicas rasas — não explicam para que serve o instrumento/serviço nem normas atendidas",
    "Site gera visitas B2B no Google, mas não converte em Pedidos de Cotação / Orçamento",
    "Certificações e acreditações (ISO, RBC, Inmetro) pouco destacadas para compradores e IAs",
    "Ausência de Schema B2B (Organization/LocalBusiness, Service/Product técnico e BreadcrumbList)",
    "Catálogo de serviços/equipamentos sem páginas dedicadas e indexáveis por demanda",
    "Botão de Solicitar Cotação ou WhatsApp comercial ausente nas páginas internas de serviço",
    "Site desatualizado, lento ou sem rastreamento real de pedidos de orçamento no GA4",
  ],
  expectedSchemas: {
    home: ["Organization", "LocalBusiness"],
    internal: ["Service", "Product", "BreadcrumbList"],
    notes:
      "Valida Organization/LocalBusiness na Home e Service/Product/BreadcrumbList nas internas. NUNCA exige Offer com preço público nem carrinho de e-commerce.",
  },
  auditRules(context: VerticalAuditContext): VerticalAuditFinding[] {
    const findings: VerticalAuditFinding[] = [];
    const home = context.pages.find((p) => p.isHome) ?? context.pages[0];
    if (!home) return findings;

    // 1. Organization / LocalBusiness Schema on Home
    if (home.isHome && !hasAnySchema(home.schemaTypes, ["Organization", "LocalBusiness", "Corporation"])) {
      const detected = home.schemaTypes.length > 0 ? home.schemaTypes.join(", ") : "nenhum";
      findings.push({
        ruleKey: "b2b.schema_home_organization",
        area: "geo",
        severity: "alto",
        category: "GEO / Schema B2B",
        url: home.url,
        title: "Home sem Schema Organization ou LocalBusiness",
        details: `Para empresas B2B de serviços e produtos técnicos, a Home precisa declarar Organization e/ou LocalBusiness em JSON-LD com área atendida e canais comerciais. Detectados: ${detected}.`,
        recommendation:
          "Inserir JSON-LD Organization/LocalBusiness com razão social/marca, telefone/WhatsApp comercial, endereço ou área de cobertura e lista de serviços principais.",
      });
    }

    // 2. Internal Service / Product / BreadcrumbList schema (NO Offer/price required!)
    const internalPages = context.pages.filter((p) => !p.isHome);
    if (internalPages.length > 0) {
      const hasB2bInternalSchema = internalPages.some((p) =>
        hasAnySchema(p.schemaTypes, ["Service", "Product", "BreadcrumbList"])
      );
      if (!hasB2bInternalSchema) {
        findings.push({
          ruleKey: "b2b.schema_internal_service_breadcrumb",
          area: "geo",
          severity: "medio",
          category: "GEO / Schema B2B",
          url: internalPages[0].url,
          title: "Páginas internas sem Schema Service, Product técnico ou BreadcrumbList",
          details:
            "Nenhuma das páginas internas amostradas declara Service, Product (sem preço público) nem BreadcrumbList em JSON-LD, reduzindo a clareza do catálogo técnico para buscadores e IAs.",
          recommendation:
            "Implementar BreadcrumbList e Service (ou Product técnico sem Offer/preço) nas páginas de serviços e instrumentos.",
        });
      }
    }

    // 3. Technical certifications / standards mentions (RBC / Inmetro / ISO / normas)
    if (!hasStandardsOrCertifications(context.pages)) {
      findings.push({
        ruleKey: "b2b.certifications_standards_signal",
        area: "geo",
        severity: "medio",
        category: "GEO / Autoridade Técnica",
        url: home.url,
        title: "Normas técnicas ou certificações (ISO/RBC/Inmetro/ABNT) não detectadas",
        details:
          "Compradores B2B e agentes de IA usam normas, acreditações e rastreabilidade como critério principal de confiança técnica. Nenhum sinal explícito foi encontrado nas páginas amostradas.",
        recommendation:
          "Destacar em texto indexável (não apenas em selos/imagens) as normas atendidas, certificações, rastreabilidade e escopo de qualidade.",
      });
    }

    // 4. Technical explanation depth on internal pages
    if (internalPages.length > 0) {
      const thinTechnical = internalPages.filter((p) => p.wordCount < 160);
      if (thinTechnical.length >= Math.ceil(internalPages.length * 0.6)) {
        findings.push({
          ruleKey: "b2b.thin_technical_pages",
          area: "seo",
          severity: "medio",
          category: "SEO / Conteúdo Técnico",
          url: thinTechnical[0].url,
          title: `${thinTechnical.length} páginas internas com pouco texto técnico indexável`,
          details: `Páginas com menos de 160 palavras (${thinTechnical
            .slice(0, 3)
            .map((p) => `${p.url} (${p.wordCount} palavras)`)
            .join(", ")}) dificultam ranqueamento para buscas técnicas de instrumentos/serviços.`,
          recommendation:
            "Enriquecer cada página técnica explicando para que serve, quando executar/calibrar, diferenciais do processo, normas atendidas e perguntas frequentes.",
        });
      } else if (!hasTechnicalServiceExplanation(context.pages)) {
        findings.push({
          ruleKey: "b2b.technical_context_weak",
          area: "seo",
          severity: "baixo",
          category: "SEO / Conteúdo Técnico",
          url: home.url,
          title: "Explicação técnica dos serviços/equipamentos pouco explícita",
          details:
            "As páginas amostradas trazem poucos termos explicativos de aplicação técnica (para que serve, especificação, processo, manutenção ou calibração).",
          recommendation:
            "Incluir blocos objetivos explicando a aplicação prática e o processo técnico de cada serviço oferecido.",
        });
      }
    }

    // 5. Quote / Budget Conversion CTA (NEVER require public price or shopping cart!)
    if (!hasQuoteOrCommercialCta(context.pages)) {
      findings.push({
        ruleKey: "b2b.quote_cta_missing",
        area: "conversao",
        severity: "alto",
        category: "Conversão / Cotação B2B",
        url: home.url,
        title: "CTA claro de Pedido de Cotação / Orçamento não detectado",
        details:
          "No modelo B2B técnico, o objetivo principal é converter visitas em pedidos de cotação. Não foram detectados formulários de orçamento, WhatsApp comercial nem CTAs claros de cotação nas páginas amostradas.",
        recommendation:
          "Inserir botão fixo ou destaque acima da dobra para 'Solicitar Cotação / Orçamento' (formulário rápido ou WhatsApp comercial) na Home e em todas as páginas técnicas.",
      });
    }

    // GUARDRAIL: Never accuse missing public price (Offer.price) or shopping cart!
    return findings;
  },
};
