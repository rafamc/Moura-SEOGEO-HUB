import type { VerticalAuditContext, VerticalAuditFinding, VerticalDefinition } from "./types";

function hasAnySchema(schemaTypes: string[], expected: string[]): boolean {
  const lower = new Set(schemaTypes.map((s) => s.toLowerCase()));
  return expected.some((e) => lower.has(e.toLowerCase()));
}

function hasClinicalSchema(schemaTypes: string[]): boolean {
  const lower = new Set(schemaTypes.map((s) => s.toLowerCase()));
  if (lower.has("medicalclinic") || lower.has("physician") || lower.has("dentist") || lower.has("medicalbusiness")) {
    return true;
  }
  return lower.has("person") && lower.has("localbusiness");
}

function hasClinicalEeatSignals(pages: VerticalAuditContext["pages"]): {
  hasRegistry: boolean;
  hasFormation: boolean;
} {
  const combined = pages.map((p) => p.bodyText).join("\n");
  const hasRegistry = /\b(CRP|CRM|CRO|CRN|CREFITO|COREN|CRF|CRFa)\b[\s:\/-]*\d*/i.test(combined);
  const hasFormation =
    /forma[çc][ãa]o|gradua[çc][ãa]o|p[óo]s-gradua[çc][ãa]o|especializa[çc][ãa]o|mestrado|doutorado|psic[óo]log[ao]|m[ée]dic[ao]|terapeuta|cl[íi]nic[ao]/i.test(
      combined
    );
  return { hasRegistry, hasFormation };
}

function hasTherapeuticApproachClarity(pages: VerticalAuditContext["pages"]): boolean {
  const combined = pages
    .map((p) => `${p.title} ${p.h1s.join(" ")} ${p.h2s.join(" ")} ${p.bodyText}`)
    .join("\n");
  return /abordagem|terapia|psicoterapia|tratamento|atendimento\s+(online|presencial)|tcc|cognitivo|psican[áa]lise|humanista|sist[êe]mica|acompanhamento|sess[õo]es|consulta/i.test(
    combined
  );
}

function hasSymptomOrPainCoverage(pages: VerticalAuditContext["pages"]): boolean {
  const combined = pages
    .map((p) => `${p.url} ${p.title} ${p.h1s.join(" ")} ${p.h2s.join(" ")}`)
    .join("\n");
  return /ansiedade|depress[ãa]o|estresse|burnout|luto|autoestima|relacionamento|sintoma|dor|tratamento|terapia|consulta|atendimento|sa[úu]de|bem-estar|sono|p[âa]nico|tdah/i.test(
    combined
  );
}

function hasWelcomingConversionCta(pages: VerticalAuditContext["pages"]): boolean {
  const ctaRegex =
    /agendar|marcar\s+(consulta|sess[ãa]o|hor[áa]rio)|whatsapp|falar\s+comigo|iniciar\s+terapia|atendimento|entre\s+em\s+contato|quero\s+agendar/i;
  return pages.some(
    (p) =>
      p.hasWhatsAppLink ||
      p.formsCount > 0 ||
      p.links.some((l) => ctaRegex.test(l.text) || /agend|contato|whatsapp/i.test(l.href))
  );
}

