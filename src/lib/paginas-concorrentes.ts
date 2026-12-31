/**
 * Páginas do próprio site que disputam a mesma busca no Google.
 * Só a regra, sem rede: a tela usa os tipos e a rota /api/paginas-concorrentes usa as funções.
 */
import type { ConsultaNoGoogle } from "./perguntas";

/** Uma busca numa página. A mesma busca vem uma vez por página que apareceu nela. */
export interface LinhaPorPagina {
  consulta: string;
  url: string;
  impressoes: number;
  cliques: number;
  posicao: number;
}

export interface NumerosDaPagina {
  impressoes: number;
  cliques: number;
  posicao: number;
}

export interface BuscaDisputada {
  consulta: string;
  /** Vezes que o site apareceu nessa busca (sem contar em dobro quando as duas aparecem). */
  impressoes: number;
  /** Na mesma ordem de `Disputa.paginas`. */
  paginas: [NumerosDaPagina, NumerosDaPagina];
}

/** revezam = o Google costuma escolher uma de cada vez; juntas = costuma mostrar as duas na mesma busca. */
export type TipoDeDisputa = "revezam" | "juntas";

export interface PaginaNaDisputa extends NumerosDaPagina {
  caminho: string;
  /** Cliques em todas as buscas que o Google informa, não só nas disputadas. */
  cliquesNoTotal: number;
}

export interface Disputa {
  /** A primeira é a mais forte hoje nas buscas disputadas. */
  paginas: [PaginaNaDisputa, PaginaNaDisputa];
  buscas: BuscaDisputada[];
  impressoes: number;
  tipo: TipoDeDisputa;
}

export interface ResultadoConcorrentes {
  disputas: Disputa[];
  /** Quantas buscas o Google informou no período. */
  consultas: number;
  /** Endereços que não deu para abrir: podem ser redirecionamentos que não reconhecemos. */
  naoConferidas: string[];
}

/** Abaixo disso é acaso: a página apareceu uma vez ou outra. */
const MIN_IMPRESSOES_DA_BUSCA = 10;
const MIN_IMPRESSOES_DA_SEGUNDA = 5;
/** A segunda página precisa ficar com pelo menos 1/5 das aparições das duas. */
const MIN_PARTE_DA_SEGUNDA = 0.2;
/** Soma mínima das buscas para o par entrar na lista. */
const MIN_IMPRESSOES_DO_PAR = 20;

const vazio = (): NumerosDaPagina => ({ impressoes: 0, cliques: 0, posicao: 0 });

/** Soma dois períodos/endereços; a posição é a média pesada pelas impressões. */
function somar(a: NumerosDaPagina, b: NumerosDaPagina): NumerosDaPagina {
  const impressoes = a.impressoes + b.impressoes;
  return {
    impressoes,
    cliques: a.cliques + b.cliques,
    posicao: impressoes ? (a.posicao * a.impressoes + b.posicao * b.impressoes) / impressoes : 0,
  };
}

/** `paginaDe` devolve a página de verdade de um endereço (o antigo e o novo são a mesma). null = ignorar. */
export function acharDisputas(
  consultas: ConsultaNoGoogle[],
  linhas: LinhaPorPagina[],
  paginaDe: (url: string) => string | null
): Disputa[] {
  const porBusca = new Map<string, Map<string, NumerosDaPagina>>();
  const cliquesNoTotal = new Map<string, number>();
  for (const l of linhas) {
    const pagina = paginaDe(l.url);
    if (!pagina) continue;
    cliquesNoTotal.set(pagina, (cliquesNoTotal.get(pagina) ?? 0) + l.cliques);
    const paginas = porBusca.get(l.consulta) ?? new Map<string, NumerosDaPagina>();
    paginas.set(pagina, somar(paginas.get(pagina) ?? vazio(), l));
    porBusca.set(l.consulta, paginas);
  }

  const pares = new Map<string, { caminhos: [string, string]; buscas: BuscaDisputada[]; juntas: number; menores: number }>();
  for (const c of consultas) {
    if (c.impressoes < MIN_IMPRESSOES_DA_BUSCA) continue;
    const [primeira, segunda] = [...(porBusca.get(c.consulta) ?? [])].sort((a, b) => b[1].impressoes - a[1].impressoes);
    if (!primeira || !segunda) continue;
    const soma = primeira[1].impressoes + segunda[1].impressoes;
    if (segunda[1].impressoes < MIN_IMPRESSOES_DA_SEGUNDA || segunda[1].impressoes / soma < MIN_PARTE_DA_SEGUNDA) continue;

    // Ordem fixa pelo endereço: "A e B" e "B e A" são o mesmo par.
    const [a, b] = [primeira, segunda].sort((x, y) => (x[0] < y[0] ? -1 : 1));
    const chave = `${a[0]}\n${b[0]}`;
    const par = pares.get(chave) ?? { caminhos: [a[0], b[0]], buscas: [], juntas: 0, menores: 0 };
    par.buscas.push({ consulta: c.consulta, impressoes: c.impressoes, paginas: [a[1], b[1]] });
    // O que passa do total da busca são as vezes em que as duas apareceram ao mesmo tempo.
    par.juntas += Math.min(Math.max(soma - c.impressoes, 0), segunda[1].impressoes);
    par.menores += segunda[1].impressoes;
    pares.set(chave, par);
  }

  return [...pares.values()]
    .map(({ caminhos, buscas, juntas, menores }): Disputa => {
      const total = (i: 0 | 1): PaginaNaDisputa => ({
        ...buscas.map((b) => b.paginas[i]).reduce(somar, vazio()),
        caminho: caminhos[i],
        cliquesNoTotal: cliquesNoTotal.get(caminhos[i]) ?? 0,
      });
      const a = total(0);
      const b = total(1);
      const trocar = b.cliques !== a.cliques ? b.cliques > a.cliques : b.impressoes > a.impressoes;
      return {
        paginas: trocar ? [b, a] : [a, b],
        buscas: buscas
          .map((x): BuscaDisputada => (trocar ? { ...x, paginas: [x.paginas[1], x.paginas[0]] } : x))
          .sort((x, y) => y.impressoes - x.impressoes),
        impressoes: buscas.reduce((s, x) => s + x.impressoes, 0),
        tipo: juntas / menores >= 0.5 ? "juntas" : "revezam",
      };
    })
    .filter((d) => d.impressoes >= MIN_IMPRESSOES_DO_PAR)
    .sort((x, y) => y.impressoes - x.impressoes);
}

/** O que fazer, em linguagem simples. É um ponto de partida: quem conhece o conteúdo decide. */
export function sugestaoPara(d: Disputa): string {
  const outra = d.paginas.find((p) => p.caminho !== "/");
  if (d.paginas.some((p) => p.caminho === "/") && outra) {
    return `A página inicial aparece no lugar de uma página específica. Na inicial, deixe só um resumo do assunto, com um link para ${outra.caminho} usando o nome do assunto. Não redirecione a inicial.`;
  }
  if (d.tipo === "juntas") {
    return "O Google costuma mostrar as duas na mesma busca, o que nem sempre é ruim. Só mexa se elas disserem a mesma coisa.";
  }
  return "Escolha qual página deve responder por essas buscas. Se as duas dizem o mesmo, junte o conteúdo nela e redirecione a outra (301). Se têm papéis diferentes, mude o título e o texto da outra para deixar isso claro.";
}
