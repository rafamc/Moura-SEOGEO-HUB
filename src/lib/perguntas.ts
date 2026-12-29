/**
 * Estudo de perguntas: quais dúvidas levam ao site e quais ainda não têm resposta clara.
 * Só a regra, sem rede: a tela usa os tipos e a rota /api/perguntas usa as funções.
 */

export interface ConsultaNoGoogle {
  consulta: string;
  impressoes: number;
  cliques: number;
  posicao: number;
}

export interface GrupoDePerguntas {
  /** O jeito de perguntar que mais apareceu. */
  pergunta: string;
  /** Todos os jeitos, incluindo o principal. */
  variacoes: string[];
  impressoes: number;
  cliques: number;
  /** Média pesada pelas impressões. */
  posicao: number;
  /** Endereço que mais apareceu para essas buscas. null = o Google não informou. */
  pagina: string | null;
}

export type Situacao = "sem_resposta" | "com_resposta" | "nao_conferido";

export interface PerguntaAvaliada extends Omit<GrupoDePerguntas, "pagina"> {
  /** Caminho da página, sem o domínio. */
  pagina: string | null;
  situacao: Situacao;
  /** O que foi encontrado (ou por que não deu para conferir). */
  detalhe: string;
  jaEhPauta: boolean;
}

export interface ResultadoPerguntas {
  perguntas: PerguntaAvaliada[];
  /** Quantas buscas o Google informou no período, perguntas ou não. */
  consultas: number;
}

/** Título da página com quantas palavras tem o texto logo abaixo. */
export interface TituloDaPagina {
  texto: string;
  palavras: number;
  principal: boolean;
}

/** Sem acento, pontuação nem maiúsculas. */
export const simples = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Acima disso costuma ser um pedido colado de um chat de IA, não uma dúvida. */
const MAX_PALAVRAS = 25;

const COMECO =
  /^(o ?que|como|quant[oa]s?|qual|quais|quando|a?onde|por ?que|pq|quem|vale a pena|precisa|preciso(?! de)|posso|pode|devo|(para|pra) que|sera que|existe|tem como|e possivel|e preciso)\b/;
const NO_MEIO = /\b(quanto custa|vale a pena|(para|pra) que serve|como funciona|como fazer|o que (e|sao|significa)$|qual a diferenca)/;
const ESPANHOL = /\b(un|una|el|los|las|del|cual|donde|cuanto|cuando)\b/;

export function ehPerguntaDoGoogle(consulta: string): boolean {
  const texto = simples(consulta);
  return texto.split(" ").length <= MAX_PALAVRAS && !ESPANHOL.test(texto) && (COMECO.test(texto) || NO_MEIO.test(texto));
}

/** O que a pessoa quer saber. A ordem importa: "quanto tempo" vem antes de "quanto". */
const INTENCOES: [string, RegExp][] = [
  ["tempo", /\b(quanto tempo|quantos (dias|meses)|qual o prazo)\b/],
  ["custo", /\b(quanto (custa|cobra|e|fica|sai)|quanto|qual (e )?(o )?(valor|preco|custo))\b/],
  ["vale", /\bvale a pena\b/],
  ["diferenca", /\bdiferenca\b/],
  ["motivo", /\b(por que|porque|pq)\b/],
  ["definicao", /\bo ?que (e|sao|significa)\b/],
  ["serve", /\b(para|pra) que\b/],
  ["como", /\bcomo\b/],
  ["quando", /\bquando\b/],
  ["onde", /\ba?onde\b/],
  ["qual", /\bqua(l|is)\b/],
  ["quem", /\bquem\b/],
  ["o que", /\bo ?que\b/],
];
const intencaoDe = (texto: string) => INTENCOES.find(([, regra]) => regra.test(texto))?.[0] ?? null;

/** Palavras que não mudam o assunto. Os verbos do fim deixam "criar um site" igual a "fazer um site". */
const VAZIAS = new Set(
  ("a o as os e um uma uns umas de da do das dos em no na nos nas para pra por com que se sao ser foi ao aos ou eu meu minha seu sua " +
    "oque como quanto quanta quantos quantas qual quais quando onde aonde porque pq quem vale pena sera " +
    "custa cobra fica sai valor preco custo tempo leva demora serve significa diferenca entre " +
    "criar fazer ter construir montar desenvolver criacao").split(" ")
);

