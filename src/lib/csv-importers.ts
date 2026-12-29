import Papa from "papaparse";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { UrlAliasRecord } from "./types";
import { cleanPath, isBrandQuery, normalizeSitePath } from "./url-normalizer";
import { insertAiSessions } from "./ai-pages";
import { insertGscDaily } from "./gsc-daily";

export type CsvImportType =
  | "gsc_dates"
  | "gsc_pages"
  | "gsc_queries"
  | "gsc_search_appearance"
  | "ga4_contacts"
  | "ga4_ai_sessions";

export interface CsvImportSummary {
  sourceType: CsvImportType;
  periodLabel: string;
  rowsImported: number;
  normalizedUrls: number;
  keptSeparateByAlias: number;
  warnings: string[];
}

function normalizeHeader(h: string): string {
  return h
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function pickCol(row: Record<string, string>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const found = keys.find((k) => {
      const nk = normalizeHeader(k);
      return nk === cand || nk.includes(cand);
    });
    if (found && row[found] !== undefined) {
      return String(row[found]).trim();
    }
  }
  return "";
}

function parsePtBrNumber(raw: string): number {
  if (!raw) return 0;
  let cleaned = raw.replace(/%/g, "").replace(/\s/g, "").trim();
  if (!cleaned) return 0;

  // Handle Brazilian format "1.234,56" vs US format "1,234.56"
  if (cleaned.includes(",") && cleaned.includes(".")) {
    if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
      cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      cleaned = cleaned.replace(/,/g, "");
    }
  } else if (cleaned.includes(",")) {
    const parts = cleaned.split(",");
    if (parts[1] && parts[1].length <= 2) {
      cleaned = cleaned.replace(",", ".");
    } else {
      cleaned = cleaned.replace(/,/g, "");
    }
  }

  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function parseCtr(raw: string): number {
  if (!raw) return 0;
  const hasPercent = raw.includes("%");
  const num = parsePtBrNumber(raw);
  if (hasPercent || num > 1) return num / 100;
  return num;
}

function parseDateIso(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  if (/^\d{8}$/.test(trimmed)) {
    return `${trimmed.slice(0, 4)}-${trimmed.slice(4, 6)}-${trimmed.slice(6, 8)}`;
  }
  const brMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  return new Date().toISOString().slice(0, 10);
}

function stripGa4CommentHeader(csvText: string): string {
  const lines = csvText.replace(/^\uFEFF/, "").split(/\r?\n/);
  const filtered = lines.filter((line) => !line.trim().startsWith("#") && line.trim().length > 0);
  return filtered.join("\n");
}

async function insertInChunks(
  supabase: SupabaseClient,
  table: string,
  rows: Array<Record<string, unknown>>,
  chunkSize = 500
) {
  for (let i = 0; i < rows.length; i += chunkSize) {
    const batch = rows.slice(i, i + chunkSize);
    const { error } = await supabase.from(table).insert(batch);
    if (error) {
      throw new Error(`Erro ao inserir em ${table}: ${error.message}`);
    }
  }
}

