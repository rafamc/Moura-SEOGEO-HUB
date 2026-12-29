/**
 * Alertas (só servidor): busca os números, sincroniza o Google e guarda o resultado.
 * Roda dentro do mesmo cron do vigia da Segurança, antes dele. Os avisos entram na
 * mesma fila de e-mail (`security_watch.pending_events`).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { avaliar, type Abertos, type EntradaAlertas } from "./alerts";
import { testAndSyncGoogleApis } from "./google-apis";
import type { WatchEvent } from "./security-watch";

export interface SiteAlertas {
  id: string;
  name: string;
  domain: string;
  entrada: EntradaAlertas;
}

export async function carregarEntradas(admin: SupabaseClient): Promise<SiteAlertas[]> {
  const [sites, conexoes] = await Promise.all([
    admin.from("sites").select("id, name, domain").eq("is_active", true).order("name"),
    admin.from("google_oauth_connections").select("site_id, status, last_error, ga4_last_ok_at, gsc_last_ok_at"),
  ]);
  // Falha de leitura não pode parecer "site sem dados".
  if (sites.error) throw new Error(`Erro ao listar sites: ${sites.error.message}`);
  if (conexoes.error) throw new Error(`Erro ao ler conexões: ${conexoes.error.message}`);

  return Promise.all(
    (sites.data || []).map(async (s) => {
      const serie = () => admin.from("gsc_daily_metrics").select("metric_date, clicks").eq("site_id", s.id).eq("is_demo", false);
      const [primeiro, recentes, eventos] = await Promise.all([
        serie().order("metric_date", { ascending: true }).limit(1),
        serie().order("metric_date", { ascending: false }).limit(70),
        admin.from("ga4_contact_events").select("event_date, event_name, event_count").eq("site_id", s.id).eq("is_demo", false),
      ]);
      const erro = primeiro.error || recentes.error || eventos.error;
      if (erro) throw new Error(`Erro ao ler os números de ${s.name}: ${erro.message}`);
      const c = (conexoes.data || []).find((x) => x.site_id === s.id);
      return {
        id: s.id as string,
        name: s.name as string,
        domain: s.domain as string,
        entrada: {
          conexao: c
            ? {
                status: c.status as string,
                lastError: c.last_error as string | null,
                ga4LastOkAt: c.ga4_last_ok_at as string | null,
                gscLastOkAt: c.gsc_last_ok_at as string | null,
              }
            : null,
          primeiroDia: (primeiro.data?.[0]?.metric_date as string) ?? null,
          cliques: (recentes.data || []).map((r) => ({ data: r.metric_date as string, cliques: r.clicks as number })),
          eventos: (eventos.data || []).map((r) => ({
            data: r.event_date as string,
            nome: r.event_name as string,
            total: r.event_count as number,
          })),
        },
      };
    })
  );
}

export interface ResumoAlertas {
  synced: number;
  syncFailed: number;
  alertsOpened: number;
}

/** Atualiza os números de quem está conectado. Um site com erro não para os outros. */
async function sincronizar(admin: SupabaseClient): Promise<{ synced: number; syncFailed: number }> {
  const { data, error } = await admin.from("google_oauth_connections").select("site_id, sites!inner(is_active)").neq("status", "revoked");
  if (error) throw new Error(`Erro ao ler conexões: ${error.message}`);
  let synced = 0;
  let syncFailed = 0;
  for (const c of (data || []) as unknown as Array<{ site_id: string; sites: { is_active: boolean } }>) {
    if (!c.sites.is_active) continue;
    try {
      const r = await testAndSyncGoogleApis(admin, c.site_id, true);
      if (r.ga4.ok || r.gsc.ok) synced += 1;
      else syncFailed += 1;
    } catch (err) {
      syncFailed += 1;
      console.error(`[alertas] sync ${c.site_id}: ${err instanceof Error ? err.message : "falha"}`);
    }
  }
  return { synced, syncFailed };
}

export async function rodarAlertas(admin: SupabaseClient): Promise<ResumoAlertas> {
  // Antes de sincronizar: sem a coluna (migration 0013), não há onde lembrar o que já foi avisado.
  const memoria = await admin.from("security_watch").select("site_id, alerts, pending_events");
  if (memoria.error) throw new Error(`Alertas parados (migration 0013 aplicada?): ${memoria.error.message}`);
  const porSite = new Map((memoria.data || []).map((r) => [r.site_id as string, r]));

  const sync = await sincronizar(admin);
  let alertsOpened = 0;
  for (const site of await carregarEntradas(admin)) {
    const prev = porSite.get(site.id);
    const { abertos, avisos } = avaliar(site.entrada, (prev?.alerts as Abertos) ?? {});
    alertsOpened += avisos.filter((a) => a.kind !== "resolvido").length;
    const { error } = await admin.from("security_watch").upsert(
      {
        site_id: site.id,
        alerts: abertos,
        pending_events: [...((prev?.pending_events as WatchEvent[]) ?? []), ...avisos],
        updated_at: new Date().toISOString(),
      },
      { onConflict: "site_id" }
    );
    if (error) throw new Error(`Erro ao salvar alertas: ${error.message}`);
  }
  return { ...sync, alertsOpened };
}
