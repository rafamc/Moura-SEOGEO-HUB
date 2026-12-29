/**
 * Regras de retenção dos dados do Google. Sem banco e sem rede: serve à rota e à tela.
 * Os prazos são os prometidos na seção 5 de /privacidade; mudou lá, muda aqui.
 */
export const RETENTION_DAYS = 90;
/** A partir de quantos dias antes do prazo o Painel começa a avisar. */
export const RETENTION_WARN_DAYS = 15;

/** Tabelas com números vindos do Google (API ou planilha exportada de lá). */
export const GOOGLE_DATA_TABLES = [
  "gsc_daily_metrics",
  "gsc_page_metrics",
  "gsc_query_metrics",
  "gsc_search_appearance",
  "ga4_contact_events",
  "ga4_ai_sessions",
] as const;

export type RetentionState = "conectado" | "no_prazo" | "vencendo" | "vencido" | "apagado" | "sem_conexao";

export interface Retention {
  state: RetentionState;
  /** Data ISO limite para apagar; só existe depois de um "Desconectar". */
  deadline: string | null;
  daysLeft: number | null;
}

export interface RetentionSite extends Retention {
  id: string;
  name: string;
  domain: string;
  disconnectedAt: string | null;
  purgedAt: string | null;
}

export function getRetention(
  input: { hasConnection: boolean; disconnectedAt: string | null; purgedAt: string | null },
  now: Date = new Date()
): Retention {
  const none = { deadline: null, daysLeft: null };
  // Com conexão (mesmo caída) nada se apaga: primeiro o cliente, ou você, clica em Desconectar.
  if (input.hasConnection) return { state: "conectado", ...none };
  if (!input.disconnectedAt) return { state: input.purgedAt ? "apagado" : "sem_conexao", ...none };

  const deadlineMs = new Date(input.disconnectedAt).getTime() + RETENTION_DAYS * 86_400_000;
  const daysLeft = Math.ceil((deadlineMs - now.getTime()) / 86_400_000);
  const state = daysLeft <= 0 ? "vencido" : daysLeft <= RETENTION_WARN_DAYS ? "vencendo" : "no_prazo";
  return { state, deadline: new Date(deadlineMs).toISOString(), daysLeft };
}
