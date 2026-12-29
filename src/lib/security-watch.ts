/**
 * Vigia diário da Segurança (só servidor).
 *
 * Analogia WP: é a função pendurada num evento do WP-Cron. Quem dá a hora é o
 * Cron Job da Hostinger, que chama /api/cron/seguranca uma vez por dia.
 *
 * Só avisa o que MUDOU. O aviso fica em `pending_events` até o e-mail sair de verdade.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { runSecurityRefresh, type SecurityRefreshResult } from "./auditor";
import { watchPlugins, type PluginWatchResult } from "./plugin-watch";
import type { FindingSeverity } from "./types";

export type WatchEventKind = "novo" | "voltou" | "resolvido" | "caiu" | "no_ar" | "queda" | "contato" | "conexao" | "conector";

export interface WatchEvent {
  kind: WatchEventKind;
  title: string;
  severity: FindingSeverity | null;
  at: string;
}

export interface SiteReport {
  siteName: string;
  domain: string;
  events: WatchEvent[];
}

interface WatchRow {
  site_id: string;
  last_run_at: string | null;
  last_complete_at: string | null;
  down_since: string | null;
  pending_events: WatchEvent[] | null;
}

export interface WatchDeps {
  refresh: (supabase: SupabaseClient, siteId: string) => Promise<SecurityRefreshResult>;
  /** Compara os plugins enviados pelo Moura Conector. */
  plugins: (supabase: SupabaseClient, siteId: string) => Promise<PluginWatchResult>;
  sendReport: (reports: SiteReport[]) => Promise<void>;
  wait: (ms: number) => Promise<void>;
}

export interface WatchSummary {
  sites: number;
  failed: number;
  /** Sites em que a comparação de plugins falhou (o resto da verificação seguiu). */
  pluginsFailed: number;
  down: number;
  events: number;
  emailSent: boolean;
  emailError: string | null;
}

const PARALLEL = 3;
const RETRY_DELAY_MS = 20_000;

/** Fora do ar = não respondeu (sem ser culpa do certificado) ou respondeu com erro 5xx. */
export function isDown(r: SecurityRefreshResult): boolean {
  if (r.certInvalid) return false;
  return Boolean(r.unreachable) || (r.homeStatus ?? 0) >= 500;
}

/**
 * Compara com a memória do site e devolve os avisos.
 * Primeira verificação completa: só registra a situação, para não avisar todos os alertas antigos.
 */
export function buildEvents(
  r: SecurityRefreshResult,
  before: { firstRun: boolean; downSince: string | null }
): WatchEvent[] {
  const at = r.checkedAt;
  const events: WatchEvent[] = [];
  const down = isDown(r);
  if (down && !before.downSince) {
    const why = r.homeStatus ? `respondeu com erro ${r.homeStatus}` : "não respondeu";
    events.push({ kind: "caiu", title: `O site ${why} em duas tentativas`, severity: "critico", at });
  }
  if (!down && before.downSince) {
    events.push({ kind: "no_ar", title: "O site voltou a responder", severity: null, at });
  }
  if (before.firstRun) return events;
  for (const c of r.changes.opened) events.push({ kind: "novo", title: c.title, severity: c.severity, at });
  for (const c of r.changes.reopened) events.push({ kind: "voltou", title: c.title, severity: c.severity, at });
  for (const c of r.changes.resolved) events.push({ kind: "resolvido", title: c.title, severity: c.severity, at });
  return events;
}

/** Junta as duas tentativas: a primeira pode ter gravado mudanças que a segunda já não enxerga. */
function mergeChanges(first: SecurityRefreshResult, second: SecurityRefreshResult): SecurityRefreshResult {
  return {
    ...second,
    changes: {
      opened: [...first.changes.opened, ...second.changes.opened],
      reopened: [...first.changes.reopened, ...second.changes.reopened],
      resolved: [...first.changes.resolved, ...second.changes.resolved],
    },
  };
}

