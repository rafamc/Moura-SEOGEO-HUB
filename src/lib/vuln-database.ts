/**
 * Base pública de falhas WPVulnerability (só servidor), com cache no banco.
 *
 * Analogia WP: é um transient. Dentro do prazo, usa o que está guardado; depois, pergunta
 * "mudou?" (ETag) e só baixa de novo se mudou. O pedido leva só o nome da pasta do plugin,
 * nunca o site que o usa.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { FindingSeverity } from "./types";
import type { VersionOperator } from "./version-compare";

export type VulnKind = "plugin" | "theme";

export interface Vulnerability {
  id: string;
  /** Código público da falha (CVE), quando existe. */
  cve: string | null;
  minVersion: string | null;
  minOperator: VersionOperator | null;
  maxVersion: string | null;
  maxOperator: VersionOperator | null;
  /** Sem correção publicada. */
  unfixed: boolean;
  /** null = a base não informa a gravidade. */
  severity: FindingSeverity | null;
}

export interface VulnRecord {
  /** false = o item não consta na base. Não é o mesmo que "sem falhas". */
  inDatabase: boolean;
  vulnerabilities: Vulnerability[];
  /** false = a consulta falhou e isto é a cópia antiga: serve para avisar, não para fechar alerta. */
  fresh: boolean;
}

const API = "https://www.wpvulnerability.net";
const CACHE_MS = 20 * 3_600_000; // o vigia é diário: cada item é consultado uma vez por dia
const TIMEOUT_MS = 20_000;
const PARALLEL = 4;
const OPERATORS = new Set(["lt", "le", "eq", "ne", "gt", "ge"]);
const SEVERITY: Record<string, FindingSeverity> = {
  critical: "critico",
  c: "critico",
  high: "alto",
  h: "alto",
  medium: "medio",
  m: "medio",
  low: "baixo",
  l: "baixo",
};

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const operator = (v: unknown) => (OPERATORS.has(String(v)) ? (v as VersionOperator) : null);

function parseVulnerability(raw: unknown): Vulnerability | null {
  const v = obj(raw);
  const id = text(v.uuid);
  if (!id) return null;
  const op = obj(v.operator);
  const impact = obj(v.impact);
  const label = text(obj(impact.cvss3).severity) ?? text(obj(impact.cvss).severity) ?? "";
  const sources = Array.isArray(v.source) ? v.source.map((s) => text(obj(s).id)) : [];
  const parsed: Vulnerability = {
    id,
    cve: sources.find((s) => s && /^CVE-\d{4}-\d+$/.test(s)) ?? null,
    minVersion: text(op.min_version),
    minOperator: operator(op.min_operator),
    maxVersion: text(op.max_version),
    maxOperator: operator(op.max_operator),
    unfixed: String(op.unfixed) === "1",
    severity: SEVERITY[label.toLowerCase()] ?? null,
  };
  // Sem nenhum limite e sem dizer "sem correção", não dá para saber quais versões atinge.
  return parsed.maxVersion || parsed.minVersion || parsed.unfixed ? parsed : null;
}

/** Confere se a resposta é mesmo do item pedido. Formato estranho vira erro, nunca "sem falhas". */
export function parseApiResponse(raw: unknown, kind: VulnKind, slug: string): Omit<VulnRecord, "fresh"> {
  const body = obj(raw);
  const data = obj(body.data);
  if (body.error !== 0 || String(data[kind] ?? "").toLowerCase() !== slug.toLowerCase()) {
    throw new Error("resposta inesperada da base");
  }
  const list = data.vulnerability;
  if (list !== null && !Array.isArray(list)) throw new Error("lista de falhas em formato inesperado");
  return {
    inDatabase: text(data.name) !== null,
    vulnerabilities: (list ?? []).map(parseVulnerability).filter((v): v is Vulnerability => v !== null),
  };
}

interface CacheRow {
  kind: VulnKind;
  slug: string;
  in_database: boolean;
  vulnerabilities: Vulnerability[];
  etag: string | null;
  checked_at: string;
}

export const vulnKey = (kind: VulnKind, slug: string) => `${kind}/${slug}`;

