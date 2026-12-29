/** Presença local (só servidor): telefone, endereço e mapa na página inicial e nas páginas de contato. */
import * as cheerio from "cheerio";
import type { SinaisLocal } from "./checklist";

const MAX_CONTATO = 2;
const PAGINA_DE_CONTATO = /contato|contact|localiza|onde-estamos|como-chegar|unidades/i;
const MAPA =
  /google\.[a-z.]+\/maps|maps\.google\.|maps\.app\.goo\.gl|goo\.gl\/maps|share\.google\/|g\.page\/(?!r\/[^"'\s]*review)|waze\.com|openstreetmap\.org|maps\.googleapis\.com\/maps\/api/i;
const CEP = /\b\d{2}\.?\d{3}-\d{3}\b|\bCEP:?\s*\d{8}\b/i;
const TELEFONE = /0800[\s.-]?\d{3}[\s.-]?\d{4}|\(?\b0?\d{2}\)?[\s.-]*9?\d{4}[\s.-]?\d{4}\b/g;

/** Só os dígitos, sem o 55 do Brasil nem o zero da operadora, para comparar números escritos de jeitos diferentes. */
export function normalizarTelefone(texto: string): string {
  const digitos = texto.replace(/\D/g, "").replace(/^0+/, "");
  return digitos.length >= 12 && digitos.startsWith("55") ? digitos.slice(2) : digitos;
}

/** Percorre os dados para o Google (JSON-LD) em qualquer profundidade. */
function lerDados(no: unknown, achado: { telefones: string[]; endereco: boolean; horario: boolean }) {
  if (Array.isArray(no)) return no.forEach((n) => lerDados(n, achado));
  if (!no || typeof no !== "object") return;
  const obj = no as Record<string, unknown>;
  for (const t of [obj.telephone].flat()) if (typeof t === "string" && t.trim()) achado.telefones.push(normalizarTelefone(t));
  if (obj.streetAddress && obj.addressLocality) achado.endereco = true;
  if (obj.openingHours || obj.openingHoursSpecification) achado.horario = true;
  Object.values(obj).forEach((v) => lerDados(v, achado));
}

/** Só leitura do HTML, sem rede. */
export function lerPaginaLocal(html: string) {
  const $ = cheerio.load(html);
  const dados = { telefones: [] as string[], endereco: false, horario: false };
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      lerDados(JSON.parse($(el).text()), dados);
    } catch {
      // Bloco quebrado já é apontado pela Auditoria.
    }
  });
  // Um link de mapa dentro dos dados para o Google o visitante não vê.
  $('script[type="application/ld+json"]').remove();
  const temMapa = MAPA.test($.html().replace(/\\\//g, "/"));

  const clicaveis = $("a[href]")
    .toArray()
    .flatMap((el) => {
      const href = $(el).attr("href")!.trim();
      if (/^tel:/i.test(href)) return [normalizarTelefone(href)];
      // Link sem número é botão de compartilhar, exceto o link curto do WhatsApp Business (wa.me/message/...).
      const numero = href.match(/(?:wa\.me\/|whatsapp.*[?&]phone=)(?:\+|%2B)?(\d+)/i)?.[1];
      if (numero) return [normalizarTelefone(numero)];
      return /wa\.me\/message\//i.test(href) ? [""] : [];
    });

  $("script, style, noscript, template").remove();
  // Espaço entre os elementos, para um número não grudar no texto vizinho.
  const texto = cheerio.load($.html().replace(/</g, " <"))("body").text().replace(/\s+/g, " ");
  const escritos = (texto.match(TELEFONE) ?? []).map(normalizarTelefone);

  return {
    temContatoClicavel: clicaveis.length > 0,
    telefonesNoSite: [...clicaveis, ...escritos].filter(Boolean),
    telefonesNosDados: dados.telefones.filter(Boolean),
    temCep: CEP.test(texto),
    temMapa,
    enderecoNosDados: dados.endereco,
    horarioNosDados: dados.horario,
  };
}

/** Até duas páginas de contato do próprio site, as de endereço mais curto primeiro. */
export function paginasDeContato(html: string, home: string): string[] {
  const base = new URL(home);
  const semWww = (host: string) => host.replace(/^www\./, "");
  const $ = cheerio.load(html);
  const achadas = $("a[href]")
    .toArray()
    .flatMap((el) => {
      try {
        const url = new URL($(el).attr("href")!, base);
        url.hash = "";
        url.search = "";
        const serve = /^https?:$/.test(url.protocol) && semWww(url.hostname) === semWww(base.hostname);
        return serve && url.pathname !== base.pathname && PAGINA_DE_CONTATO.test(url.pathname) ? [url.href] : [];
      } catch {
        return [];
      }
    });
  return [...new Set(achadas)].sort((a, b) => a.length - b.length).slice(0, MAX_CONTATO);
}

export async function lerLocal(
  html: string,
  home: string,
  abrir: (endereco: string) => Promise<{ status: number; html: string } | null>
): Promise<SinaisLocal> {
  const contatos = await Promise.all(paginasDeContato(html, home).map(abrir));
  const abertas = contatos.flatMap((p) => (p?.status === 200 ? [p.html] : []));
  const lidas = [html, ...abertas].map(lerPaginaLocal);
  return {
    faltouPagina: abertas.length < contatos.length,
    temContatoClicavel: lidas.some((p) => p.temContatoClicavel),
    telefonesNoSite: [...new Set(lidas.flatMap((p) => p.telefonesNoSite))],
    telefonesNosDados: [...new Set(lidas.flatMap((p) => p.telefonesNosDados))],
    temCep: lidas.some((p) => p.temCep),
    temMapa: lidas.some((p) => p.temMapa),
    enderecoNosDados: lidas.some((p) => p.enderecoNosDados),
    horarioNosDados: lidas.some((p) => p.horarioNosDados),
  };
}
