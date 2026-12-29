/**
 * Relatório ao cliente, de um período: as contas, sem banco e sem rede.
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

const DIA_MS = 86_400_000;
/** O Search Console guarda cerca de 16 meses. */
const HISTORICO_DIAS = 486;
const MINIMO_DE_DIAS = 7;
const somarDias = (data: string, dias: number) => iso(Date.parse(data) + dias * DIA_MS);
const porExtenso = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}`;

export interface Recorte extends Periodo {
  /** "AAAA-MM" quando é um mês inteiro; senão "inicio_fim". É a trava de envio repetido. */
  id: string;
  /** "novembro de 2026" ou "01/09/2026 a 30/11/2026" */
  rotulo: string;
  mesUnico: boolean;
  /** "em outubro" ou "no período anterior" */
  base: string;
  anterior: Periodo;
}

/** Monta o período e o anterior do mesmo tamanho (em meses, se forem meses inteiros). */
export function recorte(inicio: string, fim: string): Recorte {
  const mesesInteiros = inicio.endsWith("-01") && somarDias(fim, 1).endsWith("-01");
  const [a1, m1] = inicio.split("-").map(Number);
  const [a2, m2] = fim.split("-").map(Number);
  const meses = (a2 - a1) * 12 + (m2 - m1) + 1;
  const mesUnico = mesesInteiros && meses === 1;
  const dias = Math.round((Date.parse(fim) - Date.parse(inicio)) / DIA_MS) + 1;
  const anterior = mesesInteiros
    ? { inicio: mesDe(inicio.slice(0, 7), -meses).inicio, fim: somarDias(inicio, -1) }
    : { inicio: somarDias(inicio, -dias), fim: somarDias(inicio, -1) };
  return {
    inicio,
    fim,
    anterior,
    mesUnico,
    id: mesUnico ? inicio.slice(0, 7) : `${inicio}_${fim}`,
    rotulo: mesUnico ? `${NOMES_MESES[m1 - 1]} de ${a1}` : `${porExtenso(inicio)} a ${porExtenso(fim)}`,
    base: mesUnico ? `em ${mesDe(inicio.slice(0, 7), -1).nome}` : "no período anterior",
  };
}

export const ATALHOS = [
  ["mes", "Mês passado"],
  ["3m", "3 meses"],
  ["6m", "6 meses"],
  ["ano", "Ano"],
] as const;
export type Atalho = (typeof ATALHOS)[number][0];

/** Atalhos usam só meses já terminados. */
export function periodoDoAtalho(atalho: Atalho, agora = new Date()): Recorte {
  const ultimo = mesDoRelatorio(agora);
  const inicio =
    atalho === "ano" ? `${ultimo.ano}-01-01` : mesDe(ultimo.id, atalho === "3m" ? -2 : atalho === "6m" ? -5 : 0).inicio;
  return recorte(inicio, ultimo.fim);
}

/** O último dia que as datas livres aceitam: o Google leva uns dias para fechar os números. */
export const ultimoDiaLivre = (agora = new Date()) => somarDias(hojeEmBrasilia(agora), -DIA_DO_RELATORIO);

/** Envio só depois que o período fechou (mês passado: a partir do dia 5). */
export const podeSairHoje = (p: Periodo, agora = new Date()) => p.fim <= ultimoDiaLivre(agora);

/** Confere datas vindas da tela. Devolve a mensagem de erro ou o período pronto. */
export function lerPeriodo(inicio: string, fim: string, agora = new Date()): Recorte | string {
  const valida = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && iso(Date.parse(d)) === d;
  if (!valida(inicio) || !valida(fim)) return "Informe as duas datas.";
  if (inicio > fim) return "A data inicial é depois da final.";
  if (somarDias(inicio, MINIMO_DE_DIAS - 1) > fim) return `Escolha pelo menos ${MINIMO_DE_DIAS} dias.`;
  const limite = [ultimoDiaLivre(agora), mesDoRelatorio(agora).fim].sort()[1];
  if (fim > limite) return `A data final vai até ${porExtenso(limite)}: depois disso o Google ainda não fechou os números.`;
  if (inicio < somarDias(hojeEmBrasilia(agora), -HISTORICO_DIAS)) return "O Google só guarda cerca de 16 meses.";
  return recorte(inicio, fim);
}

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
  periodo: Recorte;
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
  periodo: Recorte;
  dias: DiaGsc[];
  /** Última sincronização boa do Search Console. */
  gscLidoEm: string | null;
  /** null = não deu para consultar. */
  paginas: { atual: UrlComCliques[]; anterior: UrlComCliques[]; antes: UrlComCliques[] } | null;
  contatos: { atual: ContatosDoGoogle; anterior: ContatosDoGoogle } | null;
  marcos: { data: string; titulo: string }[];
  /** "Medição válida a partir de" (checklist): antes disso não há comparação. */
  medicaoDesde?: string | null;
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
  const { periodo } = e;
  const { anterior } = periodo;
  const avisos: string[] = [];
  const primeiroDia = e.dias.reduce((min, d) => (!min || d.metric_date < min ? d.metric_date : min), "");

  // O período só está completo se o Google foi lido depois que ele acabou (com 2 dias de folga).
  const lidoDepois = !!e.gscLidoEm && e.gscLidoEm.slice(0, 10) >= somarDias(periodo.fim, 2);
  const cobrePeriodo = lidoDepois && !!primeiroDia && primeiroDia <= periodo.inicio;
  const antesDaMedicao = !!e.medicaoDesde && anterior.inicio < e.medicaoDesde;
  const cobreAnterior = cobrePeriodo && primeiroDia <= anterior.inicio && !antesDaMedicao;
  if (antesDaMedicao) {
    avisos.push(`Sem comparação: a medição só vale a partir de ${porExtenso(e.medicaoDesde!)} (Checklist).`);
  }

  let cliques: Comparado | null = null;
  if (cobrePeriodo) {
    cliques = {
      atual: somarPeriodo(e.dias, periodo.inicio, periodo.fim).clicks,
      anterior: cobreAnterior ? somarPeriodo(e.dias, anterior.inicio, anterior.fim).clicks : null,
    };
  } else {
    avisos.push("Cliques: o histórico não cobre o período inteiro (sincronize o site ou escolha datas mais recentes).");
  }

  let contatos: Contatos | null = null;
  if (!e.contatos) {
    avisos.push("Contatos: não foi possível consultar o GA4.");
  } else {
    const atual = somaContatos(e.contatos.atual);
    if (mostrarContatos(atual.total, e.contatos.atual.sessoes)) {
      contatos = {
        atual: atual.total,
        anterior: !antesDaMedicao && e.contatos.anterior.sessoes > 0 ? somaContatos(e.contatos.anterior).total : null,
        whatsapp: atual.whatsapp,
        formulario: atual.formulario,
        outro: atual.outro,
      };
    } else {
      avisos.push(
        e.contatos.atual.sessoes === 0
          ? `Contatos: o GA4 não registrou nenhuma visita no período. Confira a tag no site.`
          : `Contatos: nenhum evento de contato no período. Confira se os eventos disparam.`
      );
    }
  }

  const paginas = e.paginas ? paginasDoMes(e.paginas, cobreAnterior) : null;
  if (!paginas) avisos.push("Páginas: sem dados dos dois períodos para comparar.");

  return { periodo, cliques, contatos, paginas, marcos: e.marcos, avisos };
}

/** Sem cliques nem contatos, não há o que mandar ao cliente. */
export const podeEnviar = (r: Relatorio) => r.cliques !== null || r.contatos !== null;
