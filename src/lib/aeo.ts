/** AEO (só servidor): as páginas principais respondem perguntas de um jeito fácil de citar? */
import * as cheerio from "cheerio";
import type { SinaisAeo } from "./checklist";
import type { TituloDaPagina } from "./perguntas";

const MAX_PAGINAS = 5;
const MAX_ARTIGOS = 3;
const LOTE = 4;
const GUARDA_MS = 3 * 60_000;

type Abrir = (endereco: string) => Promise<{ status: number; html: string } | null>;
type No = Record<string, unknown>;

const ARQUIVO_OU_SISTEMA =
  /\.[a-z0-9]{2,5}$|\/(wp-content|wp-admin|wp-json|feed|carrinho|cart|checkout|finalizar-compra|minha-conta|my-account|login|tag|categor(?:y|ia)|author|autor|page)(\/|$)/i;
const SEM_CONTEUDO = /privacidade|privacy|termos|terms|cookies|lgpd|contato|contact|obrigado/i;
const ARTIGO = /\/(blog|artigos?|noticias|dicas|conteudos?)\/[^/]+/i;
const INDICE_DO_BLOG = /\/(blog|artigos?|noticias|dicas|conteudos?)\/?$/i;

const TITULOS = "h2, h3, h4, h5, h6, summary, dt, button[aria-expanded], [role='button'][aria-expanded], .elementor-tab-title";
const PERGUNTA_SEM_SINAL = /^(o que (é|são|faz)|como funciona|quanto (custa|tempo)|por que|vale a pena)(\s|$)/i;
/** "Pronto para começar?" é chamada para contato, não dúvida do cliente. */
const CHAMADA = /^(pront[oa]s?|quer|precisa de|precisando|vamos|que tal|tem um|ficou|recebeu)\s/i;
/** Menus, formulários e artigos relacionados: não são o texto da página. */
const FORA_DO_TEXTO = "nav, footer, form, .previous-post, .next-post, .post-navigation, [class*='related-post'], [class*='related_post']";
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const limpo = (texto: string) => texto.replace(/\s+/g, " ").trim();
/** Para comparar textos: sem acento, pontuação nem maiúsculas. */
const simples = (texto: string) =>
  limpo(texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " "));
/** Texto do HTML com espaço entre os elementos, para uma palavra não grudar na outra. */
const textoDoHtml = (html: string) => limpo(cheerio.load(html.replace(/</g, " <")).text());

function ehPergunta(texto: string): boolean {
  return texto.length <= 200 && !CHAMADA.test(texto) && (/\?["”')\s]*$/.test(texto) || PERGUNTA_SEM_SINAL.test(texto));
}

/** Todos os objetos dos dados para o Google (JSON-LD), em qualquer profundidade. */
function lerNos($: cheerio.CheerioAPI): No[] {
  const nos: No[] = [];
  const percorrer = (valor: unknown) => {
    if (Array.isArray(valor)) return valor.forEach(percorrer);
    if (!valor || typeof valor !== "object") return;
    nos.push(valor as No);
    Object.values(valor).forEach(percorrer);
  };
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      percorrer(JSON.parse($(el).text()));
    } catch {
      // Bloco quebrado já é apontado pela Auditoria.
    }
  });
  return nos;
}

const tiposDe = (no: No) => [no["@type"]].flat().filter((t): t is string => typeof t === "string");
const preenchido = (valor: unknown) => (Array.isArray(valor) ? valor.some(Boolean) : !!valor);

/** O que falta no cadastro da empresa. null = nenhum cadastro encontrado. */
function lerEmpresa(nos: No[]): string[] | null {
  const comNome = nos.filter((n) => preenchido(n.name));
  const empresas = comNome.filter((n) =>
    tiposDe(n).some((t) => t !== "Service" && /(Organization|Business|Corporation|Service|Clinic|Physician|Dentist|Store|Agency)$/.test(t))
  );
  // Site de um profissional pode se apresentar como pessoa; no de empresa, a pessoa é só quem escreveu.
  const candidatas = empresas.length > 0 ? empresas : comNome.filter((n) => tiposDe(n).includes("Person"));
  const faltas = candidatas.map((n) => [
    ...(preenchido(n.logo) || preenchido(n.image) ? [] : ["logo ou foto"]),
    ...(preenchido(n.sameAs) ? [] : ["links dos perfis oficiais (sameAs)"]),
  ]);
  return faltas.sort((a, b) => a.length - b.length)[0] ?? null;
}

