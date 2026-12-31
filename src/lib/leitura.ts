/**
 * Rolagem e cliques (client-safe): o que o Moura Conector 1.3 conta e as frases da tela.
 * Só somas por página: não há nada aqui que identifique um visitante.
 */

export const APARELHOS = ["celular", "computador"] as const;
export type Aparelho = (typeof APARELHOS)[number];

const TIPOS_CLIQUE = ["whatsapp", "telefone", "email", "interno", "externo", "botao", "imagem"] as const;
type TipoClique = (typeof TIPOS_CLIQUE)[number];
const PARTES = ["comeco", "meio", "fim", "fixo"] as const;
type Parte = (typeof PARTES)[number];

/** Ao mudar, mudar também moura_conector_metrics() no plugin. */
const MEDIDAS = new Set<string>([
  "visitas", "rolagem", "r25", "r50", "r75", "r100", "contato_tem", "contato_visto",
  ...TIPOS_CLIQUE.flatMap((t) => PARTES.map((p) => `c_${t}_${p}`)),
]);
export const ehMedida = (m: string) => MEDIDAS.has(m);

/** Mínimos por página e aparelho. Com 50 visitas, a margem ainda é de uns 14 pontos para mais ou para menos. */
export const MINIMO_FRASES = 50;
export const MINIMO_COMPARAR = 100;
/** Diferença entre celular e computador que vale uma frase, em pontos (0,2 = 20 pontos). */
const DIFERENCA = 0.2;

export interface LinhaLeitura {
  path: string;
  device: Aparelho;
  metric: string;
  total: number;
}
export interface DiaFora {
  path: string;
  device: Aparelho;
  day: string;
}
export interface SomasLeitura {
  ultimo: string | null;
  linhas: LinhaLeitura[];
  fora: DiaFora[];
}

export interface Frase {
  texto: string;
  /** true = vale olhar: pode ter algo a melhorar. */
  atencao?: boolean;
}
export interface PaginaLeitura {
  path: string;
  visitas: Record<Aparelho, number>;
  /** Vazio = ainda não chegou ao mínimo de visitas. */
  frases: Record<Aparelho, Frase[]>;
  comparacoes: string[];
  diasFora: DiaFora[];
}

type Somas = Map<string, number>;

/** "4 de cada 10 visitas chegam": sem porcentagem quebrada, que daria falsa precisão. */
function deCada10(parte: number, total: number, singular: string, plural: string): string {
  if (parte === 0) return `Nenhuma visita ${singular}`;
  const n = Math.round((10 * parte) / total);
  if (n === 0) return `Menos de 1 em cada 10 visitas ${singular}`;
  if (n === 1) return `1 de cada 10 visitas ${singular}`;
  if (n === 5) return `Metade das visitas ${singular}`;
  if (n === 10) return `${parte === total ? "Todas" : "Quase todas"} as visitas ${plural}`;
  return `${n} de cada 10 visitas ${plural}`;
}

const LUGAR: Record<Parte, string> = {
  comeco: "no começo",
  meio: "no meio",
  fim: "no fim",
  fixo: "no botão fixo na tela",
};
const CLIQUES: [TipoClique, string][] = [
  ["whatsapp", "no WhatsApp"],
  ["telefone", "no telefone"],
  ["email", "no e-mail"],
  ["interno", "em links do site"],
  ["externo", "em links de fora"],
  ["botao", "em outros botões"],
];

function cliques(s: Somas, tipo: TipoClique) {
  const partes = PARTES.map((parte) => ({ parte, n: s.get(`c_${tipo}_${parte}`) ?? 0 })).sort((a, b) => b.n - a.n);
  return { total: partes.reduce((t, p) => t + p.n, 0), maior: partes[0] };
}

const contagem = (n: number) => `${n.toLocaleString("pt-BR")} ${n === 1 ? "clique" : "cliques"}`;

