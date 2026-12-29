/**
 * Compara a lista enviada pelo Moura Conector com a base de falhas e cuida dos alertas (só servidor).
 *
 * Os alertas ficam em audit_findings com source "conector". A verificação feita de fora só mexe
 * nos "live_audit", e esta só mexe nos dela: uma nunca fecha o alerta da outra.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SecurityChange } from "./auditor";
import { normalizeDomain } from "./bridge-ids";
import type { InventoryItem } from "./connector";
import { STALE_AFTER_MS, type PluginSummary } from "./connector-status";
import type { FindingSeverity, FindingStatus } from "./types";
import { compareVersions, versionMatches } from "./version-compare";
import { getVulnerabilities, readCachedVulnerabilities, vulnKey, type VulnKind, type VulnRecord, type Vulnerability } from "./vuln-database";

export const CONNECTOR_SOURCE = "conector";
const OWN_SLUG = "moura-conector";
const RANK: Record<FindingSeverity, number> = { critico: 3, alto: 2, medio: 1, baixo: 0 };

export function isAffected(version: string, v: Vulnerability): boolean {
  if (v.minVersion && v.minOperator && !versionMatches(version, v.minOperator, v.minVersion)) return false;
  if (v.maxVersion && v.maxOperator && !versionMatches(version, v.maxOperator, v.maxVersion)) return false;
  return true;
}

export type Fix =
  /** version: atualize para esta ou mais nova. above: a base só diz até qual versão a falha vai. */
  | { kind: "version" | "above"; version: string }
  | { kind: "none" }; // sem correção publicada

/** Menor versão que escapa de todas as falhas conhecidas, e não só da primeira. */
export function findFix(version: string, vulnerabilities: Vulnerability[]): Fix {
  let fix: Exclude<Fix, { kind: "none" }> = { kind: "version", version };
  for (let i = 0; i <= vulnerabilities.length; i += 1) {
    const current: typeof fix = fix;
    const pending: Vulnerability[] = vulnerabilities.filter((v) =>
      // "Acima de X" já deixa para trás tudo que termina em X.
      current.kind === "above" && v.maxVersion && compareVersions(v.maxVersion, current.version) <= 0
        ? false
        : isAffected(current.version, v)
    );
    if (pending.length === 0) return current;
    if (pending.some((v) => v.unfixed || !v.maxVersion)) return { kind: "none" };
    const last = pending.reduce((a, b) => (compareVersions(b.maxVersion!, a.maxVersion!) > 0 ? b : a));
    const top = pending.filter((v) => compareVersions(v.maxVersion!, last.maxVersion!) === 0);
    fix = { kind: top.every((v) => v.maxOperator === "lt") ? "version" : "above", version: last.maxVersion! };
  }
  return { kind: "none" };
}

export interface PluginFinding {
  stableId: string;
  ruleKey: "security.plugin_vulnerable" | "security.theme_vulnerable";
  severity: FindingSeverity;
  url: string;
  title: string;
  details: string;
  recommendation: string;
}

export interface PluginEvaluation {
  findings: PluginFinding[];
  /** Itens avaliados com dados atuais: só eles podem ter um alerta fechado. */
  evaluated: Set<string>;
  clean: number;
  /** Não constam na base ou não informam a versão: não dá para avaliar. */
  unknown: { name: string; version: string | null }[];
  /** A consulta falhou e não havia cópia guardada. */
  failed: number;
}

const stableIdFor = (domain: string, kind: VulnKind, slug: string) =>
  `${normalizeDomain(domain)}::/wp-admin/${kind}s.php::falha-conhecida::${slug}`;

const titlePrefix = (item: InventoryItem) => `${item.name} ${item.version} tem falha conhecida`;

/** O título do alerta diz "atualize para..."; no aviso de resolvido isso confundiria. */
const resolvedTitle = (title: string) =>
  title.replace(/^(.*) (\S+) tem falha conhecida: .*$/, "$1 não tem mais a falha avisada na versão $2");