/** Percorre a página na ordem de leitura: cada título aceito e quantas palavras tem o primeiro trecho logo abaixo. */
function lerPerguntas($: cheerio.CheerioAPI, aceita: (texto: string) => boolean = ehPergunta): { texto: string; palavras: number }[] {
  const perguntas: { texto: string; palavras: number }[] = [];
  let aberta: { texto: string; palavras: number } | null = null;

  const trecho = (texto: string) => {
    if (!aberta || !/[\p{L}\p{N}]/u.test(texto)) return;
    aberta.palavras = texto.split(" ").length;
    aberta = null;
  };
  const percorrer = (el: ReturnType<typeof $>) => {
    el.contents().each((_, no) => {
      if (no.type === "text") return trecho(limpo(no.data));
      if (no.type !== "tag") return;
      const filho = $(no);
      if (filho.is(TITULOS)) {
        const texto = textoDoHtml(filho.html() ?? "");
        // O mesmo título às vezes vem repetido (botão do celular e do computador).
        if (!texto || texto === aberta?.texto) return;
        // Título que é link leva a outra página (artigos relacionados, anterior e próximo).
        if (filho.closest("a[href]").length > 0 || filho.find("a[href]:not([href^='#'])").length > 0) return void (aberta = null);
        aberta = aceita(texto) ? { texto, palavras: 0 } : null;
        if (aberta) perguntas.push(aberta);
        return;
      }
      const temTitulo = filho.find(TITULOS).length > 0;
      const temBloco = filho.find("p, li, div, table").length > 0;
      if (temTitulo || temBloco) percorrer(filho);
      else trecho(textoDoHtml(filho.html() ?? ""));
    });
  };
  percorrer($("body"));

  // Pergunta repetida na página (índice e corpo do texto): vale a que tem resposta.
  const unicas = new Map<string, { texto: string; palavras: number }>();
  for (const p of perguntas) if (!unicas.get(simples(p.texto))?.palavras) unicas.set(simples(p.texto), p);
  return [...unicas.values()];
}

/** As formas mais comuns de escrever uma data em português. `data` = AAAA-MM-DD. */
function formasDaData(data: string): string[] {
  const [ano, mes, dia] = data.split("-");
  const nome = MESES[Number(mes) - 1] ?? "";
  const curto = nome.slice(0, 3);
  const d = String(Number(dia));
  return [
    `${dia}/${mes}/${ano}`, `${d}/${Number(mes)}/${ano}`, `${dia}.${mes}.${ano}`, `${dia}-${mes}-${ano}`, data,
    ...[dia, d].flatMap((n) => [
      `${n} de ${nome} de ${ano}`, `${n} ${nome} ${ano}`, `${nome} ${n} ${ano}`,
      `${n} de ${curto} de ${ano}`, `${n} ${curto} ${ano}`, `${curto} ${n} ${ano}`,
    ]),
  ].map(simples);
}

/**
 * Todos os títulos da página, para o estudo de perguntas: as perguntas como o checklist lê,
 * os outros subtítulos ("Como calibrar em casa", sem "?") e o título principal.
 */
export function lerTitulos(html: string): TituloDaPagina[] {
  const $ = cheerio.load(html);
  $(`script, style, noscript, template, svg, #comments, .comments-area, ${FORA_DO_TEXTO}`).remove();
  const principais = $("h1").toArray().map((el) => ({ texto: textoDoHtml($(el).html() ?? ""), palavras: 0, principal: true }));
  return [...principais.filter((t) => t.texto), ...lerPerguntas($, (texto) => texto.length <= 200).map((t) => ({ ...t, principal: false }))];
}

/** Só leitura do HTML, sem rede. */
export function lerPaginaAeo(html: string) {
  const $ = cheerio.load(html);
  const nos = lerNos($);
  $("script, style, noscript, template, svg, #comments, .comments-area").remove();
  const visivel = ` ${simples(textoDoHtml($("body").html() ?? ""))} `;
  const aparece = (texto: string) => visivel.includes(` ${simples(texto)} `);

  // Autor pode vir por referência (@id): procura o nome no objeto referenciado.
  const nomesDeAutor = nos
    .flatMap((n) => [n.author].flat())
    .flatMap((a) => {
      if (typeof a === "string") return [a];
      if (!a || typeof a !== "object") return [];
      const id = (a as No)["@id"];
      return [a as No, ...nos.filter((n) => id && n["@id"] === id)].flatMap((n) => (typeof n.name === "string" ? [n.name] : []));
    })
    .filter((nome) => simples(nome));
  const datas = nos
    .flatMap((n) => [n.datePublished, n.dateModified])
    .flatMap((d) => (typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d) ? [d.slice(0, 10)] : []));

  const autorVisivel =
    nomesDeAutor.some(aparece) || limpo($("[rel~='author'], [itemprop='author'], .byline, .author-name, .elementor-post-info__item--type-author").text()) !== "";
  const dataVisivel =
    datas.flatMap(formasDaData).some((d) => visivel.includes(` ${d} `)) ||
    limpo($("[itemprop='datePublished'], [itemprop='dateModified'], .entry-date, .elementor-post-info__item--type-date").text()) !== "";

  const noFaq = nos
    .filter((n) => tiposDe(n).includes("FAQPage"))
    .flatMap((n) => [n.mainEntity].flat())
    .flatMap((q) => (q && typeof q === "object" && typeof (q as No).name === "string" ? [q as No & { name: string }] : []));
  const faqForaDoTexto = noFaq
    .filter((q) => {
      const resposta = [q.acceptedAnswer].flat()[0] as No | undefined;
      const inicio = simples(textoDoHtml(String(resposta?.text ?? ""))).split(" ").slice(0, 8).join(" ");
      return !aparece(textoDoHtml(q.name)) || !inicio || !aparece(inicio);
    })
    .map((q) => limpo(q.name));

  $(FORA_DO_TEXTO).remove();
  return {
    perguntas: lerPerguntas($),
    autorVisivel,
    dataVisivel,
    faq: { total: noFaq.length, foraDoTexto: faqForaDoTexto },
    empresa: lerEmpresa(nos),
  };
}

