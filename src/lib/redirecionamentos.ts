/**
 * Erros 404 que o Google ainda mostra: sugestão de destino e arquivo de 301.
 * Sem nada de servidor aqui, porque a tela também usa (monta o CSV no navegador).
 */

export interface PaginaQuebrada {
  /** Caminho exatamente como o Google mostra (com ?parâmetros, sem #). */
  caminho: string;
  status: number;
  impressoes: number;
  cliques: number;
  /** Destino sugerido; null = a pessoa escolhe. */
  sugestao: string | null;
  motivo: "cadastrado" | "parecido" | "sem_par";
}

export interface Resultado404 {
  quebradas: PaginaQuebrada[];
  /** Páginas que responderam bem, para escolher outro destino. */
  vivas: string[];
  verificadas: number;
  encontradas: number;
  /** Não respondeu (erro 5xx, tempo esgotado): não dá para afirmar nada. */
  semResposta: number;
}

const PALAVRAS_VAZIAS = new Set(["de", "da", "do", "das", "dos", "em", "para", "com", "e", "a", "o", "blog", "category", "tag", "page"]);

function palavras(caminho: string): string[] {
  let texto = caminho.split("?")[0];
  try {
    texto = decodeURIComponent(texto);
  } catch {
    /* mantém o texto cru */
  }
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\.(html?|php)$/, "")
    .split(/[^a-z0-9]+/)
    .filter((p) => p && !PALAVRAS_VAZIAS.has(p));
}

/** 0 a 1: quanto das palavras das duas URLs é igual. */
function semelhanca(a: string[], b: string[]): number {
  const outras = new Set(b);
  const iguais = [...new Set(a)].filter((p) => outras.has(p)).length;
  const total = new Set([...a, ...b]).size;
  return total ? iguais / total : 0;
}

/**
 * O que sugerir quando nenhuma página se parece com a quebrada?
 * Hoje: nada (a pessoa escolhe). Outras saídas: a página "mãe" (/servicos/x/ → /servicos/)
 * ou a inicial — mas o Google trata muito 301 para a inicial como "soft 404".
 *
 * TODO(Rafael): troque a regra se quiser. `vivas` são os caminhos que respondem bem.
 */
export function semParecido(quebrada: string, vivas: string[]): string | null {
  return null;
}

/** Só sugere destino que acabou de responder bem (nunca inventa URL). */
export function sugerirDestino(
  quebrada: string,
  vivas: string[]
): Pick<PaginaQuebrada, "sugestao" | "motivo"> {
  const alvo = palavras(quebrada);
  let melhor: string | null = null;
  let nota = 0;
  for (const viva of vivas) {
    if (viva === "/") continue;
    const n = semelhanca(alvo, palavras(viva));
    if (n > nota) {
      melhor = viva;
      nota = n;
    }
  }
  if (melhor && nota >= 0.4) return { sugestao: melhor, motivo: "parecido" };
  return { sugestao: semParecido(quebrada, vivas), motivo: "sem_par" };
}

const celula = (v: string) => `"${v.replace(/"/g, '""')}"`;

/** Formato de importação do plugin Redirection: origem, destino, regex, código. */
export function csvRedirection(linhas: Array<{ origem: string; destino: string }>): string {
  return [
    "source,target,regex,code",
    ...linhas.map((l) => `${celula(l.origem)},${celula(l.destino)},0,301`),
  ].join("\n");
}
