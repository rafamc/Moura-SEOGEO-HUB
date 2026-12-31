/** Rolagem e cliques (só servidor): confere o que o Moura Conector enviou, grava e lê os totais. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { APARELHOS, ehMedida, type LinhaLeitura, type SomasLeitura } from "./leitura";
import { caminhoVisitado } from "./robos-ia";
import { ErroRobos } from "./robos-ia-server";

export const DIAS_NA_TELA = 28;
const DIAS_GUARDADOS = 90;
const MAX_LINHAS = 1000;
const DIA_MS = 24 * 3_600_000;

export const diasAtras = (n: number, agora = new Date()) => new Date(agora.getTime() - n * DIA_MS).toISOString().slice(0, 10);

function validar(bruto: unknown, agora: Date): (LinhaLeitura & { day: string })[] {
  if (!Array.isArray(bruto)) throw new ErroRobos("Formato inválido.", 400);
  if (bruto.length > MAX_LINHAS) throw new ErroRobos("Linhas demais em um envio só.", 413);
  const min = diasAtras(DIAS_GUARDADOS, agora);
  // Um dia de folga: o fuso do site pode estar à frente.
  const max = diasAtras(-1, agora);
  return bruto.flatMap((item) => {
    const l = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const { day, path, metric, total } = l;
    const device = APARELHOS.find((a) => a === l.device);
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)) || day < min || day > max) return [];
    if (!device || typeof path !== "string" || !path.startsWith("/") || typeof metric !== "string" || !ehMedida(metric)) return [];
    if (typeof total !== "number" || !Number.isInteger(total) || total < 1 || total > 1_000_000) return [];
    return [{ day, path: caminhoVisitado(path), device, metric, total }];
  });
}

function erroDoBanco(error: { code?: string; message: string }): Error {
  const falta = ["PGRST202", "PGRST205", "42P01", "42883"].includes(error.code ?? "");
  return falta ? new ErroRobos("Falta rodar a migration 0021 no Supabase.", 503) : new Error(error.message);
}

/** Enviar o mesmo dia de novo não soma: a função do banco fica com o maior total. */
export async function gravarLeitura(supabase: SupabaseClient, siteId: string, bruto: unknown, agora: Date = new Date()): Promise<number> {
  const linhas = validar(bruto, agora);
  if (linhas.length === 0) return 0;
  const { error } = await supabase.rpc("gravar_leitura", { p_site: siteId, p_linhas: linhas });
  if (error) throw erroDoBanco(error);

  const limpeza = await supabase.from("page_reading").delete().eq("site_id", siteId).lt("day", diasAtras(DIAS_GUARDADOS, agora));
  // A limpeza é só arrumação: falhar aqui não desfaz o que foi gravado.
  if (limpeza.error) console.error("[leitura] limpeza", limpeza.error.message);
  return linhas.length;
}

export async function lerLeitura(supabase: SupabaseClient, siteId: string): Promise<SomasLeitura> {
  const { data, error } = await supabase.rpc("resumo_leitura", { p_site: siteId, p_de: diasAtras(DIAS_NA_TELA) });
  if (error) throw erroDoBanco(error);
  return data as SomasLeitura;
}