/** Endereços do próprio site na página inicial, na ordem em que aparecem (o menu costuma vir primeiro). */
export function linksDaHome(html: string, home: string): { paginas: string[]; artigos: string[] } {
  const base = new URL(home);
  const $ = cheerio.load(html);
  const caminhos = $("a[href]").toArray().flatMap((el) => mesmoSite($(el).attr("href")!, base) ?? []);
  const unicos = [...new Set(caminhos)].filter((u) => {
    const { pathname } = new URL(u);
    return pathname !== base.pathname && !ARQUIVO_OU_SISTEMA.test(pathname) && !SEM_CONTEUDO.test(pathname) && !INDICE_DO_BLOG.test(pathname);
  });
  return { paginas: unicos.filter((u) => !ARTIGO.test(u)).slice(0, MAX_PAGINAS), artigos: unicos.filter((u) => ARTIGO.test(u)).slice(0, MAX_ARTIGOS) };
}

function mesmoSite(endereco: string, base: URL): string | null {
  try {
    const url = new URL(endereco, base);
    url.hash = "";
    url.search = "";
    const semWww = (host: string) => host.replace(/^www\./, "");
    return /^https?:$/.test(url.protocol) && semWww(url.hostname) === semWww(base.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

/** Os artigos mais novos, pela API do WordPress. null = o site não informa. */
async function artigosRecentes(base: URL, abrir: Abrir): Promise<string[] | null> {
  const res = await abrir(new URL(`wp-json/wp/v2/posts?per_page=${MAX_ARTIGOS}&_fields=link`, base).href);
  if (res?.status !== 200) return null;
  try {
    const posts = JSON.parse(res.html) as { link?: string }[];
    return posts.flatMap((p) => (p.link ? (mesmoSite(p.link, base) ?? []) : []));
  } catch {
    return null;
  }
}

/** Cada confirmação manual recarrega o checklist: guarda por 3 minutos para não abrir as páginas de novo. */
const guardados = new Map<string, { ate: number; sinais: SinaisAeo }>();

/** `bloqueados` lê o robots.txt e devolve os robôs de busca barrados. */
export async function lerAeo(html: string, home: string, abrir: Abrir, bloqueados: (robotsTxt: string) => string[]): Promise<SinaisAeo> {
  const agora = Date.now();
  for (const [chave, g] of guardados) if (g.ate < agora) guardados.delete(chave);
  const salvo = guardados.get(home);
  if (salvo) return salvo.sinais;

  const base = new URL(home);
  const links = linksDaHome(html, home);
  const [robots, recentes] = await Promise.all([abrir(new URL("/robots.txt", base).href), artigosRecentes(base, abrir)]);
  const artigos = recentes ?? links.artigos;
  const enderecos = [...links.paginas.filter((p) => !artigos.includes(p)), ...artigos];

  const lidas = [{ caminho: base.pathname, artigo: false, ...lerPaginaAeo(html) }];
  // Em lotes, para o firewall do site não confundir a visita com um ataque.
  for (let i = 0; i < enderecos.length; i += LOTE) {
    const lote = enderecos.slice(i, i + LOTE);
    const abertas = await Promise.all(lote.map(abrir));
    abertas.forEach((p, j) => {
      if (p?.status === 200) lidas.push({ caminho: new URL(lote[j]).pathname, artigo: artigos.includes(lote[j]), ...lerPaginaAeo(p.html) });
    });
  }

  const sinais: SinaisAeo = {
    robosBloqueados: robots?.status === 200 ? bloqueados(robots.html) : robots?.status === 404 ? [] : null,
    naoAbriram: enderecos.length + 1 - lidas.length,
    empresa: lidas[0].empresa,
    paginas: lidas.map(({ caminho, artigo, perguntas, autorVisivel, dataVisivel, faq }) => ({ caminho, artigo, perguntas, autorVisivel, dataVisivel, faq })),
  };
  if (sinais.robosBloqueados && sinais.naoAbriram === 0) guardados.set(home, { ate: agora + GUARDA_MS, sinais });
  return sinais;
}