export const clinicaEspecialistaVertical: VerticalDefinition = {
  id: "clinica_especialista",
  label: "Clínica / Especialista",
  shortLabel: "Clínica / Especialista",
  description:
    "Psicologia, medicina, odontologia ou saúde especializada com foco em acolhimento, clareza de abordagem, E-E-A-T clínico (CRP/CRM) e agendamento.",
  defaultSilos: [
    {
      name: "Sintomas & Dores",
      slug: "sintomas-e-dores",
      role: "trafego",
      hub_url: "/",
      schema_rule: "MedicalWebPage / Article + FAQPage acolhedor",
      description: "Páginas e conteúdos dedicados às dores e sintomas que o paciente busca no Google e em IAs.",
    },
    {
      name: "Tratamentos & Abordagens",
      slug: "tratamentos-e-abordagens",
      role: "trafego",
      hub_url: "/",
      schema_rule: "MedicalSpecialty / Service + FAQPage",
      description: "Explicação clara de como funciona o atendimento, modalidades (online/presencial) e abordagem.",
    },
    {
      name: "Sobre & Formação",
      slug: "sobre-e-formacao",
      role: "autoridade",
      hub_url: "/",
      schema_rule: "MedicalClinic / Physician / Person com registro profissional",
      description: "Biografia, formação acadêmica, registro profissional (CRP/CRM) e filosofia de cuidado.",
    },
    {
      name: "Dúvidas Frequentes",
      slug: "duvidas-frequentes",
      role: "trafego",
      hub_url: "/",
      schema_rule: "FAQPage estruturado para buscas generativas",
      description: "Respostas objetivas sobre primeira sessão, duração, convênios/reembolso e agendamento.",
    },
  ],
  outboundPains: [
    "Site não comunica com clareza a abordagem terapêutica/clínica nem como funciona o atendimento",
    "Faltam páginas dedicadas por sintoma ou dor do paciente para captar buscas orgânicas e de IA",
    "Sinais E-E-A-T clínicos fracos (registro CRP/CRM, formação e experiência pouco evidentes)",
    "CTA de agendamento ou WhatsApp escondido, frio ou sem acolhimento imediato",
    "Ausência de Schema clínico (MedicalClinic, Physician, Service ou FAQPage)",
    "Google Business Profile e site desalinhados — pouca visibilidade para quem busca especialista",
    "Experiência lenta ou confusa no celular, principal canal de entrada de novos pacientes",
  ],
  expectedSchemas: {
    home: ["MedicalClinic", "Physician", "Person", "LocalBusiness"],
    internal: ["MedicalSpecialty", "Service", "FAQPage"],
    notes:
      "Valida credibilidade clínica e acolhimento. NUNCA exige schema de e-commerce (Product/Offer), catálogo técnico ou /llms.txt como erro crítico.",
  },
  auditRules(context: VerticalAuditContext): VerticalAuditFinding[] {
    const findings: VerticalAuditFinding[] = [];
    const home = context.pages.find((p) => p.isHome) ?? context.pages[0];
    if (!home) return findings;

    // 1. Clinical Schema on Home (MedicalClinic / Physician / Person+LocalBusiness)
    if (home.isHome && !hasClinicalSchema(home.schemaTypes)) {
      const detected = home.schemaTypes.length > 0 ? home.schemaTypes.join(", ") : "nenhum";
      findings.push({
        ruleKey: "clinica_especialista.schema_home_clinical",
        area: "geo",
        severity: "alto",
        category: "GEO / Schema Clínico",
        url: home.url,
        title: "Home sem Schema de Clínica ou Especialista (MedicalClinic / Physician)",
        details: `Para consultórios e especialistas, a Home deve declarar MedicalClinic, Physician (ou Person + LocalBusiness) em JSON-LD para reforçar autoridade médica/clínica em buscadores e IAs. Detectados: ${detected}.`,
        recommendation:
          "Adicionar JSON-LD MedicalClinic ou Physician com nome da especialista, especialidade, endereço/atendimento online, contato e credenciais.",
      });
    }

    // 2. Clinical E-E-A-T Signals (CRP/CRM + academic background)
    const eeat = hasClinicalEeatSignals(context.pages);
    if (!eeat.hasRegistry) {
      findings.push({
        ruleKey: "clinica_especialista.eeat_professional_registry",
        area: "geo",
        severity: "alto",
        category: "GEO / E-E-A-T Clínico",
        url: home.url,
        title: "Registro profissional (CRP/CRM/conselho) não detectado nas páginas amostradas",
        details:
          "Em temas de saúde e bem-estar (YMYL), Google e IAs valorizam a exibição explícita do registro de conselho profissional (ex.: CRP, CRM, CRO, CRN) visível no HTML.",
        recommendation:
          "Exibir o número do registro profissional (CRP/CRM) e a formação principal na Home, no rodapé institucional e na página Sobre.",
      });
    } else if (!eeat.hasFormation) {
      findings.push({
        ruleKey: "clinica_especialista.eeat_formation_detail",
        area: "geo",
        severity: "medio",
        category: "GEO / E-E-A-T Clínico",
        url: home.url,
        title: "Formação e experiência clínica pouco detalhadas no HTML inicial",
        details:
          "O registro profissional apareceu, mas há poucos sinais textuais de formação acadêmica, especialização ou experiência prática nas páginas analisadas.",
        recommendation:
          "Incluir resumo objetivo de graduação, especializações e linha de atuação clínica na Home e na página Sobre.",
      });
    }

    // 3. Clarity of therapeutic approach & symptom/pain landing pages
    if (!hasTherapeuticApproachClarity(context.pages)) {
      findings.push({
        ruleKey: "clinica_especialista.therapeutic_approach_clarity",
        area: "seo",
        severity: "medio",
        category: "SEO / Clareza Clínica",
        url: home.url,
        title: "Abordagem terapêutica e formato de atendimento pouco claros",
        details:
          "Não ficaram evidentes nas páginas analisadas a abordagem clínica adotada nem como funciona o atendimento (online/presencial, etapas da consulta).",
        recommendation:
          "Criar seção objetiva explicando a abordagem adotada, para quem o atendimento é indicado e como funciona a primeira sessão.",
      });
    }

    if (context.mode === "site_core" && !hasSymptomOrPainCoverage(context.pages)) {
      findings.push({
        ruleKey: "clinica_especialista.symptom_pages_coverage",
        area: "seo",
        severity: "medio",
        category: "SEO / Páginas por Dor",
        url: home.url,
        title: "Pouca cobertura de sintomas/dores nos títulos e H1/H2 amostrados",
        details:
          "Pacientes costumam buscar primeiro pelo sintoma ou dor (e não pelo nome técnico da especialidade). As URLs e títulos amostrados ainda exploram pouco essas buscas.",
        recommendation:
          "Estruturar landing pages ou artigos dedicados às principais dores e sintomas atendidos, com linguagem acolhedora e FAQ estruturado.",
      });
    }

    // 4. Optional FAQPage / MedicalSpecialty opportunity on internal pages (low/medium, never critical)
    const internalPages = context.pages.filter((p) => !p.isHome);
    if (
      internalPages.length > 0 &&
      !internalPages.some((p) => hasAnySchema(p.schemaTypes, ["MedicalSpecialty", "Service", "FAQPage"]))
    ) {
      findings.push({
        ruleKey: "clinica_especialista.internal_schema_opportunity",
        area: "geo",
        severity: "baixo",
        category: "GEO / Schema Clínico",
        url: internalPages[0].url,
        title: "Oportunidade: adicionar Schema Service/FAQPage nas páginas de atendimento",
        details:
          "As páginas internas analisadas não usam MedicalSpecialty, Service nem FAQPage, que ajudam IAs a resumir dúvidas frequentes de pacientes.",
        recommendation:
          "Adicionar bloco FAQPage ou Service nas páginas principais de tratamento e dúvidas frequentes.",
      });
    }

    // 5. Welcoming WhatsApp / Scheduling CTA
    if (!hasWelcomingConversionCta(context.pages)) {
      findings.push({
        ruleKey: "clinica_especialista.welcoming_cta_missing",
        area: "conversao",
        severity: "alto",
        category: "Conversão / Agendamento",
        url: home.url,
        title: "CTA acolhedor de agendamento ou WhatsApp não detectado",
        details:
          "Não foi encontrado link de WhatsApp, formulário de contato ou chamada clara para agendamento nas páginas amostradas.",
        recommendation:
          "Adicionar botão visível de WhatsApp ou agendamento (ex.: 'Agendar primeira conversa') acima da dobra e ao final de cada página de sintoma/tratamento.",
      });
    }

    // GUARDRAIL: Never demand Product/Offer e-commerce schema, technical catalog, or llms.txt as critical.
    return findings;
  },
};
