/**
 * CTAs por site — guardados em sites.vertical_config.ctas (JSONB).
 * Cada site tem os seus; o Gerador multicanal nunca usa CTA de outro site.
 */

export interface SiteCta {
  id: string;
  /** Rótulo curto que aparece no seletor do Gerador. */
  label: string;
  /** Link oficial do CTA (https://, /caminho, mailto: ou tel:). */
  url: string;
  /** Frase pronta que fecha o texto (blog, LinkedIn, carrossel). */
  copy: string;
}

export const MAX_SITE_CTAS = 8;

function asTrimmedString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/** Lê e higieniza vertical_config.ctas (aceita dado faltando ou malformado). */
export function readSiteCtas(verticalConfig: unknown): SiteCta[] {
  if (!verticalConfig || typeof verticalConfig !== "object") return [];
  const raw = (verticalConfig as Record<string, unknown>).ctas;
  if (!Array.isArray(raw)) return [];
  const out: SiteCta[] = [];
  raw.forEach((item, i) => {
    if (!item || typeof item !== "object") return;
    const r = item as Record<string, unknown>;
    const label = asTrimmedString(r.label);
    const url = asTrimmedString(r.url);
    if (!label || !url) return;
    out.push({
      id: asTrimmedString(r.id) || `cta-${i + 1}`,
      label,
      url,
      copy: asTrimmedString(r.copy),
    });
  });
  return out.slice(0, MAX_SITE_CTAS);
}

export function isValidCtaUrl(url: string): boolean {
  return /^(https?:\/\/\S+|\/\S*|mailto:\S+|tel:\S+)$/i.test(url.trim());
}

/**
 * O silo aceita bloco FAQPage? Decide pela regra de schema escrita no próprio silo
 * (antes era fixo no slug "preco" do rafaelmoura.net).
 */
export function siloAllowsFaq(schemaRule: string | null | undefined): boolean {
  const rule = (schemaRule ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
  if (!rule.includes("faqpage")) return false;
  // "sem FAQPage", "não usar FAQPage", "proibido FAQPage" → não permite
  return !/(sem|nao|proibid\w*|evitar)\s+(usar\s+)?(bloco\s+)?faqpage/.test(rule);
}
