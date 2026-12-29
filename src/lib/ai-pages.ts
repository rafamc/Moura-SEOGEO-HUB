import type { SupabaseClient } from "@supabase/supabase-js";

/** O GA4 manda "(not set)" quando não sabe a página de entrada. */
export const SEM_PAGINA = "(not set)";

export interface LinhaIa {
  source_name: string;
  sessions: number;
  contact_events: number;
  landing_page?: string | null;
}

export interface PaginaIa {
  pagina: string;
  titulo: string | null;
  sessoes: number;
  contatos: number;
}

export interface OrigemIa {
  nome: string;
  sessoes: number;
  contatos: number;
  paginas: PaginaIa[];
}

export interface VisitasIa {
  total: OrigemIa;
  origens: OrigemIa[];
}

const NOMES_IA: Array<[RegExp, string]> = [
  [/chatgpt|openai/i, "ChatGPT"],
  [/perplexity/i, "Perplexity"],
  [/claude/i, "Claude"],
  [/gemini/i, "Gemini"],
  [/copilot/i, "Copilot"],
  [/deepseek/i, "DeepSeek"],
  [/meta\.ai/i, "Meta AI"],
  [/you\.com/i, "You.com"],
];

const nomeDaIa = (origem: string) => NOMES_IA.find(([re]) => re.test(origem))?.[1] ?? origem;

// TODO(Rafael): a ordem da tabela é decisão sua. Hoje: mais sessões primeiro.
// Outra opção: quem traz contato primeiro (b.contatos - a.contatos || b.sessoes - a.sessoes).
const ordenarPaginas = (a: PaginaIa, b: PaginaIa) => b.sessoes - a.sessoes;

function somar(nome: string, linhas: LinhaIa[], titulos: Map<string, string>): OrigemIa {
  const paginas = new Map<string, PaginaIa>();
  let sessoes = 0;
  let contatos = 0;
  for (const l of linhas) {
    sessoes += Number(l.sessions || 0);
    contatos += Number(l.contact_events || 0);
    // Linha gravada antes da coluna existir não tem página: conta no total, não na tabela.
    if (!l.landing_page) continue;
    const p = paginas.get(l.landing_page) ?? {
      pagina: l.landing_page,
      titulo: titulos.get(l.landing_page) ?? null,
      sessoes: 0,
      contatos: 0,
    };
    p.sessoes += Number(l.sessions || 0);
    p.contatos += Number(l.contact_events || 0);
    paginas.set(l.landing_page, p);
  }
  return { nome, sessoes, contatos, paginas: Array.from(paginas.values()).sort(ordenarPaginas) };
}

export function montarVisitasIa(linhas: LinhaIa[], titulos: Map<string, string>): VisitasIa {
  const porIa = new Map<string, LinhaIa[]>();
  for (const l of linhas) {
    const nome = nomeDaIa(l.source_name);
    porIa.set(nome, [...(porIa.get(nome) ?? []), l]);
  }
  return {
    total: somar("Todas as IAs", linhas, titulos),
    origens: Array.from(porIa, ([nome, doNome]) => somar(nome, doNome, titulos)).sort(
      (a, b) => b.sessoes - a.sessoes
    ),
  };
}

/**
 * Grava as sessões de IA.
 * Quem chama apaga as linhas antigas antes, então um erro aqui deixaria o site sem os dados:
 * se o banco ainda não tiver a coluna `landing_page` (migration 0012), grava sem ela.
 */
export async function insertAiSessions(
  client: SupabaseClient,
  rows: Array<Record<string, unknown>>
): Promise<{ error: { message: string } | null }> {
  if (rows.length === 0) return { error: null };
  const { error } = await client.from("ga4_ai_sessions").insert(rows);
  if (error?.code === "PGRST204" && error.message.includes("landing_page")) {
    const semPagina = rows.map((row) => {
      const copy = { ...row };
      delete copy.landing_page;
      return copy;
    });
    return client.from("ga4_ai_sessions").insert(semPagina);
  }
  return { error };
}