export async function importCsvForSite(
  supabase: SupabaseClient,
  params: {
    siteId: string;
    sourceType: CsvImportType;
    periodLabel: "current" | "previous";
    filename: string;
    csvText: string;
  }
): Promise<CsvImportSummary> {
  const { siteId, sourceType, periodLabel, filename, csvText } = params;

  const [siteRes, aliasesRes, postsRes] = await Promise.all([
    supabase.from("sites").select("brand_regex").eq("id", siteId).maybeSingle(),
    supabase
      .from("url_aliases")
      .select("old_path, new_path, merge_metrics")
      .eq("site_id", siteId),
    supabase.from("posts").select("slug").eq("site_id", siteId),
  ]);

  const brandRegex = (siteRes.data as { brand_regex?: string } | null)?.brand_regex || "";
  const aliases = (aliasesRes.data || []) as Pick<
    UrlAliasRecord,
    "old_path" | "new_path" | "merge_metrics"
  >[];
  const knownBlogSlugs = new Set(
    ((postsRes.data || []) as Array<{ slug: string }>).map((p) => cleanPath(p.slug))
  );

  const cleanedText = stripGa4CommentHeader(csvText);
  const parsed = Papa.parse<Record<string, string>>(cleanedText, {
    header: true,
    skipEmptyLines: true,
  });

  const rows = parsed.data || [];
  if (rows.length === 0) {
    throw new Error("O arquivo CSV está vazio ou sem cabeçalho reconhecível.");
  }

  let rowsImported = 0;
  let normalizedUrls = 0;
  let keptSeparateByAlias = 0;
  const warnings: string[] = [];

  if (sourceType === "gsc_dates") {
    const inserts: Array<Record<string, unknown>> = [];
    for (const row of rows) {
      const rawDate = pickCol(row, ["data", "date"]);
      if (!rawDate) continue;
      const clicks = Math.round(parsePtBrNumber(pickCol(row, ["cliques", "clicks"])));
      const impressions = Math.round(parsePtBrNumber(pickCol(row, ["impressoes", "impressions"])));
      const rawPosition = pickCol(row, ["posicao", "position"]);
      inserts.push({
        site_id: siteId,
        metric_date: parseDateIso(rawDate),
        clicks,
        impressions,
        position: rawPosition ? parsePtBrNumber(rawPosition) : null,
        is_demo: false,
      });
    }
    if (inserts.length > 0) {
      await supabase
        .from("gsc_daily_metrics")
        .delete()
        .eq("site_id", siteId)
        .eq("is_demo", false);
      const { error } = await insertGscDaily(supabase, inserts);
      if (error) throw new Error(`Erro ao inserir em gsc_daily_metrics: ${error.message}`);
      rowsImported = inserts.length;
    }
  } else if (sourceType === "gsc_pages") {
    const inserts: Array<Record<string, unknown>> = [];
    for (const row of rows) {
      const rawPage = pickCol(row, ["principais paginas", "paginas", "top pages", "page", "url"]);
      if (!rawPage) continue;
      const norm = normalizeSitePath(rawPage, aliases, knownBlogSlugs);
      if (norm.mappedFromAlias) normalizedUrls++;
      if (norm.keptSeparateByAlias) keptSeparateByAlias++;

      const clicks = Math.round(parsePtBrNumber(pickCol(row, ["cliques", "clicks"])));
      const impressions = Math.round(parsePtBrNumber(pickCol(row, ["impressoes", "impressions"])));
      const ctr = parseCtr(pickCol(row, ["ctr"]));
      const position = parsePtBrNumber(pickCol(row, ["posicao", "position"]));
      inserts.push({
        site_id: siteId,
        period_label: periodLabel,
        page_path: norm.normalizedPath,
        clicks,
        impressions,
        ctr,
        position,
        is_first_impression: false,
        is_demo: false,
      });
    }
    if (inserts.length > 0) {
      await supabase
        .from("gsc_page_metrics")
        .delete()
        .eq("site_id", siteId)
        .eq("period_label", periodLabel)
        .eq("is_demo", false);
      await insertInChunks(supabase, "gsc_page_metrics", inserts);
      rowsImported = inserts.length;
    }
  } else if (sourceType === "gsc_queries") {
    const inserts: Array<Record<string, unknown>> = [];
    for (const row of rows) {
      const query = pickCol(row, ["principais consultas", "consultas", "top queries", "query"]);
      if (!query) continue;
      const clicks = Math.round(parsePtBrNumber(pickCol(row, ["cliques", "clicks"])));
      const impressions = Math.round(parsePtBrNumber(pickCol(row, ["impressoes", "impressions"])));
      const ctr = parseCtr(pickCol(row, ["ctr"]));
      const position = parsePtBrNumber(pickCol(row, ["posicao", "position"]));
      inserts.push({
        site_id: siteId,
        period_label: periodLabel,
        query,
        clicks,
        impressions,
        ctr,
        position,
        is_brand: isBrandQuery(query, brandRegex),
        is_demo: false,
      });
    }
    if (inserts.length > 0) {
      await supabase
        .from("gsc_query_metrics")
        .delete()
        .eq("site_id", siteId)
        .eq("period_label", periodLabel)
        .eq("is_demo", false);
      await insertInChunks(supabase, "gsc_query_metrics", inserts);
      rowsImported = inserts.length;
    }
  } else if (sourceType === "gsc_search_appearance") {
    const inserts: Array<Record<string, unknown>> = [];
    for (const row of rows) {
      const appearance = pickCol(row, [
        "aspecto da pesquisa",
        "search appearance",
        "appearance",
        "tipo",
      ]);
      if (!appearance) continue;
      const clicks = Math.round(parsePtBrNumber(pickCol(row, ["cliques", "clicks"])));
      const impressions = Math.round(parsePtBrNumber(pickCol(row, ["impressoes", "impressions"])));
      inserts.push({
        site_id: siteId,
        period_label: periodLabel,
        appearance_type: appearance,
        clicks,
        impressions,
        is_demo: false,
      });
    }
    if (inserts.length > 0) {
      await supabase
        .from("gsc_search_appearance")
        .delete()
        .eq("site_id", siteId)
        .eq("period_label", periodLabel)
        .eq("is_demo", false);
      await insertInChunks(supabase, "gsc_search_appearance", inserts);
      rowsImported = inserts.length;
    }
  } else if (sourceType === "ga4_contacts") {
    const inserts: Array<Record<string, unknown>> = [];
    for (const row of rows) {
      const eventName = pickCol(row, ["nome do evento", "event name", "evento", "event"]);
      const rawLanding = pickCol(row, [
        "pagina de destino",
        "pagina de entrada",
        "landing page",
        "page path",
        "caminho da pagina",
        "pagina",
      ]);
      const count = Math.round(
        parsePtBrNumber(
          pickCol(row, [
            "contagem de eventos",
            "event count",
            "eventos",
            "eventos-chave",
            "key events",
            "count",
          ])
        )
      );
      if (!eventName || count <= 0) continue;

      const norm = normalizeSitePath(rawLanding || "/", aliases, knownBlogSlugs);
      if (norm.mappedFromAlias) normalizedUrls++;
      if (norm.keptSeparateByAlias) keptSeparateByAlias++;

      const rawDate = pickCol(row, ["data", "date"]);
      const eventDate = rawDate ? parseDateIso(rawDate) : new Date().toISOString().slice(0, 10);
      inserts.push({
        site_id: siteId,
        period_label: periodLabel,
        event_date: eventDate,
        event_name: eventName.trim(),
        landing_page: norm.normalizedPath,
        event_count: count,
        is_demo: false,
      });
    }
    if (inserts.length > 0) {
      await supabase
        .from("ga4_contact_events")
        .delete()
        .eq("site_id", siteId)
        .eq("period_label", periodLabel)
        .eq("is_demo", false);
      await insertInChunks(supabase, "ga4_contact_events", inserts);
      rowsImported = inserts.length;
    }
  } else if (sourceType === "ga4_ai_sessions") {
    const inserts: Array<Record<string, unknown>> = [];
    for (const row of rows) {
      const source = pickCol(row, [
        "origem da sessao",
        "session source",
        "origem / midia",
        "source / medium",
        "origem",
        "source",
      ]);
      if (!source) continue;
      const sessions = Math.round(parsePtBrNumber(pickCol(row, ["sessoes", "sessions"])));
      const contacts = Math.round(
        parsePtBrNumber(
          pickCol(row, ["eventos-chave", "key events", "conversoes", "conversions", "contatos"])
        )
      );
      const landing = pickCol(row, ["pagina de destino", "landing page", "pagina de entrada"]);
      inserts.push({
        ...(landing ? { landing_page: cleanPath(landing) } : {}),
        site_id: siteId,
        period_label: periodLabel,
        source_name: source.trim(),
        sessions,
        contact_events: contacts,
        is_demo: false,
      });
    }
    if (inserts.length > 0) {
      await supabase
        .from("ga4_ai_sessions")
        .delete()
        .eq("site_id", siteId)
        .eq("period_label", periodLabel)
        .eq("is_demo", false);
      const { error } = await insertAiSessions(supabase, inserts);
      if (error) throw new Error(error.message);
      rowsImported = inserts.length;
    }
  }

  if (rowsImported === 0) {
    warnings.push(
      "Nenhuma linha compatível foi encontrada. Verifique os nomes das colunas do CSV exportado."
    );
  } else {
    await supabase.from("import_logs").insert({
      site_id: siteId,
      source_type: sourceType,
      filename,
      rows_imported: rowsImported,
      period_label: periodLabel,
      is_demo: false,
    });
  }

  return {
    sourceType,
    periodLabel,
    rowsImported,
    normalizedUrls,
    keptSeparateByAlias,
    warnings,
  };
}
