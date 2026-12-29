/**
 * Mensagens para a volta do Google (?google_error=...).
 * Analogia WP: os avisos que o admin mostra conforme o parâmetro da URL.
 */

/** Versão técnica (Onboarding e detalhe do admin no setup). */
export function translateOAuthError(code: string, detail?: string | null): string {
  switch (code) {
    case "oauth_not_configured":
      return "Credenciais Google OAuth 2.0 (GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET) ainda não foram configuradas no servidor (.env.local / Vercel).";
    case "encryption_key_missing":
      return "Chave OAUTH_ENCRYPTION_KEY (ou TOKEN_ENCRYPTION_KEY) não configurada no servidor.";
    case "access_denied":
      return "Autorização Google cancelada. Você pode clicar em 'Conectar Conta Google' novamente quando quiser.";
    case "missing_scopes":
      return "Nada foi salvo: faltou marcar a permissão do Analytics ou do Search Console na tela do Google. Conecte de novo e marque as duas.";
    case "invalid_state":
      return detail || "Sessão de autorização expirada ou inválida. Clique em 'Conectar Conta Google' novamente.";
    case "session_mismatch":
      return "A sessão de login mudou durante a autorização Google. Faça login novamente e repita o vínculo.";
    case "exchange_failed":
      return detail || "Falha ao concluir a troca de tokens com o Google. Confira se a URI de redirecionamento está cadastrada no Google Cloud Console.";
    default:
      return detail || `Não foi possível concluir a conexão com o Google (${code}).`;
  }
}

export interface OAuthProblem {
  title: string;
  text: string;
}

/** Versão para leigo (setup inicial): sem jargão e sem repassar o detalhe do Google. */
export function clientOAuthProblem(code: string): OAuthProblem {
  const nada = "Nada foi conectado";
  switch (code) {
    case "access_denied":
      return { title: nada, text: "A autorização foi cancelada. Você pode tentar de novo." };
    case "missing_scopes":
      return { title: nada, text: "Faltou uma permissão. Tente de novo e marque as duas: Analytics e Search Console." };
    case "invalid_state":
      return { title: nada, text: "A página demorou demais e a autorização venceu. Tente de novo." };
    case "session_mismatch":
    case "auth_required":
      return { title: nada, text: "O seu acesso ao Hub venceu ou mudou. Entre de novo e repita." };
    case "oauth_not_configured":
    case "encryption_key_missing":
      return { title: nada, text: "O Hub ainda não está pronto para conectar. Fale com a Moura Digital." };
    default:
      return { title: nada, text: "O Google não completou a conexão. Tente de novo; se repetir, fale com a Moura Digital." };
  }
}
