/**
 * Classifica um evento de contato do GA4 para os cards e a tabela do Painel.
 * Só entra em "formulario" o que representa um envio; o resto é "outro".
 */
export type ContactKind = "whatsapp" | "formulario" | "outro";

/** Nome que o Hub dá ao clique em link de WhatsApp que o GA4 registra sozinho (evento `click`). */
export const LINK_WHATSAPP = "link_whatsapp";

const WHATSAPP_EVENTS = new Set(["clique_whatsapp", "whatsapp_click", "click_whatsapp", LINK_WHATSAPP]);

/** Só links com destinatário: "compartilhar no WhatsApp" (wa.me/?text=) não é contato. */
export const REGEX_LINK_WHATSAPP =
  "^https?://(www\\.)?(wa\\.me/(message/|\\+?[0-9])|(api|web)\\.whatsapp\\.com/send/?\\?(.*&)?phone=(\\+|%2B)?[0-9])";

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

/** Filtro da GA4 Data API: eventos com nome conhecido + cliques em link de WhatsApp. */
export function filtroContatos(eventos: string[]) {
  return {
    orGroup: {
      expressions: [
        { filter: { fieldName: "eventName", inListFilter: { values: eventos } } },
        {
          andGroup: {
            expressions: [
              { filter: { fieldName: "eventName", stringFilter: { matchType: "EXACT", value: "click" } } },
              {
                filter: {
                  fieldName: "linkUrl",
                  stringFilter: { matchType: "PARTIAL_REGEXP", value: REGEX_LINK_WHATSAPP, caseSensitive: false },
                },
              },
            ],
          },
        },
      ],
    },
  };
}

interface LinhaGa4 {
  dimensionValues?: Array<{ value?: string }>;
  metricValues?: Array<{ value?: string }>;
}

/**
 * Troca o `click` do GA4 por LINK_WHATSAPP. Se o site já manda um evento próprio de WhatsApp
 * no período, o `click` sai: é o mesmo toque e contaria em dobro.
 * `posNome` = posição de eventName nas dimensões da consulta.
 */
export function ajustarContatos<T extends LinhaGa4>(linhas: T[], posNome: number, eventos: string[]): T[] {
  // Site que cadastrou "click" como contato: vale a escolha dele, sem renomear.
  if (eventos.includes("click")) return linhas;
  const nome = (l: T) => l.dimensionValues?.[posNome]?.value ?? "";
  const temProprio = linhas.some((l) => contactKind(nome(l)) === "whatsapp" && Number(l.metricValues?.[0]?.value ?? 0) > 0);
  return linhas.flatMap((l) => {
    if (nome(l) !== "click") return [l];
    if (temProprio) return [];
    return [{ ...l, dimensionValues: l.dimensionValues!.map((d, i) => (i === posNome ? { ...d, value: LINK_WHATSAPP } : d)) }];
  });
}
