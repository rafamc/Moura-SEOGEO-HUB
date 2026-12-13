import type { SupabaseClient } from "@supabase/supabase-js";
import { getGoogleConnectionStatus, getSiteConnectionConfig } from "./google-apis";
import { DEFAULT_INTEGRATION_TASKS } from "./seed-data";
import { createSupabaseAdminClient } from "./supabase/admin";
import { getSupabaseServiceRoleKey } from "./supabase/config";
import type {
  Ga4ChecklistItem,
  IntegrationCheckResult,
  IntegrationStatus,
  IntegrationSummary,
  IntegrationTaskRecord,
  SiteRecord,
} from "./types";

const STATUS_ORDER: Record<string, number> = {
  aberta: 0,
  em_correcao: 1,
  resolvida: 2,
};

const SEVERITY_ORDER: Record<string, number> = {
  critico: 0,
  alto: 1,
  medio: 2,
};

// Tarefas aposentadas: continuam no banco, mas não aparecem nem entram na contagem.
// looker_embed saiu porque os painéis agora são nativos do Hub (decisão de 12/12).
const RETIRED_TASK_KEYS = new Set(["looker_embed"]);

function sortIntegrationTasks(tasks: IntegrationTaskRecord[]): IntegrationTaskRecord[] {
  return [...tasks].sort((a, b) => {
    const sDiff = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
    if (sDiff !== 0) return sDiff;
    const sevDiff = (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9);
    if (sevDiff !== 0) return sevDiff;
    return a.task_key.localeCompare(b.task_key);
  });
}

export function computeIntegrationSummary(tasks: IntegrationTaskRecord[]): IntegrationSummary {
  let open = 0;
  let inProgress = 0;
  let resolved = 0;
  let criticalOpen = 0;

  for (const t of tasks) {
    if (t.status === "aberta") {
      open += 1;
      if (t.severity === "critico") criticalOpen += 1;
    } else if (t.status === "em_correcao") {
      inProgress += 1;
      if (t.severity === "critico") criticalOpen += 1;
    } else if (t.status === "resolvida") {
      resolved += 1;
    }
  }

  return {
    total: tasks.length,
    open,
    inProgress,
    resolved,
    criticalOpen,
  };
}

export async function ensureIntegrationTasksForSite(
  supabase: SupabaseClient,
  siteId: string
): Promise<void> {
  const { data: existing } = await supabase
    .from("integration_tasks")
    .select("task_key")
    .eq("site_id", siteId);

  const existingKeys = new Set(
    ((existing || []) as Array<{ task_key: string }>).map((r) => r.task_key)
  );
  const missing = DEFAULT_INTEGRATION_TASKS.filter((t) => !existingKeys.has(t.task_key));
  if (missing.length === 0) return;

  const rows = missing.map((task) => ({
    site_id: siteId,
    task_key: task.task_key,
    provider: task.provider,
    severity: task.severity,
    title: task.title,
    description: task.description,
    recommended_action: task.recommended_action,
    status: "aberta",
    auto_verified: false,
  }));

  // Try inserting with caller client; if caller is a client role (read-only RLS), fall back silently or use admin if available
  const { error } = await supabase
    .from("integration_tasks")
    .upsert(rows, { onConflict: "site_id,task_key", ignoreDuplicates: true });

  if (error && getSupabaseServiceRoleKey()) {
    try {
      const admin = createSupabaseAdminClient();
      await admin
        .from("integration_tasks")
        .upsert(rows, { onConflict: "site_id,task_key", ignoreDuplicates: true });
    } catch {
      // Non-fatal
    }
  }
}

export async function getIntegrationTasksForSite(
  supabase: SupabaseClient,
  siteId: string
): Promise<{
  tasks: IntegrationTaskRecord[];
  summary: IntegrationSummary;
}> {
  await ensureIntegrationTasksForSite(supabase, siteId);

  const { data, error } = await supabase
    .from("integration_tasks")
    .select("*")
    .eq("site_id", siteId);

  if (error) {
    throw new Error(`Erro ao carregar tarefas de integração: ${error.message}`);
  }

  const tasks = sortIntegrationTasks(
    ((data || []) as IntegrationTaskRecord[]).filter((t) => !RETIRED_TASK_KEYS.has(t.task_key))
  );

  return {
    tasks,
    summary: computeIntegrationSummary(tasks),
  };
}

export async function getIntegrationSummaryForSite(
  supabase: SupabaseClient,
  siteId: string
): Promise<IntegrationSummary> {
  const { summary } = await getIntegrationTasksForSite(supabase, siteId);
  return summary;
}

export async function updateIntegrationTaskStatus(
  supabase: SupabaseClient,
  id: string,
  status: IntegrationStatus
): Promise<IntegrationTaskRecord | null> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("integration_tasks")
    .update({
      status,
      auto_verified: false,
      updated_at: now,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new Error(`Erro ao atualizar tarefa de integração: ${error.message}`);
  }
  return (data as IntegrationTaskRecord) ?? null;
}