function buildFinding(domain: string, item: InventoryItem, all: Vulnerability[]): PluginFinding | null {
  const version = item.version!;
  const hits = all.filter((v) => isAffected(version, v));
  if (hits.length === 0) return null;
  const fix = findFix(version, all);
  const noun = item.type === "plugin" ? "plugin" : "tema";
  const known = hits.map((v) => v.severity).filter((s): s is FindingSeverity => s !== null);
  const severity = known.length > 0 ? known.reduce((a, b) => (RANK[b] > RANK[a] ? b : a)) : "medio";
  const target =
    fix.kind === "version"
      ? `atualize para a ${fix.version} ou mais nova`
      : fix.kind === "above"
        ? `atualize para uma versão acima da ${fix.version}`
        : "ainda sem correção publicada";
  const cves = [...new Set(hits.map((v) => v.cve).filter(Boolean))];
  const details = [
    `A versão instalada é a ${version}. A base pública WPVulnerability registra ${hits.length} ${hits.length === 1 ? "falha" : "falhas"} para ela${cves.length > 0 ? ` (${cves.slice(0, 5).join(", ")}${cves.length > 5 ? " e outras" : ""})` : ""}.`,
    known.length === 0 ? "Gravidade não informada na base; tratada como média." : "",
    item.active ? "" : `Este ${noun} está desativado, mas os arquivos continuam no site.`,
  ];
  const remove = item.active ? "" : " Se não usa, apague.";
  return {
    stableId: stableIdFor(domain, item.type, item.slug),
    ruleKey: item.type === "plugin" ? "security.plugin_vulnerable" : "security.theme_vulnerable",
    severity,
    url: item.type === "plugin" ? "/wp-admin/plugins.php" : "/wp-admin/themes.php",
    title: `${titlePrefix(item)}: ${target}`,
    details: details.filter(Boolean).join(" "),
    recommendation:
      fix.kind === "none"
        ? item.active
          ? `Desative este ${noun} e procure um substituto até sair uma correção.`
          : `Apague este ${noun}: ainda não há correção publicada.`
        : `Faça um backup e ${target}.${remove}`,
  };
}

export function evaluateInventory(domain: string, items: InventoryItem[], records: Map<string, VulnRecord>): PluginEvaluation {
  const out: PluginEvaluation = { findings: [], evaluated: new Set(), clean: 0, unknown: [], failed: 0 };
  const byId = new Map<string, PluginFinding>();
  for (const item of items) {
    if (item.slug === OWN_SLUG) continue;
    const record = records.get(vulnKey(item.type, item.slug));
    if (!record) {
      out.failed += 1;
      continue;
    }
    if (!record.inDatabase || !item.version) {
      out.unknown.push({ name: item.name, version: item.version });
      continue;
    }
    if (record.fresh) out.evaluated.add(stableIdFor(domain, item.type, item.slug));
    const finding = buildFinding(domain, item, record.vulnerabilities);
    if (!finding) {
      out.clean += 1;
      continue;
    }
    // Dois plugins na mesma pasta: fica o alerta mais grave.
    const same = byId.get(finding.stableId);
    if (!same || RANK[finding.severity] > RANK[same.severity]) byId.set(finding.stableId, finding);
  }
  out.findings = [...byId.values()];
  return out;
}

export interface PluginCheckResult {
  /** null = o site ainda não enviou nenhuma lista. */
  receivedAt: string | null;
  stale: boolean;
  found: number;
  clean: number;
  unknown: number;
  failed: number;
  changes: { opened: SecurityChange[]; reopened: SecurityChange[]; resolved: SecurityChange[] };
}

interface FindingRow {
  stable_id: string;
  status: FindingStatus;
  title: string;
  severity: FindingSeverity;
}

