/** Qualidade da página (só servidor): o que o HTML da página inicial e os arquivos de imagem dela mostram. */
import * as cheerio from "cheerio";
import type { SinaisQualidade } from "./checklist";

const MAX_IMAGENS = 24;
const LOTE = 8;
const GUARDA_MS = 10 * 60_000;

interface Arquivo {
  status: number;
  tipo: string;
  bytes: number | null;
}

/** Cada confirmação manual recarrega o checklist: guarda o resultado por 10 minutos para não baixar tudo de novo. */
const guardados = new Map<string, { ate: number; arquivo: Arquivo }>();

/** Usa o tamanho informado pelo servidor; só baixa o arquivo quando ele não informa. null = erro de rede ou tempo esgotado. */
async function abrirArquivo(url: string): Promise<Arquivo | null> {
  const agora = Date.now();
  for (const [chave, g] of guardados) if (g.ate < agora) guardados.delete(chave);
  const salvo = guardados.get(url);
  if (salvo) return salvo.arquivo;
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5_000) });
    const informado = Number(res.headers.get("content-length"));
    let bytes: number | null = null;
    if (res.ok && !informado) bytes = (await res.arrayBuffer()).byteLength;
    else {
      if (res.ok) bytes = informado;
      await res.body?.cancel();
    }
    const arquivo = { status: res.status, tipo: res.headers.get("content-type") ?? "", bytes };
    if (res.ok) guardados.set(url, { ate: agora + GUARDA_MS, arquivo });
    return arquivo;
  } catch {
    return null;
  }
}

function resolver(endereco: string | undefined, base: string): string | null {
  if (!endereco?.trim()) return null;
  try {
    const url = new URL(endereco.trim(), base);
    return /^https?:$/.test(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** Só leitura do HTML, sem rede. O conteúdo de <noscript> (cópias do lazy load e pixels) não entra. */
export function lerHtml(html: string, base: string) {
  const $ = cheerio.load(html);
  const imagens = $("img")
    .toArray()
    .map((el) => $(el))
    // Pixel de rastreamento não é imagem da página.
    .filter((img) => !(img.attr("width") === "1" && img.attr("height") === "1"));

  // Com lazy load, o src é um marcador "data:" e o endereço real fica em data-src.
  const enderecos = imagens.flatMap((img) => {
    const adiado = img.attr("data-src") ?? img.attr("data-lazy-src");
    return resolver(adiado ?? img.attr("src"), base) ?? [];
  });
  const compartilhamento = $('meta[property="og:image"], meta[name="og:image"]').first().attr("content");

  return {
    alt: { total: imagens.length, sem: imagens.filter((img) => img.attr("alt") === undefined).length },
    enderecos: [...new Set(enderecos)],
    ogDeclarada: !!compartilhamento?.trim(),
    ogImagem: resolver(compartilhamento, base),
    viewport: $('meta[name="viewport"]').first().attr("content") ?? "",
    idioma: $("html").attr("lang")?.trim() ?? "",
  };
}

export async function lerQualidade(html: string, base: string): Promise<SinaisQualidade> {
  const lido = lerHtml(html, base);
  const amostra = lido.enderecos.slice(0, MAX_IMAGENS);

  const og = lido.ogImagem ? await abrirArquivo(lido.ogImagem) : null;
  const pesos: { url: string; bytes: number }[] = [];
  // Em lotes, para o firewall do site não confundir a visita com um ataque.
  for (let i = 0; i < amostra.length; i += LOTE) {
    const lote = amostra.slice(i, i + LOTE);
    const arquivos = await Promise.all(lote.map(abrirArquivo));
    arquivos.forEach((a, j) => {
      if (a?.bytes != null) pesos.push({ url: lote[j], bytes: a.bytes });
    });
  }

  return {
    compartilhamento: {
      declarada: lido.ogDeclarada,
      status: og?.status ?? null,
      ehImagem: og?.tipo.startsWith("image/") ?? false,
    },
    alt: lido.alt,
    pesos: { total: lido.enderecos.length, visitadas: amostra.length, medidas: pesos },
    viewport: lido.viewport,
    idioma: lido.idioma,
  };
}
