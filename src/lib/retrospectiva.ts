import { somarPeriodo, type DiaGsc, type PeriodoMetricas } from "./marco-impact";

export const ANO = 2026;

/** Abaixo disso no trimestre final, o "crescimento" é pequeno demais para virar destaque. */
const MINIMO_PARA_DESTACAR = 20;
/** O Google atrasa alguns dias: um mês conta como fechado mesmo faltando até isto no fim. */
const FOLGA_FIM_DE_MES = 5;
const DIAS_SEM_SYNC = 7;

export const NOMES_MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export interface MesRetrospectiva extends PeriodoMetricas {
  /** 0 = janeiro */
  mes: number;
  /** O Google tem histórico cobrindo (ao menos parte d)o mês. */
  temDados: boolean;
  fechado: boolean;
}

export interface Crescimento {
  metrica: "cliques" | "impressoes";
  de: number;
  para: number;
  /** Meses (0 a 11) das duas pontas comparadas. */
  mesesAntes: number[];
  mesesDepois: number[];
}

export interface Retrospectiva {
  /** Primeiro e último dia de 2026 cobertos (AAAA-MM-DD). */
  inicio: string;
  fim: string;
  totais: PeriodoMetricas;
  meses: MesRetrospectiva[];
  /** Até 3 meses, do melhor para o pior, em cliques (empate: impressões). */
  melhoresMeses: number[];
  crescimento: Crescimento | null;
  motivoSemCrescimento: "poucos-meses" | "sem-alta" | null;
  avisoInicio: boolean;
  avisoSemSync: boolean;
}

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * A regra do destaque: últimos 3 meses fechados contra os 3 primeiros.
 * Entre cliques e impressões, fica a métrica que mais cresceu.
 */
function maiorCrescimento(meses: MesRetrospectiva[]): Pick<Retrospectiva, "crescimento" | "motivoSemCrescimento"> {
  const fechados = meses.filter((m) => m.fechado);
  if (fechados.length < 6) return { crescimento: null, motivoSemCrescimento: "poucos-meses" };

  const antes = fechados.slice(0, 3);
  const depois = fechados.slice(-3);
  const soma = (lista: MesRetrospectiva[], campo: "clicks" | "impressions") =>
    lista.reduce((acc, m) => acc + m[campo], 0);

  const candidatas = (
    [
      ["cliques", "clicks"],
      ["impressoes", "impressions"],
    ] as const
  )
    .map(([metrica, campo]) => ({ metrica, de: soma(antes, campo), para: soma(depois, campo) }))
    .filter((c) => c.para > c.de && c.para >= MINIMO_PARA_DESTACAR)
    // Base zero daria "infinito por cento": só vale se não houver outra opção.
    .sort((a, b) => (b.de > 0 ? b.para / b.de : 0) - (a.de > 0 ? a.para / a.de : 0));

  if (candidatas.length === 0) return { crescimento: null, motivoSemCrescimento: "sem-alta" };
  return {
    crescimento: {
      ...candidatas[0],
      mesesAntes: antes.map((m) => m.mes),
      mesesDepois: depois.map((m) => m.mes),
    },
    motivoSemCrescimento: null,
  };
}

/** Monta o ano a partir da série diária do Search Console. Devolve null se não há um dia de 2026. */
export function calcularRetrospectiva(rows: DiaGsc[], hoje: Date = new Date()): Retrospectiva | null {
  let primeiro = "";
  let ultimo = "";
  for (const r of rows) {
    if (!primeiro || r.metric_date < primeiro) primeiro = r.metric_date;
    if (r.metric_date > ultimo) ultimo = r.metric_date;
  }

  const inicioAno = `${ANO}-01-01`;
  const fimAno = `${ANO}-12-31`;
  if (!primeiro || ultimo < inicioAno || primeiro > fimAno) return null;

  const meses: MesRetrospectiva[] = NOMES_MESES.map((_, mes) => {
    const prefixo = `${ANO}-${String(mes + 1).padStart(2, "0")}`;
    const comeco = `${prefixo}-01`;
    const ultimoDia = Date.UTC(ANO, mes + 1, 0);
    return {
      mes,
      temDados: primeiro <= iso(ultimoDia) && ultimo >= comeco,
      fechado: primeiro <= comeco && ultimo >= iso(ultimoDia - FOLGA_FIM_DE_MES * 86_400_000),
      ...somarPeriodo(rows, comeco, `${prefixo}-31`),
    };
  });

  const melhoresMeses = meses
    .filter((m) => m.clicks > 0)
    .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
    .slice(0, 3)
    .map((m) => m.mes);

  const limiteSync = iso(hoje.getTime() - DIAS_SEM_SYNC * 86_400_000);

  return {
    inicio: primeiro > inicioAno ? primeiro : inicioAno,
    fim: ultimo < fimAno ? ultimo : fimAno,
    totais: somarPeriodo(rows, inicioAno, fimAno),
    meses,
    melhoresMeses,
    ...maiorCrescimento(meses),
    avisoInicio: primeiro > inicioAno,
    avisoSemSync: ultimo < fimAno && ultimo < limiteSync,
  };
}