export async function runSecurityWatch(supabase: SupabaseClient, deps: WatchDeps): Promise<WatchSummary> {
  const [sitesRes, stateRes] = await Promise.all([
    supabase.from("sites").select("id, name, domain").eq("is_active", true).order("name"),
    supabase.from("security_watch").select("site_id, last_run_at, last_complete_at, down_since, pending_events"),
  ]);
  if (sitesRes.error) throw new Error(`Erro ao listar sites: ${sitesRes.error.message}`);
  // Sem a memória não dá para saber o que já foi avisado: para antes de verificar.
  if (stateRes.error) throw new Error(`Erro ao ler security_watch (migration 0010 aplicada?): ${stateRes.error.message}`);

  const sites = (sitesRes.data || []) as Array<{ id: string; name: string; domain: string }>;
  const memory = new Map(((stateRes.data || []) as WatchRow[]).map((r) => [r.site_id, r]));
  const reports: Array<SiteReport & { siteId: string }> = [];
  let failed = 0;
  let pluginsFailed = 0;
  let down = 0;
  let newEvents = 0;

  const save = async (row: Record<string, unknown>) => {
    const { error } = await supabase
      .from("security_watch")
      .upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: "site_id" });
    if (error) throw new Error(`Erro ao salvar security_watch: ${error.message}`);
  };

  const refreshTwice = async (siteId: string) => {
    const first = await deps.refresh(supabase, siteId);
    if (!isDown(first)) return first;
    // Pode ser um soluço de rede: espera e confere de novo antes de avisar.
    await deps.wait(RETRY_DELAY_MS);
    return mergeChanges(first, await deps.refresh(supabase, siteId));
  };

  const checkSite = async (site: (typeof sites)[number]) => {
    const prev = memory.get(site.id);
    let pending = prev?.pending_events ?? [];
    // Separado da verificação do site: vale mesmo com ele fora do ar, e uma falha não derruba a outra.
    const pluginsFailure = (err: unknown) => {
      pluginsFailed += 1;
      console.error(`[vigia] plugins de ${site.name}: ${err instanceof Error ? err.message : "falha"}`);
      return null;
    };
    const [plugins, home] = await Promise.all([
      deps.plugins(supabase, site.id).catch(pluginsFailure),
      refreshTwice(site.id).then(
        (result) => ({ result }),
        (error: unknown) => ({ error })
      ),
    ]);
    pending = [...pending, ...(plugins?.events ?? [])];
    newEvents += plugins?.events.length ?? 0;
    let saved = false;
    try {
      if ("error" in home) throw home.error;
      const result = home.result;
      const events = buildEvents(result, {
        firstRun: !prev?.last_complete_at,
        downSince: prev?.down_since ?? null,
      });
      const siteDown = isDown(result);
      if (siteDown) down += 1;
      newEvents += events.length;
      pending = [...pending, ...events];
      await save({
        site_id: site.id,
        last_run_at: result.checkedAt,
        last_complete_at: siteDown || result.unreachable ? (prev?.last_complete_at ?? null) : result.checkedAt,
        down_since: siteDown ? (prev?.down_since ?? result.checkedAt) : null,
        last_error: null,
        pending_events: pending,
      });
      saved = true;
    } catch (err) {
      // Um site com problema não pode impedir os outros.
      failed += 1;
      const message = err instanceof Error ? err.message : "Falha desconhecida";
      console.error(`[vigia] ${site.name}: ${message}`);
      const row = { site_id: site.id, last_run_at: new Date().toISOString(), last_error: message, pending_events: pending };
      saved = await save(row).then(
        () => true,
        () => false
      );
    }
    // Só marca "já avisei" com o aviso guardado na fila.
    if (saved && plugins) await plugins.commit().catch(pluginsFailure);
    if (pending.length > 0) {
      reports.push({ siteId: site.id, siteName: site.name, domain: site.domain, events: pending });
    }
  };

  const queue = [...sites];
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL, sites.length) }, async () => {
      for (let site = queue.shift(); site; site = queue.shift()) await checkSite(site);
    })
  );

  let emailSent = false;
  let emailError: string | null = null;
  if (reports.length > 0) {
    reports.sort((a, b) => a.siteName.localeCompare(b.siteName, "pt-BR"));
    try {
      await deps.sendReport(reports);
      emailSent = true;
    } catch (err) {
      emailError = err instanceof Error ? err.message : "Falha no envio";
      console.error(`[vigia] e-mail não saiu, avisos guardados para amanhã: ${emailError}`);
    }
    if (emailSent) {
      const { error } = await supabase
        .from("security_watch")
        .update({ pending_events: [], updated_at: new Date().toISOString() })
        .in("site_id", reports.map((r) => r.siteId));
      if (error) throw new Error(`E-mail enviado, mas os avisos não foram limpos: ${error.message}`);
    }
  }

  return { sites: sites.length, failed, pluginsFailed, down, events: newEvents, emailSent, emailError };
}

export const defaultWatchDeps: Omit<WatchDeps, "sendReport"> = {
  refresh: runSecurityRefresh,
  plugins: watchPlugins,
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};