/** Precisa do cliente de servidor (service role): é ele que grava o cache. Confira o acesso antes de chamar. */
export async function runPluginCheck(
  supabase: SupabaseClient,
  siteId: string,
  deps: { fetcher?: typeof fetch; now?: Date } = {}
): Promise<PluginCheckResult> {
  const now = deps.now ?? new Date();
  const changes: PluginCheckResult["changes"] = { opened: [], reopened: [], resolved: [] };
  const [site, inventory, existing] = await Promise.all([
    supabase.from("sites").select("domain").eq("id", siteId).maybeSingle(),
    supabase.from("site_inventory").select("received_at, items").eq("site_id", siteId).maybeSingle(),
    supabase
      .from("audit_findings")
      .select("stable_id, status, title, severity")
      .eq("site_id", siteId)
      .eq("source", CONNECTOR_SOURCE),
  ]);
  const readError = site.error || inventory.error || existing.error;
  if (readError) throw new Error(`Erro ao ler os dados da comparação: ${readError.message}`);
  if (!site.data) throw new Error("Site não encontrado.");
  if (!inventory.data) {
    return { receivedAt: null, stale: false, found: 0, clean: 0, unknown: 0, failed: 0, changes };
  }

  const domain = String(site.data.domain);
  const items = inventory.data.items as InventoryItem[];
  const receivedAt = String(inventory.data.received_at);
  const stale = now.getTime() - Date.parse(receivedAt) > STALE_AFTER_MS;
  const records = await getVulnerabilities(
    supabase,
    items.filter((i) => i.slug !== OWN_SLUG).map((i) => ({ kind: i.type, slug: i.slug })),
    deps.fetcher,
    now
  );
  const result = evaluateInventory(domain, items, records);

  const rows = (existing.data || []) as FindingRow[];
  const prev = new Map(rows.map((r) => [r.stable_id, r]));
  const installed = new Map(items.map((i) => [stableIdFor(domain, i.type, i.slug), i]));
  const updatedAt = now.toISOString();
  const upserts = result.findings.map((f) => {
    const before = prev.get(f.stableId);
    const change: SecurityChange = { stableId: f.stableId, title: f.title, severity: f.severity };
    if (!before) changes.opened.push(change);
    else if (before.status === "resolvida") changes.reopened.push(change);
    // Mesma versão instalada, mas a orientação mudou: saiu falha nova em plugin que já tinha alerta.
    else if (before.title !== f.title && before.title.startsWith(titlePrefix(installed.get(f.stableId)!))) {
      changes.opened.push(change);
    }
    return {
      site_id: siteId,
      stable_id: f.stableId,
      area: "seo",
      vertical_rule_key: f.ruleKey,
      severity: f.severity,
      category: "Segurança (plugins e temas)",
      url: f.url,
      title: f.title,
      details: f.details,
      recommendation: f.recommendation,
      status: before?.status === "em_correcao" ? "em_correcao" : "aberta",
      source: CONNECTOR_SOURCE,
      updated_at: updatedAt,
    };
  });
  if (upserts.length > 0) {
    const { error } = await supabase.from("audit_findings").upsert(upserts, { onConflict: "site_id,stable_id" });
    if (error) throw new Error(`Erro ao salvar alertas de plugins: ${error.message}`);
  }

  // Lista velha não prova que o problema sumiu: os alertas continuam abertos.
  const current = new Set(result.findings.map((f) => f.stableId));
  const toResolve = stale
    ? []
    : rows.filter(
        (r) =>
          r.status !== "resolvida" &&
          !current.has(r.stable_id) &&
          (result.evaluated.has(r.stable_id) || !installed.has(r.stable_id))
      );
  if (toResolve.length > 0) {
    const { error } = await supabase
      .from("audit_findings")
      .update({ status: "resolvida", updated_at: updatedAt })
      .eq("site_id", siteId)
      .in("stable_id", toResolve.map((r) => r.stable_id));
    if (error) throw new Error(`Erro ao fechar alertas de plugins: ${error.message}`);
    changes.resolved = toResolve.map((r) => ({ stableId: r.stable_id, title: resolvedTitle(r.title), severity: r.severity }));
  }

  return {
    receivedAt,
    stale,
    found: result.findings.length,
    clean: result.clean,
    unknown: result.unknown.length,
    failed: result.failed,
    changes,
  };
}

/** Resumo para a tela: usa só o que já está guardado, sem consultar a base de fora. null = sem lista. */
export async function readPluginSummary(
  supabase: SupabaseClient,
  siteId: string,
  now: Date = new Date()
): Promise<PluginSummary | null> {
  const [site, inventory, alerts] = await Promise.all([
    supabase.from("sites").select("domain").eq("id", siteId).maybeSingle(),
    supabase.from("site_inventory").select("received_at, items").eq("site_id", siteId).maybeSingle(),
    supabase.from("audit_findings").select("stable_id, status, title").eq("site_id", siteId).eq("source", CONNECTOR_SOURCE),
  ]);
  const readError = site.error || inventory.error || alerts.error;
  if (readError) throw new Error(`Erro ao ler o resumo de plugins: ${readError.message}`);
  if (!site.data || !inventory.data) return null;

  const items = inventory.data.items as InventoryItem[];
  const { records, checkedAt } = await readCachedVulnerabilities(
    supabase,
    items.map((i) => ({ kind: i.type, slug: i.slug }))
  );
  const result = evaluateInventory(String(site.data.domain), items, records);
  const open = new Map(
    ((alerts.data || []) as FindingRow[]).filter((a) => a.status !== "resolvida").map((a) => [a.stable_id, a.title])
  );
  const sameAlerts =
    open.size === result.findings.length && result.findings.every((f) => open.get(f.stableId) === f.title);
  return {
    clean: result.clean,
    unknown: result.unknown,
    notCompared: result.failed,
    checkedAt,
    // Lista velha não fecha alerta: pedir para atualizar não resolveria nada.
    outdated: !sameAlerts && now.getTime() - Date.parse(String(inventory.data.received_at)) <= STALE_AFTER_MS,
  };
}
