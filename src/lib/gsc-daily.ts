import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Grava a série diária do Search Console.
 * Quem chama apaga os dias antigos antes, então um erro aqui deixaria o site sem histórico:
 * se o banco ainda não tiver a coluna `position` (migration 0009), grava sem ela.
 */
export async function insertGscDaily(
  client: SupabaseClient,
  rows: Array<Record<string, unknown>>
): Promise<{ error: { message: string } | null }> {
  if (rows.length === 0) return { error: null };
  const { error } = await client.from("gsc_daily_metrics").insert(rows);
  if (error?.code === "PGRST204" && error.message.includes("position")) {
    const semPosicao = rows.map((row) => {
      const copy = { ...row };
      delete copy.position;
      return copy;
    });
    return client.from("gsc_daily_metrics").insert(semPosicao);
  }
  return { error };
}