/** Palavras do assunto, só com o começo de cada uma: "termômetros" = "termômetro", "rastreada" = "rastreável". */
function assuntoDe(texto: string): Set<string> {
  return new Set(
    texto
      .split(" ")
      .filter((p) => p && !VAZIAS.has(p))
      .map((p) => (p.length > 3 ? p.replace(/s$/, "").slice(0, 6) : p))
  );
}

const emComum = (a: Set<string>, b: Set<string>) => [...a].filter((p) => b.has(p)).length;

/** Último trecho do endereço: /blog/x/ e /x/ são o mesmo artigo antes e depois da mudança. */
const artigoDe = (url: string | null) => url?.split(/[?#]/)[0].replace(/\/+$/, "").split("/").pop() ?? "";

/** Junta os jeitos parecidos de fazer a mesma pergunta. `paginaDe` diz qual endereço mais apareceu em cada busca. */
export function agruparPerguntas(consultas: ConsultaNoGoogle[], paginaDe: Map<string, string>): GrupoDePerguntas[] {
  const grupos: (GrupoDePerguntas & { intencao: string | null; assunto: Set<string>; peso: number })[] = [];
  for (const c of [...consultas].sort((a, b) => b.impressoes - a.impressoes)) {
    const texto = simples(c.consulta);
    const assunto = assuntoDe(texto);
    if (assunto.size === 0) continue; // "como funciona", sem dizer o quê
    const intencao = intencaoDe(texto);
    const pagina = paginaDe.get(c.consulta) ?? null;
    const grupo = grupos.find((g) => {
      if (g.intencao !== intencao) return false;
      const iguais = emComum(assunto, g.assunto);
      const semelhanca = iguais / (assunto.size + g.assunto.size - iguais);
      return semelhanca === 1 || (semelhanca >= 0.5 && artigoDe(pagina) === artigoDe(g.pagina));
    });
    if (!grupo) {
      grupos.push({ pergunta: c.consulta, variacoes: [c.consulta], impressoes: c.impressoes, cliques: c.cliques, posicao: c.posicao, pagina, intencao, assunto, peso: c.impressoes });
      continue;
    }
    grupo.variacoes.push(c.consulta);
    grupo.posicao = (grupo.posicao * grupo.peso + c.posicao * c.impressoes) / (grupo.peso + c.impressoes || 1);
    grupo.peso += c.impressoes;
    grupo.impressoes += c.impressoes;
    grupo.cliques += c.cliques;
  }
  return grupos
    .sort((a, b) => b.impressoes - a.impressoes)
    .map(({ pergunta, variacoes, impressoes, cliques, posicao, pagina }) => ({ pergunta, variacoes, impressoes, cliques, posicao, pagina }));
}

/**
 * Título que faz a mesma pergunta. Compara palavras, não sentido: por isso a tela pede para conferir.
 * Na dúvida, prefere não achar: um "com resposta" errado esconderia uma pauta boa.
 * `outraPagina`: o Google não ligou essa página à pergunta, então só vale um título quase igual.
 */
export function acharResposta(pergunta: string, titulos: TituloDaPagina[], outraPagina = false): TituloDaPagina | null {
  const texto = simples(pergunta);
  const intencao = intencaoDe(texto);
  const assunto = assuntoDe(texto);
  let melhor: TituloDaPagina | null = null;
  let nota = 0;
  for (const titulo of titulos) {
    const doTitulo = simples(titulo.texto);
    if (intencaoDe(doTitulo) !== intencao) continue;
    const palavras = assuntoDe(doTitulo);
    const iguais = emComum(assunto, palavras);
    if (iguais / assunto.size < 0.75) continue;
    const semelhanca = iguais / (assunto.size + palavras.size - iguais);
    // O título principal costuma ser comprido ("... em 2026: as faixas de preço"); basta cobrir a pergunta.
    if (semelhanca < (outraPagina ? 0.75 : titulo.principal ? 0 : 0.5)) continue;
    // Entre dois que servem, vence o que tem texto embaixo e menos palavras sobrando.
    const n = semelhanca + (titulo.principal || titulo.palavras > 0 ? 1 : 0);
    if (n > nota) [melhor, nota] = [titulo, n];
  }
  return melhor;
}
