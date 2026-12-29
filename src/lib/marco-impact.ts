import { classificarImpacto, type Veredito } from "./classificar-impacto";

export const JANELA_DIAS = 28;

export interface DiaGsc {
  metric_date: string;
  clicks: number;
  impressions: number;
  position?: number | string | null;
}

export interface PeriodoMetricas {
  clicks: number;
  impressions: number;
  /** Média ponderada por impressões; null quando não há o que ponderar. */
  position: number | null;
}

/** Primeiro e último dia com histórico. */
export interface Cobertura {
  primeiro: string;
  ultimo: string;
}

export type MarcoImpacto =
  | { status: "sem-dados" }
  | { status: "medindo"; diasDepois: number; antes: PeriodoMetricas | null }
  | { status: "pronto"; antes: PeriodoMetricas; depois: PeriodoMetricas; veredito: Veredito | null };

const DIA_MS = 24 * 60 * 60 * 1000;

function somarDias(iso: string, dias: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + dias * DIA_MS).toISOString().slice(0, 10);
}

export function somarPeriodo(rows: DiaGsc[], inicio: string, fim: string): PeriodoMetricas {
  let clicks = 0;
  let impressions = 0;
  let somaPosicao = 0;
  let pesoPosicao = 0;
  for (const r of rows) {
    if (r.metric_date < inicio || r.metric_date > fim) continue;
    clicks += Number(r.clicks || 0);
    const imp = Number(r.impressions || 0);
    impressions += imp;
    if (r.position != null && imp > 0) {
      somaPosicao += Number(r.position) * imp;
      pesoPosicao += imp;
    }
  }
  return { clicks, impressions, position: pesoPosicao > 0 ? somaPosicao / pesoPosicao : null };
}

/**
 * Compara os 28 dias antes com os 28 depois; o dia do marco fica de fora.
 * O Google não devolve linha para dia sem impressão, então um buraco no MEIO do
 * histórico conta como zero; só o que está fora do histórico é "falta de dados".
 * Para uma página, passe a `cobertura` do site: ela pode ter ficado semanas sem aparecer.
 */
export function calcularImpacto(eventDate: string, rows: DiaGsc[], cobertura?: Cobertura | null): MarcoImpacto {
  const marco = eventDate.slice(0, 10);
  let primeiro = cobertura?.primeiro ?? "";
  let ultimo = cobertura?.ultimo ?? "";
  for (const r of rows) {
    if (!primeiro || r.metric_date < primeiro) primeiro = r.metric_date;
    if (r.metric_date > ultimo) ultimo = r.metric_date;
  }

  const inicioAntes = somarDias(marco, -JANELA_DIAS);
  const fimAntes = somarDias(marco, -1);
  if (!primeiro || primeiro > inicioAntes) return { status: "sem-dados" };

  if (ultimo < somarDias(marco, JANELA_DIAS)) {
    const diff = Math.round((Date.parse(ultimo) - Date.parse(marco)) / DIA_MS);
    return {
      status: "medindo",
      diasDepois: Math.max(0, diff),
      antes: ultimo >= fimAntes ? somarPeriodo(rows, inicioAntes, fimAntes) : null,
    };
  }

  const antes = somarPeriodo(rows, inicioAntes, fimAntes);
  const depois = somarPeriodo(rows, somarDias(marco, 1), somarDias(marco, JANELA_DIAS));
  return { status: "pronto", antes, depois, veredito: classificarImpacto(antes, depois) };
}
