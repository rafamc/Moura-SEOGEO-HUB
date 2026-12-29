/**
 * Relatório mensal ao cliente: as contas, sem banco e sem rede.
 * Regra da casa: o que não foi medido não aparece. Nunca vira zero nem "queda".
 */
import { contactKind } from "./contact-events";
import { somarPeriodo, type DiaGsc } from "./marco-impact";
import { NOMES_MESES } from "./retrospectiva";

/** O Google leva uns dias para fechar o mês; antes do dia 5 o relatório não sai. */
export const DIA_DO_RELATORIO = 5;
const MAX_PAGINAS = 4;
/** Variação menor que isto em cliques não vira "cresceu" nem "caiu". */
const MINIMO_DE_MUDANCA = 3;

export interface Periodo {
  inicio: string;
  fim: string;
}

export interface Mes extends Periodo {
  /** AAAA-MM */
  id: string;
  nome: string;
  ano: number;
}

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** `deslocamento` 0 = o mês de AAAA-MM; -1 = o anterior. */
export function mesDe(id: string, deslocamento = 0): Mes {
  const [ano, mes] = id.split("-").map(Number);
  const inicio = new Date(Date.UTC(ano, mes - 1 + deslocamento, 1));
  const a = inicio.getUTCFullYear();
  const m = inicio.getUTCMonth();
  return {
    id: inicio.toISOString().slice(0, 7),
    nome: NOMES_MESES[m],
    ano: a,
    inicio: iso(inicio.getTime()),
    fim: iso(Date.UTC(a, m + 1, 0)),
  };
}

/** Hoje no fuso de Brasília, como AAAA-MM-DD. */
export const hojeEmBrasilia = (agora = new Date()) =>
  agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

/** O último mês que já terminou. */
export const mesDoRelatorio = (agora = new Date()): Mes => mesDe(hojeEmBrasilia(agora).slice(0, 7), -1);

export interface Comparado {
  atual: number;
  /** null = o mês anterior não foi medido. */
  anterior: number | null;
}

export interface Contatos extends Comparado {
  whatsapp: number;
  formulario: number;
  outro: number;
}

export interface PaginaDoMes {
  caminho: string;
  cliques: number;
  /** Diferença para o mês anterior (nas listas de alta e queda). */
  mudanca?: number;
}

export interface Relatorio {
  mes: Mes;
  anterior: Mes;
  cliques: Comparado | null;
  contatos: Contatos | null;
  paginas: { novas: PaginaDoMes[]; altas: PaginaDoMes[]; quedas: PaginaDoMes[] } | null;
  marcos: { data: string; titulo: string }[];
  /** Só para quem revisa: por que um bloco ficou de fora. Nunca vai no e-mail. */
  avisos: string[];
}

export interface UrlComCliques {
  url: string;
  cliques: number;
}

export interface ContatosDoGoogle {
  eventos: { nome: string; total: number }[];
  /** Visitas do mês no GA4: zero quer dizer que a tag não mediu. */
  sessoes: number;
}

export interface EntradaRelatorio {
  mes: Mes;
  dias: DiaGsc[];
  /** Última sincronização boa do Search Console. */
  gscLidoEm: string | null;
  /** null = não deu para consultar. */
  paginas: { atual: UrlComCliques[]; anterior: UrlComCliques[]; antes: UrlComCliques[] } | null;
  contatos: { atual: ContatosDoGoogle; anterior: ContatosDoGoogle } | null;
  marcos: { data: string; titulo: string }[];
}

function somaContatos(c: ContatosDoGoogle) {
  const soma = { whatsapp: 0, formulario: 0, outro: 0 };
  for (const e of c.eventos) soma[contactKind(e.nome)] += e.total;
  return { ...soma, total: soma.whatsapp + soma.formulario + soma.outro };
}

/**
 * Decide se o bloco de contatos entra no e-mail do cliente.
 *
 * TODO (Rafael): esta é a regra de negócio. Hoje é a mais cautelosa: só mostra quando
 * houve pelo menos 1 contato. Um "0 contatos" real e um evento que parou de disparar
 * têm a mesma cara para o GA4.
 */
export function mostrarContatos(totalAtual: number, sessoes: number): boolean {
  return sessoes > 0 && totalAtual > 0;
}

