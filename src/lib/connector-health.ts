import type { GoogleOAuthConnectionStatus } from "./types";

/** Depois de quantas horas sem sync OK o conector vira "atenção". */
export const STALE_AFTER_HOURS = 48;

export type ConnectorKey = "ga4" | "gsc";
export type ConnectorHealthStatus = "ok" | "atencao" | "caido" | "nao_conectado";

export interface ConnectorHealth {
  connector: ConnectorKey;
  label: string;
  status: ConnectorHealthStatus;
  lastOkAt: string | null;
  /** Mensagem amigável; nunca contém token. */
  lastError: string | null;
}

export const CONNECTOR_LABELS: Record<ConnectorKey, string> = {
  ga4: "GA4",
  gsc: "Search Console",
};

/**
 * Regra de status de UM conector.
 *
 * Entradas:
 * - tokenStatus: estado da conta Google do site ("connected" | "revoked" | "error" | null)
 * - configured: o site tem propriedade GA4/GSC escolhida?
 * - lastOkAt: data ISO do último sync bem-sucedido (ou null)
 * - lastError: mensagem do último sync que falhou (null se o último deu certo)
 * - now: "agora" (passado de fora para facilitar teste)
 *
 * Regras combinadas no briefing:
 * - "caido"  → token revogado/expirado OU o último sync falhou
 * - "atencao"→ último sync OK há mais de STALE_AFTER_HOURS
 * - "nao_conectado" → sem conta Google ou sem propriedade configurada
 * - "ok"     → o resto
 */
export function computeConnectorStatus(input: {
  tokenStatus: GoogleOAuthConnectionStatus["status"];
  configured: boolean;
  lastOkAt: string | null;
  lastError: string | null;
  now: Date;
}): ConnectorHealthStatus {
  const { tokenStatus, configured, lastOkAt, lastError, now } = input;
  // 1. Token revogado/expirado derruba tudo, mesmo que haja dado antigo.
  if (tokenStatus === "revoked" || tokenStatus === "error") return "caido";
  // 2. Nunca conectou ou sem propriedade escolhida.
  if (tokenStatus !== "connected" || !configured) return "nao_conectado";
  // 3. Último sync falhou (erro só fica gravado enquanto não houver um sync OK depois).
  if (lastError) return "caido";
  // 4. Conectado mas nunca sincronizou com sucesso: dado ainda não confiável.
  if (!lastOkAt) return "atencao";
  // 5. Sync OK, mas velho demais.
  const ageMs = now.getTime() - new Date(lastOkAt).getTime();
  if (ageMs > STALE_AFTER_HOURS * 3600_000) return "atencao";
  return "ok";
}

export function getConnectorHealth(
  oauth: GoogleOAuthConnectionStatus,
  config: { ga4PropertyId: string | null; gscSiteUrl: string | null; gscSiteUrlSaved?: boolean },
  now: Date = new Date()
): ConnectorHealth[] {
  // O endereço do Search Console vem preenchido com o domínio por padrão: só conta
  // como configurado se alguém escolheu ou se um sync com ele já funcionou.
  const gscConfigured = !!config.gscSiteUrl && (config.gscSiteUrlSaved !== false || !!oauth.gscLastOkAt);
  const rows: Array<[ConnectorKey, boolean, string | null, string | null]> = [
    ["ga4", !!config.ga4PropertyId, oauth.ga4LastOkAt ?? null, oauth.ga4LastError ?? null],
    ["gsc", gscConfigured, oauth.gscLastOkAt ?? null, oauth.gscLastError ?? null],
  ];
  return rows.map(([connector, configured, lastOkAt, connectorError]) => {
    // Erro de token vale para os dois conectores.
    const tokenDown = oauth.status === "revoked" || oauth.status === "error";
    const lastError = tokenDown ? oauth.lastError || "Conta Google desconectada." : connectorError;
    return {
      connector,
      label: CONNECTOR_LABELS[connector],
      status: computeConnectorStatus({
        tokenStatus: oauth.status,
        configured,
        lastOkAt,
        lastError,
        now,
      }),
      lastOkAt,
      lastError: lastError ? sanitizeError(lastError) : null,
    };
  });
}

/**
 * Prazo herdado do modo Teste do Google (refresh_token vencia em 7 dias).
 * O app já está Em produção; o relógio fica até o teste de um site piloto em 30/12/2026.
 */
export const GOOGLE_TEST_TOKEN_DAYS = 7;
/** A partir de quantos dias de conexão o aviso aparece (faltam 2 dias). */
export const GOOGLE_WARN_FROM_DAY = 5;

export interface GoogleExpiry {
  /** ok = sem aviso; aviso = vence em breve; expirada = venceu ou o Google já recusou; desconhecida = conexão antiga sem data. */
  state: "ok" | "aviso" | "expirada" | "desconhecida";
  /** Dias restantes (arredondado p/ cima); null se não dá para calcular. */
  daysLeft: number | null;
  /** Data ISO prevista do vencimento. */
  expiresAt: string | null;
}

/** Faltam poucos dias? Mesmo limite do aviso do painel; antes disso as telas não falam em validade. */
export function isGoogleExpiringSoon(daysLeft: number | null): daysLeft is number {
  return daysLeft !== null && daysLeft <= GOOGLE_TEST_TOKEN_DAYS - GOOGLE_WARN_FROM_DAY;
}

/** Calcula o aviso de expiração. Retorna null se não há conexão Google. */
export function getGoogleExpiry(
  oauth: GoogleOAuthConnectionStatus,
  now: Date = new Date()
): GoogleExpiry | null {
  if (!oauth.status) return null;
  const connectedMs = oauth.connectedAt ? new Date(oauth.connectedAt).getTime() : NaN;
  const expiresMs = Number.isNaN(connectedMs) ? null : connectedMs + GOOGLE_TEST_TOKEN_DAYS * 86_400_000;
  const expiresAt = expiresMs ? new Date(expiresMs).toISOString() : null;
  const daysLeft = expiresMs ? Math.ceil((expiresMs - now.getTime()) / 86_400_000) : null;

  // O Google já recusou o token: expirou de fato.
  if (oauth.status === "revoked") return { state: "expirada", daysLeft, expiresAt };
  if (oauth.status === "error") {
    // invalid_grant/expired com status "error" também é o Google recusando o token.
    if (/invalid_grant|expired|revoked/i.test(oauth.lastError ?? "")) {
      return { state: "expirada", daysLeft, expiresAt };
    }
    return null; // erro de rede/config não é expiração
  }
  if (daysLeft === null) return { state: "desconhecida", daysLeft: null, expiresAt: null };
  if (daysLeft <= 0) return { state: "expirada", daysLeft: 0, expiresAt };
  if (GOOGLE_TEST_TOKEN_DAYS - daysLeft >= GOOGLE_WARN_FROM_DAY) {
    return { state: "aviso", daysLeft, expiresAt };
  }
  return { state: "ok", daysLeft, expiresAt };
}

/** Remove qualquer coisa com cara de token antes de mostrar na tela. */
function sanitizeError(msg: string): string {
  return msg
    .replace(/(access_token|refresh_token|token)=([^&\s]+)/gi, "$1=***")
    .replace(/\bya29\.[\w-]+/g, "***")
    .replace(/\b1\/\/[\w-]+/g, "***")
    .slice(0, 200);
}

export function formatDayMonth(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}
