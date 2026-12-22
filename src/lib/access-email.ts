/** Erro devolvido pelo Supabase Auth ao tentar enviar o e-mail. */
export interface SendError {
  status?: number; // ex.: 429 = muitos envios
  code?: string; // ex.: "over_email_send_rate_limit"
  message: string; // texto original, em inglês
}

/**
 * Traduz a falha do envio para a frase que aparece na tela /usuarios.
 *
 * Cada caso diz o que fazer em seguida: esperar, usar a senha pelo WhatsApp
 * ou conferir o SMTP no Supabase.
 */
export function describeSendError(error: SendError): string {
  const text = `${error.code ?? ""} ${error.message}`.toLowerCase();
  if (error.status === 429 || text.includes("rate_limit") || text.includes("rate limit")) {
    return "Muitos envios seguidos. Espere alguns minutos ou troque a senha e mande pelo WhatsApp.";
  }
  if (text.includes("smtp") || text.includes("sending") || text.includes("email_provider")) {
    return "O servidor de e-mail recusou a mensagem. Confira o SMTP no Supabase (senha da caixa ola@rafaelmoura.net e validade do plano).";
  }
  if (text.includes("not found") || text.includes("signups not allowed")) {
    return "Este e-mail não tem conta no Hub. Crie o acesso primeiro.";
  }
  return `O Supabase recusou o envio: ${error.message}`;
}