/** "https://site.com/pagina/#x" → "/pagina/" */
function caminho(url: string): string {
  try {
    return decodeURI(new URL(url).pathname);
  } catch {
    return url;
  }
}

function porCaminho(lista: UrlComCliques[]): Map<string, number> {
  const mapa = new Map<string, number>();
  for (const p of lista) mapa.set(caminho(p.url), (mapa.get(caminho(p.url)) ?? 0) + p.cliques);
  return mapa;
}

function paginasDoMes(p: NonNullable<EntradaRelatorio["paginas"]>, temAnterior: boolean) {
  const atual = porCaminho(p.atual);
  const anterior = porCaminho(p.anterior);
  const antes = porCaminho(p.antes);
  if (!temAnterior || atual.size === 0) return null;

  const novas = [...atual]
    // Sem clique não é novidade para o cliente (e costuma ser página de anexo de imagem).
    .filter(([c, cliques]) => cliques > 0 && !antes.has(c))
    .map(([c, cliques]) => ({ caminho: c, cliques }))
    .sort((a, b) => b.cliques - a.cliques);

  const mudancas = [...new Set([...atual.keys(), ...anterior.keys()])]
    .filter((c) => anterior.has(c))
    .map((c) => ({ caminho: c, cliques: atual.get(c) ?? 0, mudanca: (atual.get(c) ?? 0) - anterior.get(c)! }))
    .filter((x) => Math.abs(x.mudanca) >= MINIMO_DE_MUDANCA)
    .sort((a, b) => b.mudanca - a.mudanca);

  return {
    novas: novas.slice(0, MAX_PAGINAS),
    altas: mudancas.filter((x) => x.mudanca > 0).slice(0, MAX_PAGINAS),
    quedas: mudancas.filter((x) => x.mudanca < 0).reverse().slice(0, MAX_PAGINAS),
  };
}

export function montarRelatorio(e: EntradaRelatorio): Relatorio {
  const anterior = mesDe(e.mes.id, -1);
  const avisos: string[] = [];
  const primeiroDia = e.dias.reduce((min, d) => (!min || d.metric_date < min ? d.metric_date : min), "");

  // O mês só está completo se o Google foi lido depois que ele acabou (com 2 dias de folga).
  const lidoDepois = !!e.gscLidoEm && e.gscLidoEm.slice(0, 10) >= iso(Date.parse(e.mes.fim) + 2 * 86_400_000);
  const cobreMes = lidoDepois && !!primeiroDia && primeiroDia <= e.mes.inicio;
  const cobreAnterior = cobreMes && primeiroDia <= anterior.inicio;

  let cliques: Comparado | null = null;
  if (cobreMes) {
    cliques = {
      atual: somarPeriodo(e.dias, e.mes.inicio, e.mes.fim).clicks,
      anterior: cobreAnterior ? somarPeriodo(e.dias, anterior.inicio, anterior.fim).clicks : null,
    };
  } else {
    avisos.push(`Cliques: o histórico não cobre ${e.mes.nome} inteiro (sincronize o site).`);
  }

  let contatos: Contatos | null = null;
  if (!e.contatos) {
    avisos.push("Contatos: não foi possível consultar o GA4.");
  } else {
    const atual = somaContatos(e.contatos.atual);
    if (mostrarContatos(atual.total, e.contatos.atual.sessoes)) {
      contatos = {
        atual: atual.total,
        anterior: e.contatos.anterior.sessoes > 0 ? somaContatos(e.contatos.anterior).total : null,
        whatsapp: atual.whatsapp,
        formulario: atual.formulario,
        outro: atual.outro,
      };
    } else {
      avisos.push(
        e.contatos.atual.sessoes === 0
          ? `Contatos: o GA4 não registrou nenhuma visita em ${e.mes.nome}. Confira a tag no site.`
          : `Contatos: nenhum evento de contato em ${e.mes.nome}. Confira se os eventos disparam.`
      );
    }
  }

  const paginas = e.paginas ? paginasDoMes(e.paginas, cobreAnterior) : null;
  if (!paginas) avisos.push("Páginas: sem dados dos dois meses para comparar.");

  return { mes: e.mes, anterior, cliques, contatos, paginas, marcos: e.marcos, avisos };
}

/** Sem cliques nem contatos, não há o que mandar ao cliente. */
export const podeEnviar = (r: Relatorio) => r.cliques !== null || r.contatos !== null;