async function probeWordPressRest(wpRestUrl: string | null): Promise<{
  reachable: boolean;
  status: number | null;
  detail: string;
}> {
  if (!wpRestUrl || !/^https?:\/\//i.test(wpRestUrl.trim())) {
    return {
      reachable: false,
      status: null,
      detail: "wp_rest_url não configurada para este site.",
    };
  }
  const target = `${wpRestUrl.trim().replace(/\/$/, "")}/posts?per_page=1`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(target, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "MouraContentHub-IntegrationCheck/1.0",
      },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.status === 200) {
      return {
        reachable: true,
        status: 200,
        detail: `Endpoint ${target} respondeu HTTP 200.`,
      };
    }
    return {
      reachable: false,
      status: res.status,
      detail: `Endpoint ${target} respondeu HTTP ${res.status}.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "falha de conexão";
    return {
      reachable: false,
      status: null,
      detail: `Não foi possível acessar ${target} (${msg}).`,
    };
  }
}

export function normalizeGa4Checklist(raw: unknown): Ga4ChecklistItem[] {
  if (Array.isArray(raw)) return raw as Ga4ChecklistItem[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Ga4ChecklistItem[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function runIntegrationChecksForSite(
  supabase: SupabaseClient,
  siteId: string
): Promise<{
  tasks: IntegrationTaskRecord[];
  summary: IntegrationSummary;
  checks: IntegrationCheckResult[];
  checkedAt: string;
}> {
  await ensureIntegrationTasksForSite(supabase, siteId);

  const { data: siteRow, error: siteErr } = await supabase
    .from("sites")
    .select("*")
    .eq("id", siteId)
    .maybeSingle();

  if (siteErr || !siteRow) {
    throw new Error("Site não encontrado.");
  }
  const site = siteRow as unknown as SiteRecord;

  const checkedAt = new Date().toISOString();
  const oauthStatus = await getGoogleConnectionStatus(siteId);
  const siteConfig = await getSiteConnectionConfig(supabase, siteId);

  const countReal = async (table: string): Promise<number> => {
    const { count } = await supabase
      .from(table)
      .select("id", { count: "exact", head: true })
      .eq("site_id", siteId)
      .eq("is_demo", false);
    return count ?? 0;
  };

  const [
    dailyCount,
    pageCount,
    queryCount,
    contactCount,
    aiCount,
    searchAppCount,
    wpSyncedRes,
    totalPostsRes,
    wpProbe,
    gscSyncLogRes,
  ] = await Promise.all([
    countReal("gsc_daily_metrics"),
    countReal("gsc_page_metrics"),
    countReal("gsc_query_metrics"),
    countReal("ga4_contact_events"),
    countReal("ga4_ai_sessions"),
    countReal("gsc_search_appearance"),
    supabase
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("site_id", siteId)
      .not("wp_id", "is", null),
    supabase
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("site_id", siteId),
    probeWordPressRest(site.wp_rest_url),
    // Prova de que a sincronização GSC (que inclui o probe de AI Overviews) já rodou.
    supabase
      .from("import_logs")
      .select("id", { count: "exact", head: true })
      .eq("site_id", siteId)
      .eq("source_type", "gsc_api_sync")
      .eq("is_demo", false),
  ]);

  const realGscRows = dailyCount + pageCount + queryCount;
  const realGa4Rows = contactCount + aiCount;
  const realSearchAppearanceRows = searchAppCount;
  const wpSyncedCount = wpSyncedRes.count ?? 0;
  const totalPostsCount = totalPostsRes.count ?? 0;

  const ga4Checklist = normalizeGa4Checklist(site.ga4_checklist);
  const ga4CheckedCount = ga4Checklist.filter((i) => i.checked).length;
  const ga4AllChecked = ga4Checklist.length > 0 && ga4CheckedCount === ga4Checklist.length;

  const rawGa4PropId = (siteConfig.ga4PropertyId || "").trim();
  const isGa4Numeric = /^\d{6,12}$/.test(rawGa4PropId);
  const rawGscSiteUrl = (siteConfig.gscSiteUrl || "").trim();
  const hasGscSiteUrl = /^(sc-domain:|https?:\/\/)/i.test(rawGscSiteUrl);

  const evaluations = new Map<string, { passed: boolean; detail: string }>();

  // 1. gcp_apis
  const gcpApisPassed =
    oauthStatus.connected && isGa4Numeric && hasGscSiteUrl && realGa4Rows > 0 && realGscRows > 0;
  evaluations.set("gcp_apis", {
    passed: gcpApisPassed,
    detail: gcpApisPassed
      ? "Google OAuth 2.0 + GA4 Property ID + GSC ativos com dados reais coletados."
      : "Conecte a conta Google via OAuth 2.0 e execute 'Testar GA4 + GSC ao Vivo' para validar as APIs.",
  });

  // 2. gcp_service_account (now represents Google OAuth 2.0 connection)
  evaluations.set("gcp_service_account", {
    passed: oauthStatus.connected,
    detail: oauthStatus.connected
      ? `Conta Google conectada via OAuth 2.0 (${oauthStatus.googleEmail}).`
      : "Nenhuma conta Google conectada via OAuth 2.0 para este site. Conecte na tela de Onboarding.",
  });

  // 3. ga4_access
  let ga4AccessDetail: string;
  if (isGa4Numeric) {
    ga4AccessDetail = `GA4 Property ID numérico configurado (${rawGa4PropId}).`;
  } else if (/^G-/i.test(rawGa4PropId)) {
    ga4AccessDetail = `Valor atual (${rawGa4PropId}) é Measurement ID (G-...), não o Property ID numérico de ~9 dígitos.`;
  } else {
    ga4AccessDetail = "GA4 Property ID numérico ainda não preenchido para este site.";
  }
  evaluations.set("ga4_access", {
    passed: isGa4Numeric,
    detail: ga4AccessDetail,
  });

  // 4. ga4_quality
  evaluations.set("ga4_quality", {
    passed: ga4AllChecked,
    detail: ga4AllChecked
      ? `Checklist GA4 100% confirmado (${ga4CheckedCount}/${ga4Checklist.length} itens em /dados).`
      : `Checklist GA4 incompleto: ${ga4CheckedCount}/${ga4Checklist.length} itens marcados em /dados.`,
  });

  // 5. gsc_access
  const gscAccessPassed = hasGscSiteUrl && realGscRows > 0;
  evaluations.set("gsc_access", {
    passed: gscAccessPassed,
    detail: `Propriedade GSC: ${hasGscSiteUrl ? rawGscSiteUrl : "não configurada"} · Dados reais GSC no banco: ${realGscRows} registros.`,
  });

  // 6. gsc_ai_overviews
  // Mesma regra de google-apis.ts: basta a sincronização ter rodado; zero aparições também resolve.
  const gscSyncRan = (gscSyncLogRes.count ?? 0) > 0;
  const aiOverviewsPassed = realSearchAppearanceRows > 0 || gscSyncRan;
  evaluations.set("gsc_ai_overviews", {
    passed: aiOverviewsPassed,
    detail:
      realSearchAppearanceRows > 0
        ? `${realSearchAppearanceRows} registros reais em gsc_search_appearance (Aspecto da Pesquisa / AI Overviews).`
        : gscSyncRan
          ? "Sem aparições ainda: a sincronização GSC rodou e não encontrou AI Overviews nos últimos 28 dias."
          : "Ainda não sincronizado. Rode 'Testar e Sincronizar Dados Reais' ou importe o CSV em /dados.",
  });

  // 7. looker_embed: aposentada (RETIRED_TASK_KEYS), não é mais avaliada.

  // 8. wp_rest_sync
  const wpPassed = wpSyncedCount > 0 || wpProbe.reachable;
  evaluations.set("wp_rest_sync", {
    passed: wpPassed,
    detail: wpPassed
      ? wpSyncedCount > 0
        ? `WordPress REST sincronizado (${wpSyncedCount} posts com wp_id${
            wpProbe.reachable ? " · HTTP 200" : ""
          }).`
        : `${wpProbe.detail} (${totalPostsCount} posts no inventário).`
      : wpProbe.detail,
  });

  const { data: existingTasksData } = await supabase
    .from("integration_tasks")
    .select("*")
    .eq("site_id", siteId);
  const existingTasks = (existingTasksData || []) as IntegrationTaskRecord[];

  const writeClient = getSupabaseServiceRoleKey()
    ? createSupabaseAdminClient()
    : supabase;

  const checks: IntegrationCheckResult[] = [];

  for (const task of existingTasks) {
    const ev = evaluations.get(task.task_key);
    if (!ev) continue;

    let nextStatus: IntegrationStatus = task.status;
    let nextAutoVerified = Boolean(task.auto_verified);

    if (ev.passed) {
      nextStatus = "resolvida";
      nextAutoVerified = true;
    } else if (task.auto_verified) {
      nextStatus = "aberta";
      nextAutoVerified = false;
    }

    await writeClient
      .from("integration_tasks")
      .update({
        status: nextStatus,
        auto_verified: nextAutoVerified,
        last_checked_at: checkedAt,
        updated_at: checkedAt,
      })
      .eq("id", task.id);

    checks.push({
      taskKey: task.task_key,
      provider: task.provider,
      title: task.title,
      passed: ev.passed,
      detail: ev.detail,
    });
  }

  const refreshed = await getIntegrationTasksForSite(supabase, siteId);
  return {
    tasks: refreshed.tasks,
    summary: refreshed.summary,
    checks,
    checkedAt,
  };
}
