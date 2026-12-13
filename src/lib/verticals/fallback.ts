import type { VerticalAuditContext, VerticalAuditFinding, VerticalDefinition } from "./types";

export const genericFallbackVertical: VerticalDefinition = {
  id: "generico",
  label: "Negócio Geral (Fallback)",
  shortLabel: "Geral",
  description: "Perfil genérico seguro usado como fallback caso uma vertical ainda não esteja cadastrada.",
  defaultSilos: [
    {
      name: "Serviços",
      slug: "servicos",
      role: "trafego",
      hub_url: "/",
      schema_rule: "Service / Organization",
      description: "Páginas principais de serviços e oferta.",
    },
    {
      name: "Dúvidas & Decisão",
      slug: "duvidas-e-decisao",
      role: "trafego",
      hub_url: "/",
      schema_rule: "Article + FAQPage opcional",
      description: "Conteúdos que respondem dúvidas comerciais e comparativos.",
    },
    {
      name: "Blog & SEO",
      slug: "blog-e-seo",
      role: "trafego",
      hub_url: "/",
      schema_rule: "Article / BlogPosting",
      description: "Conteúdo educacional para aquisição orgânica.",
    },
    {
      name: "Sobre & Autoridade",
      slug: "sobre-e-autoridade",
      role: "autoridade",
      hub_url: "/",
      schema_rule: "Organization / Person",
      description: "História, provas sociais e diferenciais da empresa.",
    },
  ],
  outboundPains: [
    "Site fora das novas regras do Google e buscas em IA (GEO/AEO)",
    "Tem visitas orgânicas, mas não gera contatos ou pedidos de orçamento",
    "Queda de tráfego orgânico ou baixa visibilidade nos buscadores",
    "Site desatualizado, lento ou com falhas técnicas de indexação",
    "Ausência de dados estruturados (JSON-LD) para explicar a empresa às IAs",
    "CTA de contato/WhatsApp pouco visível ou sem rastreamento no GA4",
  ],
  expectedSchemas: {
    home: ["Organization", "LocalBusiness", "Person"],
    internal: ["WebPage", "Article", "Service"],
    notes: "Perfil genérico: valida apenas entidade básica e presença de canal de contato.",
  },
  auditRules(context: VerticalAuditContext): VerticalAuditFinding[] {
    const findings: VerticalAuditFinding[] = [];
    const home = context.pages.find((p) => p.isHome) ?? context.pages[0];
    if (!home) return findings;

    if (home.isHome && home.schemaTypes.length === 0) {
      findings.push({
        ruleKey: "generico.schema_home_missing",
        area: "geo",
        severity: "medio",
        category: "GEO / Schema",
        url: home.url,
        title: "Home sem dados estruturados (JSON-LD)",
        details: "Nenhum bloco application/ld+json válido foi encontrado na página inicial.",
        recommendation: "Adicionar JSON-LD básico de Organization/LocalBusiness ou Person na Home.",
      });
    }

    const hasContact = context.pages.some(
      (p) =>
        p.hasWhatsAppLink ||
        p.formsCount > 0 ||
        p.hasTelOrMailLink ||
        p.links.some((l) => /contato|orcamento|whatsapp/i.test(`${l.href} ${l.text}`))
    );
    if (!hasContact) {
      findings.push({
        ruleKey: "generico.contact_cta_missing",
        area: "conversao",
        severity: "alto",
        category: "Conversão / CTA",
        url: home.url,
        title: "Canal claro de contato não detectado nas páginas amostradas",
        details:
          "Não foi localizado formulário, link de WhatsApp, telefone ou página de contato evidente nas páginas auditadas.",
        recommendation: "Adicionar CTA visível de contato ou orçamento no cabeçalho e nas páginas principais.",
      });
    }

    return findings;
  },
};
