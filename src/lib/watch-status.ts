/**
 * Traduz a memória do vigia diário no texto do cartão da /seguranca (client-safe).
 * Analogia WP: é a linha "Última execução do cron" do plugin, já em português.
 */
export interface WatchState {
  last_run_at: string | null;
  down_since: string | null;
  last_error: string | null;
}

export interface WatchStatusView {
  tone: "info" | "warning" | "neutral";
  badge: string;
  line: string;
  note: string;
}

const HOUR = 3_600_000;
/** O cron é diário: passou de 30 h sem rodar, algo parou (folga de 6 h). */
const LATE_AFTER_MS = 30 * HOUR;
const TZ = "America/Sao_Paulo";

const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });

function clock(d: Date): string {
  const [h, m] = d.toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).split(":");
  return `${Number(h)}h${m}`;
}

function daysBetween(from: Date, to: Date): number {
  return Math.round((Date.parse(dayKey(to)) - Date.parse(dayKey(from))) / (24 * HOUR));
}

function dateAndClock(d: Date): string {
  return `${d.toLocaleDateString("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit" })}, ${clock(d)}`;
}

export function friendly(d: Date, now: Date): string {
  const days = daysBetween(d, now);
  if (days <= 0) return `hoje, ${clock(d)}`;
  if (days === 1) return `ontem, ${clock(d)}`;
  return `há ${days} dias`;
}

export function watchStatusView(state: WatchState | null, now: Date = new Date()): WatchStatusView {
  if (!state?.last_run_at) {
    return {
      tone: "neutral",
      badge: "Aguardando",
      line: "O vigia ainda não verificou este site",
      note: "A primeira verificação só registra a situação atual.",
    };
  }
  const lastRun = new Date(state.last_run_at);
  // Atrasado vem antes de tudo: com o cron parado, as outras informações estão velhas.
  if (now.getTime() - lastRun.getTime() > LATE_AFTER_MS) {
    return {
      tone: "warning",
      badge: "Atrasado",
      line: `Última verificação automática: ${friendly(lastRun, now)}`,
      note: "O agendamento pode ter parado. Confira o Cron Job na Hostinger.",
    };
  }
  if (state.last_error) {
    return {
      tone: "warning",
      badge: "Falhou",
      line: `A verificação automática falhou: ${friendly(lastRun, now)}`,
      note: "O vigia tenta de novo amanhã. Você pode usar Atualizar verificação agora.",
    };
  }
  if (state.down_since) {
    return {
      tone: "warning",
      badge: "Fora do ar",
      line: `Sem resposta desde ${dateAndClock(new Date(state.down_since))}`,
      note: "Os alertas antigos continuam como estavam.",
    };
  }
  return {
    tone: "info",
    badge: "Ativo",
    line: `Última verificação automática: ${friendly(lastRun, now)}`,
    note: "Roda todo dia às 6h. Você recebe um e-mail só quando algo muda.",
  };
}