/** Consulta vários itens. Item que falhou e não tem cópia antiga fica fora do mapa. */
export async function getVulnerabilities(
  supabase: SupabaseClient,
  items: { kind: VulnKind; slug: string }[],
  fetcher: typeof fetch = fetch,
  now: Date = new Date()
): Promise<Map<string, VulnRecord>> {
  const { data, error } = await supabase
    .from("vuln_cache")
    .select("kind, slug, in_database, vulnerabilities, etag, checked_at")
    .in("slug", [...new Set(items.map((i) => i.slug))]);
  if (error) throw new Error(`Erro ao ler vuln_cache: ${error.message}`);
  const cache = new Map(((data || []) as CacheRow[]).map((r) => [vulnKey(r.kind, r.slug), r]));
  const result = new Map<string, VulnRecord>();
  const updates: CacheRow[] = [];

  // Base fora do ar: desiste depois de algumas falhas seguidas, em vez de esperar item por item.
  let failuresInARow = 0;

  const check = async ({ kind, slug }: { kind: VulnKind; slug: string }) => {
    const key = vulnKey(kind, slug);
    const cached = cache.get(key);
    const fromCache = (fresh: boolean): VulnRecord => ({
      inDatabase: cached!.in_database,
      vulnerabilities: cached!.vulnerabilities,
      fresh,
    });
    if (cached && now.getTime() - Date.parse(cached.checked_at) < CACHE_MS) {
      result.set(key, fromCache(true));
      return;
    }
    try {
      if (failuresInARow >= PARALLEL) throw new Error("base fora do ar, não consultada");
      const res = await fetcher(`${API}/${kind}/${encodeURIComponent(slug)}/`, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; PluginVersionCheck/1.0)",
          ...(cached?.etag ? { "If-None-Match": cached.etag } : {}),
        },
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const checkedAt = now.toISOString();
      if (res.status === 304 && cached) {
        updates.push({ ...cached, checked_at: checkedAt });
        result.set(key, fromCache(true));
        failuresInARow = 0;
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = parseApiResponse(await res.json(), kind, slug);
      updates.push({
        kind,
        slug,
        in_database: parsed.inDatabase,
        vulnerabilities: parsed.vulnerabilities,
        etag: res.headers.get("etag"),
        checked_at: checkedAt,
      });
      result.set(key, { ...parsed, fresh: true });
      failuresInARow = 0;
    } catch (err) {
      failuresInARow += 1;
      console.error(`[falhas] ${key}: ${err instanceof Error ? err.message : "erro"}`);
      if (cached) result.set(key, fromCache(false));
    }
  };

  const queue = [...new Map(items.map((i) => [vulnKey(i.kind, i.slug), i])).values()];
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL, queue.length) }, async () => {
      for (let item = queue.shift(); item; item = queue.shift()) await check(item);
    })
  );

  if (updates.length > 0) {
    const { error: saveError } = await supabase.from("vuln_cache").upsert(updates, { onConflict: "kind,slug" });
    // Sem cache a comparação continua valendo; só gasta mais consultas na próxima.
    if (saveError) console.error(`[falhas] cache não salvo: ${saveError.message}`);
  }
  return result;
}

/** Só o que já está no cache, de qualquer idade. checkedAt = a consulta mais antiga entre os itens. */
export async function readCachedVulnerabilities(
  supabase: SupabaseClient,
  items: { kind: VulnKind; slug: string }[]
): Promise<{ records: Map<string, VulnRecord>; checkedAt: string | null }> {
  const { data, error } = await supabase
    .from("vuln_cache")
    .select("kind, slug, in_database, vulnerabilities, checked_at")
    .in("slug", [...new Set(items.map((i) => i.slug))]);
  if (error) throw new Error(`Erro ao ler vuln_cache: ${error.message}`);
  const wanted = new Set(items.map((i) => vulnKey(i.kind, i.slug)));
  const rows = ((data || []) as CacheRow[]).filter((r) => wanted.has(vulnKey(r.kind, r.slug)));
  return {
    records: new Map(
      rows.map((r) => [
        vulnKey(r.kind, r.slug),
        { inDatabase: r.in_database, vulnerabilities: r.vulnerabilities, fresh: false },
      ])
    ),
    checkedAt: rows.length > 0 ? rows.map((r) => r.checked_at).reduce((a, b) => (Date.parse(b) < Date.parse(a) ? b : a)) : null,
  };
}
