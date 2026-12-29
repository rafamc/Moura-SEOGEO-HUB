/**
 * Regras do setup inicial guiado (Começo > Conta Google > Seus dados > Pronto).
 * Analogia WP: o "assistente de configuração" que um plugin abre depois de ativado.
 */
import type { ConnectorHealth } from "./connector-health";
import type { GoogleOAuthConnectionStatus, UserRole } from "./types";

/**
 * Chave no user_metadata do login Supabase (≈ wp_usermeta): lista dos IDs de
 * site em que o usuário já saiu do setup ("Sair do setup" ou "Pular por agora").
 */
export const SETUP_DISMISSED_KEY = "setup_dismissed_sites";

export interface SetupContext {
  role: UserRole;
  siteId: string;
  /** Conta Google do site: null = nunca conectou; "revoked"/"error" = conectou e caiu. */
  googleStatus: GoogleOAuthConnectionStatus["status"];
  /** Saída de getConnectorHealth(): uma linha para GA4 e outra para Search Console. */
  connectors: ConnectorHealth[];
  dismissedSiteIds: string[];
}

/**
 * O setup deve abrir SOZINHO depois do login?
 * (Abrir pelo botão "Retomar configuração" não passa por aqui.)
 */
export function shouldShowSetup(ctx: SetupContext): boolean {
  // TODO(Rafael): escreva a regra aqui (5 a 10 linhas).
  // 1. Quem vê: só "client", ou o "admin" também?
  // 2. Já saiu deste site (ctx.dismissedSiteIds)? Então não reabre.
  // 3. O que é "falta configurar": só quem nunca conectou o Google
  //    (ctx.googleStatus === null) ou também quem conectou e não escolheu a
  //    propriedade (algum ctx.connectors com status "nao_conectado")?
  return false; // enquanto não houver regra, nunca abre sozinho
}

/** Guarda no navegador que o usuário saiu nesta sessão (rede de segurança se a gravação falhar). */
export const SETUP_LEFT_SESSION_KEY = "mch_setup_left:";

/** Lê a lista de sites "já saí do setup" do user_metadata, ignorando lixo. */
export function readDismissedSiteIds(metadata: Record<string, unknown> | undefined): string[] {
  const value = metadata?.[SETUP_DISMISSED_KEY];
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

/** Nada ligado: nenhum conector conectado. É quando o aviso fixo aparece. */
export function isNotConnected(connectors: ConnectorHealth[]): boolean {
  return connectors.length > 0 && connectors.every((c) => c.status === "nao_conectado");
}

export type SetupTone = "ok" | "pendente" | "neutro";

export interface SetupItem {
  name: string;
  description: string;
  badge: string;
  tone: SetupTone;
}

export type SetupConnection =
  | { state: "loading" }
  | { state: "error" }
  | { state: "ready"; googleStatus: SetupContext["googleStatus"]; connectors: ConnectorHealth[] };

const CONNECTOR_BADGES: Record<ConnectorHealth["status"], { badge: string; tone: SetupTone }> = {
  ok: { badge: "Conectado", tone: "ok" },
  atencao: { badge: "Aguardando dados", tone: "pendente" },
  caido: { badge: "Com problema", tone: "pendente" },
  nao_conectado: { badge: "Não conectado", tone: "pendente" },
};

/** As 3 linhas de status da tela de boas-vindas. Só "ready" pode mostrar "Conectado". */
export function buildSetupItems(connection: SetupConnection): SetupItem[] {
  const unknown = {
    badge: connection.state === "loading" ? "Verificando…" : "Sem informação",
    tone: "neutro" as SetupTone,
  };

  const connector = (key: ConnectorHealth["connector"]) => {
    if (connection.state !== "ready") return unknown;
    const found = connection.connectors.find((c) => c.connector === key);
    return CONNECTOR_BADGES[found?.status ?? "nao_conectado"];
  };

  const google = (): { badge: string; tone: SetupTone } => {
    if (connection.state !== "ready") return unknown;
    if (connection.googleStatus === "connected") return { badge: "Conectado", tone: "ok" };
    if (connection.googleStatus === null) return { badge: "Não conectado", tone: "pendente" };
    return { badge: "Reconectar", tone: "pendente" };
  };

  return [
    { name: "Conta Google", description: "A chave que libera a leitura dos dados", ...google() },
    { name: "Google Analytics", description: "Quantas pessoas visitam e entram em contato", ...connector("ga4") },
    { name: "Search Console", description: "Como o seu site aparece na busca do Google", ...connector("gsc") },
  ];
}
