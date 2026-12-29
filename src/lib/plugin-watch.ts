/**
 * Parte do vigia diário que cuida dos plugins e do Moura Conector (só servidor).
 * Só devolve os avisos: quem grava na fila e manda o e-mail é o security-watch.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { runPluginCheck, type PluginCheckResult } from "./plugin-check";
import type { WatchEvent } from "./security-watch";

const DAY_MS = 24 * 3_600_000;
/** Com 3 dias a tela já mostra "Desatualizada"; com 7, vale um e-mail. */
const STOPPED_AFTER_DAYS = 7;

interface ConnectorRow {
  created_at: string;
  revoked_at: string | null;
  last_received_at: string | null;
  watched_at: string | null;
  stopped_notified_at: string | null;
}

export interface PluginWatchResult {
  events: WatchEvent[];
  /** Chamar só depois de os avisos estarem gravados na fila: se falhar antes, amanhã avisa de novo. */
  commit: () => Promise<void>;
}

const NOTHING: PluginWatchResult = { events: [], commit: async () => {} };

export async function watchPlugins(
  supabase: SupabaseClient,
  siteId: string,
  deps: { check?: typeof runPluginCheck; now?: Date } = {}
): Promise<PluginWatchResult> {
  const now = deps.now ?? new Date();
  const at = now.toISOString();
  const { data, error } = await supabase
    .from("site_connectors")
    .select("created_at, revoked_at, last_received_at, watched_at, stopped_notified_at")
    .eq("site_id", siteId)
    .maybeSingle();
  if (error) throw new Error(`Erro ao ler site_connectors (migration 0018 aplicada?): ${error.message}`);
  if (!data) return NOTHING;
  const connector = data as ConnectorRow;

  const result: PluginCheckResult = await (deps.check ?? runPluginCheck)(supabase, siteId);
  if (!result.receivedAt) return NOTHING; // chave criada, mas o plugin nunca enviou nada

  const events: WatchEvent[] = [];
  const memory: Partial<ConnectorRow> = {};

  if (connector.watched_at) {
    const { opened, reopened, resolved } = result.changes;
    for (const c of opened) events.push({ kind: "novo", title: c.title, severity: c.severity, at });
    for (const c of reopened) events.push({ kind: "voltou", title: c.title, severity: c.severity, at });
    for (const c of resolved) events.push({ kind: "resolvido", title: c.title, severity: c.severity, at });
  } else if (result.found + result.clean + result.unknown > 0) {
    // Com a base fora do ar nada foi comparado: a primeira vez fica para amanhã.
    memory.watched_at = at;
  }

  // Chave nova zera last_received_at: conta a partir dela, para dar tempo de colar no WordPress.
  const since = Date.parse(connector.last_received_at ?? connector.created_at);
  const days = Math.floor((now.getTime() - since) / DAY_MS);
  const stopped = !connector.revoked_at && days >= STOPPED_AFTER_DAYS;
  if (stopped && !connector.stopped_notified_at) {
    events.push({ kind: "conector", title: `Nenhuma lista de plugins recebida há ${days} dias`, severity: null, at });
    memory.stopped_notified_at = at;
  } else if (!stopped && connector.stopped_notified_at) {
    memory.stopped_notified_at = null;
  }

  return {
    events,
    commit: async () => {
      if (Object.keys(memory).length === 0) return;
      const { error: saveError } = await supabase.from("site_connectors").update(memory).eq("site_id", siteId);
      if (saveError) throw new Error(`Erro ao salvar a memória do conector: ${saveError.message}`);
    },
  };
}
