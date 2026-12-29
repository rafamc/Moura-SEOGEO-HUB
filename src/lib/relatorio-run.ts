/**
 * Relatório mensal (só servidor): junta os números, avisa o admin e envia ao cliente.
 * O aviso roda dentro do cron do vigia; o envio ao cliente só acontece por clique na tela.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { CHAVE_MEDICAO_DESDE } from "./checklist";
import { consultarMesNoGoogle } from "./google-apis";
import type { DiaGsc } from "./marco-impact";
import { DIA_DO_RELATORIO, hojeEmBrasilia, mesDe, mesDoRelatorio, montarRelatorio, type Recorte, type Relatorio } from "./relatorio";
import { avisarRelatorioPronto } from "./relatorio-email";

export async function carregarRelatorio(admin: SupabaseClient, siteId: string, periodo: Recorte): Promise<Relatorio> {
  const { anterior } = periodo;
  // "Página nova" = sem sinal nos 3 meses antes (ou no período anterior inteiro, se for maior).
  const tresMeses = mesDe(periodo.inicio.slice(0, 7), -3).inicio;
  const antes = { inicio: tresMeses < anterior.inicio ? tresMeses : anterior.inicio, fim: anterior.fim };

  const [dias, conexao, marcos, google, medicao] = await Promise.all([
    admin
      .from("gsc_daily_metrics")
      .select("*")
      .eq("site_id", siteId)
      .eq("is_demo", false)
      .order("metric_date", { ascending: true }),
    admin.from("google_oauth_connections").select("gsc_last_ok_at").eq("site_id", siteId).maybeSingle(),
    admin
      .from("site_annotations")
      .select("event_date, title")
      .eq("site_id", siteId)
      .neq("category", "coleta")
      .gte("event_date", periodo.inicio)
      .lte("event_date", `${periodo.fim}T23:59:59`)
      .order("event_date", { ascending: true }),
    consultarMesNoGoogle(admin, siteId, { atual: periodo, anterior, antes }),
    admin
      .from("checklist_items")
      .select("confirmed_on")
      .eq("site_id", siteId)
      .eq("item_key", CHAVE_MEDICAO_DESDE)
      .maybeSingle(),
  ]);
  // Falha de leitura não pode parecer "site sem dados".
  // PGRST205 = a migration 0017 ainda não rodou.
  const erroMedicao = medicao.error?.code === "PGRST205" ? null : medicao.error;
  const erro = dias.error || conexao.error || marcos.error || erroMedicao;
  if (erro) throw new Error(`Erro ao ler os números do relatório: ${erro.message}`);

  return montarRelatorio({
    periodo,
    dias: (dias.data ?? []) as DiaGsc[],
    gscLidoEm: (conexao.data?.gsc_last_ok_at as string | null) ?? null,
    ...google,
    medicaoDesde: (medicao.data?.confirmed_on as string | undefined) ?? null,
    marcos: (marcos.data ?? []).map((m) => ({ data: m.event_date as string, titulo: m.title as string })),
  });
}

/** A partir do dia 5, avisa o admin uma vez por mês que há relatórios para revisar. */
export async function avisarRelatorio(admin: SupabaseClient, agora = new Date()): Promise<boolean> {
  if (Number(hojeEmBrasilia(agora).slice(8, 10)) < DIA_DO_RELATORIO) return false;
  const mes = mesDoRelatorio(agora);

  const destinos = await admin.from("report_recipients").select("site_id, emails, sites!inner(is_active)");
  // Antes da migration 0015 não há o que avisar.
  if (destinos.error?.code === "PGRST205") return false;
  if (destinos.error) throw new Error(destinos.error.message);
  const sites = ((destinos.data ?? []) as unknown as Array<{ emails: string[]; sites: { is_active: boolean } }>)
    .filter((d) => d.sites.is_active && d.emails.length > 0).length;
  if (sites === 0) return false;

  // A chave primária do mês é a trava: quem gravar primeiro avisa.
  const trava = await admin.from("report_notices").insert({ month: mes.id });
  if (trava.error?.code === "23505") return false;
  if (trava.error) throw new Error(trava.error.message);
  try {
    await avisarRelatorioPronto(mes, sites);
  } catch (err) {
    await admin.from("report_notices").delete().eq("month", mes.id);
    throw err;
  }
  return true;
}
