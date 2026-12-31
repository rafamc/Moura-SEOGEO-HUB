/** Regras do registro de leads. Sem banco e sem rede: serve à rota e à tela. Espelha a migration 0022. */

export const ETAPAS = ["contato", "proposta", "fechou", "perdeu"] as const;
export type Etapa = (typeof ETAPAS)[number];
export const NOME_ETAPA: Record<Etapa, string> = { contato: "Contato", proposta: "Proposta", fechou: "Fechou", perdeu: "Perdeu" };

export type Origem = "formulario" | "whatsapp" | "telefone" | "indicacao" | "outro";
export const NOME_ORIGEM: Record<Origem, string> = {
  formulario: "Formulário",
  whatsapp: "WhatsApp",
  telefone: "Telefone",
  indicacao: "Indicação",
  outro: "Outro",
};

/** minimo: só nome, contato, etapa, origem e datas. */
export type ModoLeads = "minimo" | "completo";

/** Site de saúde (sites.business_vertical) nunca usa o modo completo: a mensagem pode trazer dado de saúde. */
export const ehSiteDeSaude = (vertical: string | null | undefined) => vertical === "clinica_especialista";

export const MAX_NOTA = 1000;

export interface Lead {
  id: string;
  source: Origem;
  stage: Etapa;
  name: string;
  phone: string | null;
  email: string | null;
  company: string | null;
  message: string | null;
  note: string | null;
  page_path: string | null;
  mail_failed: boolean;
  arrived_at: string;
  lead_events: { stage: Etapa; at: string }[];
}

export interface RespostaLeads {
  ligado: boolean;
  modo: ModoLeads;
  leads: Lead[];
  totais: Record<Etapa, number>;
  /** Última limpeza dos 12 meses, feita pelo vigia diário em todos os sites. null = ainda não rodou. */
  limpeza: { em: string; apagados: number } | null;
}

/** O vigia roda uma vez por dia: mais de 2 dias sem limpeza é sinal de problema. */
export const limpezaAtrasada = (em: string, agora: Date) => agora.getTime() - Date.parse(em) > 2 * 24 * 3_600_000;

export const ehEtapa = (v: unknown): v is Etapa => ETAPAS.includes(v as Etapa);

/** Link para abrir a conversa. null = o número não parece um celular ou fixo completo. */
export function linkWhatsApp(phone: string | null): string | null {
  const digitos = (phone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (/^\+/.test((phone ?? "").trim())) return digitos.length >= 8 && digitos.length <= 15 ? `https://wa.me/${digitos}` : null;
  if (digitos.length === 10 || digitos.length === 11) return `https://wa.me/55${digitos}`;
  return /^55\d{10,11}$/.test(digitos) ? `https://wa.me/${digitos}` : null;
}

/* ---------- Registro manual ---------- */

/** "formulario" fica de fora: esse só entra pelo Moura Conector. */
export const ORIGENS_MANUAIS = ["whatsapp", "telefone", "indicacao", "outro"] as const satisfies readonly Origem[];
export type OrigemManual = (typeof ORIGENS_MANUAIS)[number];

export interface NovoLead {
  source: OrigemManual;
  stage: Etapa;
  name: string;
  phone: string | null;
  email: string | null;
  company: string | null;
  note: string | null;
  arrived_at: string;
}

/** AAAA-MM-DD no horário de Brasília. */
export const diaEmBrasilia = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

/** Confere o que veio da janela "Registrar contato". No modo mínimo, empresa e anotação são descartadas. */
export function validarNovoLead(raw: Record<string, unknown>, modo: ModoLeads, agora: Date): { lead: NovoLead } | { error: string } {
  const texto = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");
  const name = texto(raw.name).replace(/\s+/g, " ");
  const phone = texto(raw.phone);
  const email = texto(raw.email);
  const company = modo === "completo" ? texto(raw.company) : "";
  const note = modo === "completo" ? texto(raw.note) : "";

  if (!name) return { error: "Escreva o nome da pessoa." };
  if (name.length > 200) return { error: "O nome passa de 200 letras." };
  if (!phone && !email) return { error: "Escreva um telefone ou um e-mail." };
  if (phone && (phone.length > 60 || phone.replace(/\D/g, "").length < 8)) return { error: "O telefone parece incompleto. Confira os números." };
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return { error: "O e-mail parece incompleto. Confira o endereço." };
  if (company.length > 200) return { error: "O nome da empresa passa de 200 letras." };
  if (note.length > MAX_NOTA) return { error: `A anotação passa de ${MAX_NOTA} letras.` };
  const source = ORIGENS_MANUAIS.find((o) => o === raw.source);
  if (!source) return { error: "Escolha por onde a pessoa chegou." };
  if (!ehEtapa(raw.stage)) return { error: "Escolha a etapa." };

  const dia = texto(raw.day);
  // Meio-dia de Brasília: a data não muda de dia em nenhum fuso do Brasil.
  const quando = /^\d{4}-\d{2}-\d{2}$/.test(dia) ? new Date(`${dia}T12:00:00-03:00`) : null;
  // 2026-02-31 vira 3 de março no JavaScript: só vale se voltar igual.
  if (!quando || Number.isNaN(quando.getTime()) || diaEmBrasilia(quando) !== dia) return { error: "Confira o dia do contato." };
  const hoje = diaEmBrasilia(agora);
  if (dia > hoje) return { error: "O dia do contato ainda não chegou." };
  if (dia < "2000-01-01") return { error: "Confira o ano do contato." };

  return {
    lead: {
      source, stage: raw.stage, name,
      phone: phone || null, email: email || null, company: company || null, note: note || null,
      arrived_at: (dia === hoje ? agora : quando).toISOString(),
    },
  };
}
