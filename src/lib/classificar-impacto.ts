import type { PeriodoMetricas } from "./marco-impact";

export type Veredito = "melhorou" | "piorou" | "estavel";

/**
 * Resume o que MUDOU DEPOIS de um marco (não o que o marco causou).
 * Recebe os totais dos 28 dias antes e dos 28 dias depois.
 *
 * - clicks / impressions: soma do período (pode ser 0).
 * - position: média ponderada por impressões. MENOR é melhor. null = sem impressões.
 *
 * Retornar null = sem selo na tela (só os números).
 */
export function classificarImpacto(
  antes: PeriodoMetricas,
  depois: PeriodoMetricas
): Veredito | null {
  if (Math.max(antes.clicks, depois.clicks) < 20) return null; // pouco volume: é ruído
  const varCliques = (depois.clicks - antes.clicks) / Math.max(antes.clicks, 1);
  const subiu = antes.position !== null && depois.position !== null ? antes.position - depois.position : 0;
  const cliques = Math.abs(varCliques) >= 0.15 ? Math.sign(varCliques) : 0; // mudou 15% ou mais
  const posicao = Math.abs(subiu) >= 1 ? Math.sign(subiu) : 0; // andou 1 posição ou mais
  if (cliques * posicao < 0) return null; // sinais opostos: só os números
  const saldo = cliques + posicao;
  return saldo > 0 ? "melhorou" : saldo < 0 ? "piorou" : "estavel";
}
