/**
 * Traduz a situação do Moura Conector em texto (client-safe).
 * Analogia WP: é o "Última sincronização" que um plugin mostra na tela dele.
 */
import { friendly } from "./watch-status";

export interface ConnectorState {
  connector: {
    created_at: string;
    revoked_at: string | null;
    last_received_at: string | null;
    connector_version: string | null;
  } | null;
  inventory: { received_at: string; wp_version: string | null; plugins: number; themes: number } | null;
}

export type ConnectorStage = "sem_chave" | "aguardando" | "em_dia" | "desatualizada" | "revogada";

/** O envio é diário: passou de 3 dias sem lista, algo parou. */
export const STALE_AFTER_MS = 3 * 24 * 3_600_000;

export function connectorStage({ connector }: ConnectorState, now: Date = new Date()): ConnectorStage {
  if (!connector) return "sem_chave";
  if (connector.revoked_at) return "revogada";
  if (!connector.last_received_at) return "aguardando";
  return now.getTime() - Date.parse(connector.last_received_at) > STALE_AFTER_MS ? "desatualizada" : "em_dia";
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function connectorLine(state: ConnectorState, now: Date = new Date()): string {
  const { connector, inventory } = state;
  switch (connectorStage(state, now)) {
    case "sem_chave":
      return "Nenhuma chave criada ainda.";
    case "revogada":
      return "Chave revogada: o Hub não aceita mais listas deste site.";
    case "aguardando":
      return "Aguardando a primeira lista com esta chave...";
    case "desatualizada":
      return `Última lista recebida ${friendly(new Date(connector!.last_received_at!), now)}. Confira se o conector está ativo.`;
    case "em_dia": {
      const when = friendly(new Date(connector!.last_received_at!), now);
      if (!inventory) return `Lista recebida ${when}.`;
      return `Lista recebida ${when}: ${count(inventory.plugins, "plugin", "plugins")} e ${count(inventory.themes, "tema", "temas")}.`;
    }
  }
}
