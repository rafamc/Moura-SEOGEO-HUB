/**
 * Classifica um evento de contato do GA4 para os cards e a tabela do Painel.
 * Só entra em "formulario" o que representa um envio; o resto é "outro".
 */
export type ContactKind = "whatsapp" | "formulario" | "outro";

const WHATSAPP_EVENTS = new Set(["clique_whatsapp", "whatsapp_click", "click_whatsapp"]);

const FORM_EVENTS = new Set([
  "generate_lead",
  "lead_contato_site",
  "form_submit",
  "orcamento_enviado",
  "pedido_cotacao",
]);

export function contactKind(eventName: string): ContactKind {
  if (WHATSAPP_EVENTS.has(eventName)) return "whatsapp";
  if (FORM_EVENTS.has(eventName)) return "formulario";
  return "outro";
}