function frasesDe(s: Somas): Frase[] {
  const v = (m: string) => s.get(m) ?? 0;
  const visitas = v("visitas");
  if (visitas < MINIMO_FRASES) return [];
  const frases: Frase[] = [];

  const rolagem = v("rolagem");
  if (rolagem >= MINIMO_FRASES) {
    frases.push({ texto: `${deCada10(v("r50"), rolagem, "chega", "chegam")} ao meio da página.`, atencao: v("r50") / rolagem < 0.4 });
    frases.push({ texto: `${deCada10(v("r100"), rolagem, "chega", "chegam")} ao fim.` });
  } else if (rolagem < visitas / 2) {
    frases.push({ texto: "A página quase cabe na tela: não há rolagem para medir." });
  }

  const comContato = v("contato_tem");
  if (comContato >= MINIMO_FRASES) {
    const viram = v("contato_visto");
    frases.push({
      texto: `${deCada10(viram, comContato, "chega", "chegam")} a ver o contato.`,
      atencao: viram / comContato < 0.5,
    });
  } else if (comContato === 0) {
    frases.push({ texto: "Sem contato no meio do conteúdo.", atencao: true });
  }

  for (const [tipo, onde] of CLIQUES) {
    const { total, maior } = cliques(s, tipo);
    if (total === 0) continue;
    const lugar = maior.n === total ? `, ${LUGAR[maior.parte]}` : maior.n > total / 2 ? `, a maioria ${LUGAR[maior.parte]}` : "";
    frases.push({ texto: `${contagem(total)} ${onde}${lugar}.` });
  }
  const imagens = cliques(s, "imagem").total;
  if (imagens >= 5 && imagens / visitas >= 0.05) {
    frases.push({ texto: `${contagem(imagens)} em imagens que não abrem nada.`, atencao: true });
  }
  return frases;
}

function comparar(celular: Somas, computador: Somas): string[] {
  const pares: [string, string, string][] = [
    ["r50", "rolagem", "chega ao meio da página"],
    ["contato_visto", "contato_tem", "vê o contato"],
  ];
  return pares.flatMap(([medida, base, acao]) => {
    const a = celular.get(base) ?? 0;
    const b = computador.get(base) ?? 0;
    if (a < MINIMO_COMPARAR || b < MINIMO_COMPARAR) return [];
    const cel = (celular.get(medida) ?? 0) / a;
    const comp = (computador.get(medida) ?? 0) / b;
    if (Math.abs(cel - comp) < DIFERENCA) return [];
    const em10 = (x: number) => Math.round(x * 10);
    return [`No celular, ${cel < comp ? "menos" : "mais"} gente ${acao} do que no computador: ${em10(cel)} contra ${em10(comp)} de cada 10.`];
  });
}

export function resumirLeitura({ linhas, fora }: SomasLeitura): PaginaLeitura[] {
  const paginas = new Map<string, Record<Aparelho, Somas>>();
  const daPagina = (path: string) => {
    let p = paginas.get(path);
    if (!p) paginas.set(path, (p = { celular: new Map(), computador: new Map() }));
    return p;
  };
  for (const l of linhas) daPagina(l.path)[l.device].set(l.metric, l.total);
  for (const f of fora) daPagina(f.path);

  return [...paginas]
    .map(([path, somas]): PaginaLeitura => {
      for (const s of Object.values(somas)) {
        // Uma parte nunca passa do todo, mesmo se algum envio se perdeu.
        const limitar = (m: string, base: string) => {
          if (s.has(m)) s.set(m, Math.min(s.get(m)!, s.get(base) ?? 0));
        };
        for (const m of [...s.keys()]) if (m !== "visitas") limitar(m, "visitas");
        for (const m of ["r25", "r50", "r75", "r100"]) limitar(m, "rolagem");
        limitar("contato_visto", "contato_tem");
      }
      return {
        path,
        visitas: { celular: somas.celular.get("visitas") ?? 0, computador: somas.computador.get("visitas") ?? 0 },
        frases: { celular: frasesDe(somas.celular), computador: frasesDe(somas.computador) },
        comparacoes: comparar(somas.celular, somas.computador),
        diasFora: fora.filter((f) => f.path === path),
      };
    })
    .sort((a, b) => b.visitas.celular + b.visitas.computador - a.visitas.celular - a.visitas.computador || a.path.localeCompare(b.path));
}
