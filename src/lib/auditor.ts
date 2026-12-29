import * as cheerio from "cheerio";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildStableFindingId, normalizeDomain } from "./bridge-ids";
import type {
  BridgeFindingArea,
  BusinessVertical,
  FindingSeverity,
  FindingStatus,
} from "./types";
import { cleanPath } from "./url-normalizer";
import { runBasicSecurityChecks, SECURITY_CATEGORY } from "./audit-security";
import {
  getVerticalDefinition,
  type ExtractedLink,
  type ExtractedPageData,
  type ExtractedSiteFiles,
  type VerticalId,
} from "./verticals/registry";

export interface LiveFinding {
  ruleKey: string | null;
  area: BridgeFindingArea;
  severity: FindingSeverity;
  category: string;
  url: string;
  title: string;
  details: string;
  recommendation: string;
}

export interface AuditCheckItem {
  url: string;
  httpStatus: number | null;
  ok: boolean;
  summary: string;
}

export interface LiveAuditScores {
  seo: number | null;
  geo: number | null;
  conversao: number | null;
}

export interface LiveAuditResult {
  runId: string | null;
  auditedAt: string;
  mode: "single_url" | "site_core";
  vertical: VerticalId;
  verticalLabel: string;
  scores: LiveAuditScores;
  targetUrls: string[];
  checksRun: AuditCheckItem[];
  findings: LiveFinding[];
  savedCount: number;
  /** Achados que sumiram dentro do escopo testado e foram marcados "resolvida". */
  autoResolved?: number;
  /** Achados "resolvida" que voltaram e foram reabertos. */
  reopened?: number;
}

/** Regras de UMA página só: dá para (re)testar com apenas aquela URL. */
const PAGE_LEVEL_RULES = new Set([
  "core.http_error",
  "core.fetch_failed",
  "core.jsonld_draft_leak",
  "core.jsonld_invalid_syntax",
  "core.leaked_dev_links",
  "core.accidental_noindex",
  "core.canonical_cross_domain",
  "core.ga4_gtm_missing_home",
]);

/** O que esta rodada realmente conseguiu testar (base da auto-resolução). */
interface AuditScope {
  mode: "single_url" | "site_core";
  /** Páginas HTML buscadas com sucesso nesta rodada. */
  pageUrls: Set<string>;
  /** Arquivos (/robots.txt, /llms.txt) que responderam (qualquer status HTTP, sem erro de rede). */
  fileUrls: Set<string>;
  sitemapTested: boolean;
  securityRulesTested: Set<string>;
}

function buildScope(
  mode: AuditScope["mode"],
  checks: AuditCheckItem[],
  pages: ExtractedPageData[],
  securityRulesTested: Set<string>
): AuditScope {
  return {
    mode,
    pageUrls: new Set(pages.map((p) => p.url)),
    fileUrls: new Set(
      checks.filter((c) => c.httpStatus !== null && /^\/(robots|llms)\.txt$/.test(c.url)).map((c) => c.url)
    ),
    sitemapTested: checks.some((c) => c.httpStatus !== null && /sitemap/i.test(c.url)),
    securityRulesTested,
  };
}

/**
 * Um achado antigo pode ser dado como resolvido SE esta rodada testou aquilo de fato.
 * Erro de rede, página fora da amostra ou modo parcial = fica como está (nunca fecha no escuro).
 * Analogia WP: só marca o aviso do Site Health como "corrigido" se o teste rodou e passou.
 */
function isFindingInScope(
  row: { vertical_rule_key: string | null; url: string; source: string | null },
  scope: AuditScope
): boolean {
  if (row.source !== "live_audit") return false;
  const rk = row.vertical_rule_key;
  if (!rk) return false;
  if (rk.startsWith("security.")) return scope.securityRulesTested.has(rk);
  if (rk === "core.robots_unavailable" || rk === "core.robots_ai_bots_blocked") {
    return scope.mode === "site_core" && scope.fileUrls.has("/robots.txt");
  }
  if (rk === "core.llms_txt_missing") return scope.mode === "site_core" && scope.fileUrls.has("/llms.txt");
  if (rk === "core.sitemap_missing" || rk === "core.sitemap_attachment_exposed") {
    return scope.mode === "site_core" && scope.sitemapTested;
  }
  if (!scope.pageUrls.has(row.url)) return false;
  if (PAGE_LEVEL_RULES.has(rk)) return true;
  // Regras que olham várias páginas (títulos, H1, verticais): só na auditoria completa.
  return scope.mode === "site_core";
}

const FETCH_TIMEOUT_MS = 6000;
const MAX_CONCURRENCY = 3;
const MAX_SAMPLED_INTERNAL_URLS = 8;

const SCORE_PENALTIES: Record<FindingSeverity, number> = {
  critico: 20,
  alto: 10,
  medio: 5,
  baixo: 2,
};

const SCORE_FORMULA_LABEL =
  "Base 100 por pilar (SEO, GEO, Conversão) − achados ativos únicos: Crítico -20, Alto -10, Médio -5, Baixo -2 (piso 0).";

/** OAI-SearchBot é o robô da busca do ChatGPT; o GPTBot só coleta para treinamento. */
const AI_CRAWLERS = ["GPTBot", "OAI-SearchBot", "ClaudeBot", "PerplexityBot", "Google-Extended"];

const EXCLUDED_URL_REGEX =
  /\.(jpg|jpeg|png|gif|webp|svg|ico|pdf|zip|rar|mp4|mp3|css|js|xml|json|woff2?|ttf)(\?|$)|\/(wp-content|wp-admin|wp-includes|wp-json|feed|comments|cart|carrinho|checkout|finalizar-compra|minha-conta|my-account|wp-login|tag|author|page\/\d+)/i;

const LEGAL_PATH_REGEX =
  /politica-de-privacidade|privacidade|termos-de-uso|termos-de-servico|termos-e-condicoes|cookies|lgpd|cancelamento|privacy-policy|terms/i;

const BLOG_PATH_REGEX = /\/(blog|artigos?|posts?|noticias|conteudos?|dicas)\/[^/]+/i;

function computePillarScore(
  findings: Array<{ area: BridgeFindingArea; severity: FindingSeverity; active: boolean }>,
  area: BridgeFindingArea
): number {
  const penalty = findings
    .filter((f) => f.active && f.area === area)
    .reduce((acc, f) => acc + SCORE_PENALTIES[f.severity], 0);
  return Math.max(0, 100 - penalty);
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let nextIdx = 0;

  async function runner() {
    while (nextIdx < items.length) {
      const current = nextIdx++;
      try {
        const value = await worker(items[current], current);
        results[current] = { status: "fulfilled", value };
      } catch (reason) {
        results[current] = { status: "rejected", reason };
      }
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runner());
  await Promise.all(workers);
  return results;
}

async function fetchUrl(
  url: string,
  options: { cacheBust?: boolean } = {}
): Promise<{ status: number; text: string; finalUrl: string; contentType: string }> {
  const targetUrl = options.cacheBust
    ? `${url}${url.includes("?") ? "&" : "?"}_mch_audit=${Date.now()}`
    : url;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(targetUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; MouraSEOGEOHub-Auditor/2.0)",
        "Cache-Control": "no-cache",
        Accept: "text/html,application/xhtml+xml,application/xml,text/plain;q=0.9,*/*;q=0.8",
      },
    });
    const contentType = res.headers.get("content-type") || "";
    const text = await res.text();
    return { status: res.status, text, finalUrl: res.url, contentType };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Line-by-line robots.txt parser that accurately checks if an AI crawler
 * has a root block (`Disallow: /`) inside its own User-agent section
 * (without false positives from other sections).
 */
export function findBlockedAiBots(robotsTxt: string, bots: readonly string[] = AI_CRAWLERS): string[] {
  const lines = robotsTxt.split(/\r?\n/);
  const rulesByAgent = new Map<string, { allowRoot: boolean; disallowRoot: boolean }>();
  let currentAgents: string[] = [];
  let sawRuleInGroup = false;

  for (const rawLine of lines) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) {
      currentAgents = [];
      sawRuleInGroup = false;
      continue;
    }
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const directive = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (directive === "user-agent") {
      if (sawRuleInGroup) {
        currentAgents = [];
        sawRuleInGroup = false;
      }
      currentAgents.push(value.toLowerCase());
    } else if (directive === "disallow" || directive === "allow") {
      sawRuleInGroup = true;
      for (const agent of currentAgents) {
        const entry = rulesByAgent.get(agent) ?? { allowRoot: false, disallowRoot: false };
        if (directive === "disallow" && value === "/") entry.disallowRoot = true;
        if (directive === "allow" && value === "/") entry.allowRoot = true;
        rulesByAgent.set(agent, entry);
      }
    }
  }

  const wildcard = rulesByAgent.get("*");
  const blocked: string[] = [];

  for (const bot of bots) {
    const specific = rulesByAgent.get(bot.toLowerCase());
    if (specific) {
      if (specific.disallowRoot && !specific.allowRoot) blocked.push(bot);
    } else if (wildcard && wildcard.disallowRoot && !wildcard.allowRoot) {
      blocked.push(bot);
    }
  }

  return blocked;
}

function extractXmlLocs(xml: string): string[] {
  const locs: string[] = [];
  const regex = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    const raw = match[1]
      .replace(/&amp;/g, "&")
      .replace(/<!\[CDATA\[|\]\]>/g, "")
      .trim();
    if (raw) locs.push(raw);
  }
  return locs;
}

function extractTypesFromJsonLd(node: unknown, out: Set<string>) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) extractTypesFromJsonLd(item, out);
    return;
  }
  const obj = node as Record<string, unknown>;
  if (typeof obj["@type"] === "string") out.add(obj["@type"]);
  else if (Array.isArray(obj["@type"])) {
    for (const t of obj["@type"]) if (typeof t === "string") out.add(t);
  }
  if (Array.isArray(obj["@graph"])) {
    extractTypesFromJsonLd(obj["@graph"], out);
  }
  for (const val of Object.values(obj)) {
    if (val && typeof val === "object") extractTypesFromJsonLd(val, out);
  }
}

function hasAuthorFieldInJsonLd(node: unknown): boolean {
  if (!node || typeof node !== "object") return false;
  if (Array.isArray(node)) return node.some((item) => hasAuthorFieldInJsonLd(item));
  const obj = node as Record<string, unknown>;
  if (obj["author"] !== undefined && obj["author"] !== null && obj["author"] !== "") {
    return true;
  }
  if (Array.isArray(obj["@graph"]) && hasAuthorFieldInJsonLd(obj["@graph"])) {
    return true;
  }
  return false;
}

function isSameDomain(urlStr: string, expectedDomain: string): boolean {
  try {
    const parsed = new URL(urlStr);
    return parsed.hostname.replace(/^www\./i, "").toLowerCase() === expectedDomain;
  } catch {
    return false;
  }
}

function toSafeRelPath(rawUrl: string, expectedDomain: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (!/^https?:$/i.test(parsed.protocol)) return null;
    if (parsed.hostname.replace(/^www\./i, "").toLowerCase() !== expectedDomain) return null;
    if (EXCLUDED_URL_REGEX.test(parsed.pathname)) return null;
    return cleanPath(parsed.pathname);
  } catch {
    return null;
  }
}

function selectStrategicSamplePaths(
  sitemapUrls: string[],
  homeLinks: ExtractedLink[],
  knownPostPaths: Set<string>,
  expectedDomain: string,
  baseUrl: string
): Array<{ path: string; fromSitemap: boolean }> {
  const candidates = new Map<string, { path: string; fromSitemap: boolean; priority: number }>();

  const register = (rawUrl: string, fromSitemap: boolean, basePriority: number) => {
    let absolute = rawUrl;
    if (rawUrl.startsWith("/")) {
      absolute = `${baseUrl}${rawUrl}`;
    }
    const rel = toSafeRelPath(absolute, expectedDomain);
    if (!rel || rel === "/") return;
    if (LEGAL_PATH_REGEX.test(rel)) return;

    const existing = candidates.get(rel);
    if (!existing || existing.priority < basePriority) {
      candidates.set(rel, {
        path: rel,
        fromSitemap: existing ? existing.fromSitemap || fromSitemap : fromSitemap,
        priority: basePriority,
      });
    }
  };

  for (const u of sitemapUrls) {
    register(u, true, 10);
  }
  for (const l of homeLinks) {
    if (!l.href || l.href.startsWith("#") || l.href.startsWith("mailto:") || l.href.startsWith("tel:")) {
      continue;
    }
    register(l.href, false, 7);
  }

  const all = Array.from(candidates.values());
  const commercial: typeof all = [];
  const blog: typeof all = [];

  for (const item of all) {
    const isBlog = BLOG_PATH_REGEX.test(item.path) || knownPostPaths.has(item.path);
    if (isBlog) {
      blog.push(item);
    } else {
      // Favor shallow institutional/service pages (1-2 segments)
      const depth = item.path.split("/").filter(Boolean).length;
      const commercialBoost =
        /servi|tratament|calibr|instrument|produt|sobre|contato|or[çc]ament|cota[çc]|diagnost|quem-somos|abordag|especialid|consult/i.test(
          item.path
        )
          ? 4
          : 0;
      commercial.push({
        ...item,
        priority: item.priority + commercialBoost + (depth === 1 ? 3 : depth === 2 ? 1 : 0),
      });
    }
  }

  commercial.sort((a, b) => b.priority - a.priority);
  blog.sort((a, b) => b.priority - a.priority);

  const selected: Array<{ path: string; fromSitemap: boolean }> = [];
  const chosenSet = new Set<string>();

  const pushUnique = (list: typeof all, maxTake: number) => {
    let taken = 0;
    for (const item of list) {
      if (taken >= maxTake || selected.length >= MAX_SAMPLED_INTERNAL_URLS) break;
      if (chosenSet.has(item.path)) continue;
      chosenSet.add(item.path);
      selected.push({ path: item.path, fromSitemap: item.fromSitemap });
      taken++;
    }
  };

  // Prioritize non-blog/commercial pages first (up to 5), then up to 3 recent blog posts, then backfill
  pushUnique(commercial, 5);
  pushUnique(blog, 3);
  if (selected.length < MAX_SAMPLED_INTERNAL_URLS) {
    pushUnique(commercial, MAX_SAMPLED_INTERNAL_URLS);
    pushUnique(blog, MAX_SAMPLED_INTERNAL_URLS);
  }

  return selected;
}

async function auditSiteFilesAndSitemap(
  base: string,
  expectedDomain: string
): Promise<{
  siteFiles: ExtractedSiteFiles;
  sitemapUrls: string[];
  checks: AuditCheckItem[];
  findings: LiveFinding[];
}> {
  const checks: AuditCheckItem[] = [];
  const findings: LiveFinding[] = [];
  const sitemapUrls: string[] = [];

  const siteFiles: ExtractedSiteFiles = {
    robotsStatus: null,
    robotsTxt: null,
    llmsStatus: null,
    llmsTxt: null,
    sitemapUrl: null,
    sitemapStatus: null,
    sitemapUrlsCount: 0,
  };

  const [robotsRes, llmsRes, sitemapIndexRes] = await Promise.allSettled([
    fetchUrl(`${base}/robots.txt`),
    fetchUrl(`${base}/llms.txt`),
    fetchUrl(`${base}/sitemap_index.xml`),
  ]);

  // 1. /robots.txt
  if (robotsRes.status === "fulfilled") {
    const res = robotsRes.value;
    siteFiles.robotsStatus = res.status;
    if (res.status >= 400) {
      findings.push({
        ruleKey: "core.robots_unavailable",
        area: "seo",
        severity: "alto",
        category: "Indexação",
        url: "/robots.txt",
        title: `robots.txt retornou HTTP ${res.status}`,
        details: `O arquivo /robots.txt não pôde ser lido (HTTP ${res.status}).`,
        recommendation: "Publicar /robots.txt acessível apontando para o sitemap XML do domínio.",
      });
      checks.push({
        url: "/robots.txt",
        httpStatus: res.status,
        ok: false,
        summary: `HTTP ${res.status} · Indisponível`,
      });
    } else {
      siteFiles.robotsTxt = res.text;
      const blockedAiBots = findBlockedAiBots(res.text);
      if (blockedAiBots.length > 0) {
        findings.push({
          ruleKey: "core.robots_ai_bots_blocked",
          area: "geo",
          severity: "alto",
          category: "GEO / Crawlers IA",
          url: "/robots.txt",
          title: `Crawlers de IA bloqueados no robots.txt: ${blockedAiBots.join(", ")}`,
          details: `O arquivo /robots.txt bloqueia o rastreamento raiz (Disallow: /) para: ${blockedAiBots.join(", ")}.`,
          recommendation:
            "Liberar esses agentes de IA no /robots.txt para permitir indexação e citações em mecanismos generativos.",
        });
      }
      checks.push({
        url: "/robots.txt",
        httpStatus: res.status,
        ok: blockedAiBots.length === 0,
        summary:
          blockedAiBots.length === 0
            ? `HTTP ${res.status} · Crawlers de IA liberados`
            : `HTTP ${res.status} · Bloqueando ${blockedAiBots.join(", ")}`,
      });
    }
  } else {
    checks.push({
      url: "/robots.txt",
      httpStatus: null,
      ok: false,
      summary: `Erro de rede: ${robotsRes.reason instanceof Error ? robotsRes.reason.message : "timeout"}`,
    });
  }

  // 2. /llms.txt (GUARDRAIL: ALWAYS severity "medio" when absent, NEVER "critico"!)
  if (llmsRes.status === "fulfilled") {
    const res = llmsRes.value;
    siteFiles.llmsStatus = res.status;
    const looksLikeHtml = /<!doctype html|<html[\s>]/i.test(res.text.slice(0, 300));
    if (res.status >= 400 || looksLikeHtml || res.text.trim().length < 20) {
      findings.push({
        ruleKey: "core.llms_txt_missing",
        area: "geo",
        severity: "medio",
        category: "GEO / llms.txt",
        url: "/llms.txt",
        title: "/llms.txt ausente (oportunidade GEO)",
        details:
          res.status >= 400
            ? `A verificação ao vivo de ${base}/llms.txt retornou HTTP ${res.status}. Trata-se de padrão emergente para curadoria de páginas-chave a LLMs.`
            : "A rota /llms.txt retornou HTML ou conteúdo vazio em vez de um arquivo texto estruturado em Markdown.",
        recommendation:
          "Publicar /llms.txt em texto/Markdown resumindo a oferta principal e listando as páginas estratégicas do site.",
      });
      checks.push({
        url: "/llms.txt",
        httpStatus: res.status,
        ok: false,
        summary:
          res.status >= 400
            ? `HTTP ${res.status} · Oportunidade GEO (ausente)`
            : `HTTP ${res.status} · Conteúdo não é texto /llms.txt válido`,
      });
    } else {
      siteFiles.llmsTxt = res.text;
      checks.push({
        url: "/llms.txt",
        httpStatus: res.status,
        ok: true,
        summary: `HTTP ${res.status} · Presente (${res.text.length} bytes)`,
      });
    }
  } else {
    checks.push({
      url: "/llms.txt",
      httpStatus: null,
      ok: false,
      summary: `Erro de rede: ${llmsRes.reason instanceof Error ? llmsRes.reason.message : "timeout"}`,
    });
  }

  // 3. /sitemap_index.xml -> fallback /sitemap.xml -> fallback Sitemap: directive from robots.txt
  let sitemapPath = "/sitemap_index.xml";
  let sitemapResponse: { status: number; text: string; finalUrl: string } | null =
    sitemapIndexRes.status === "fulfilled" ? sitemapIndexRes.value : null;

  const isValidSitemapXml = (res: { status: number; text: string } | null): boolean =>
    Boolean(res && res.status < 400 && /<(urlset|sitemapindex)\b/i.test(res.text));

  if (!isValidSitemapXml(sitemapResponse)) {
    try {
      const fallback = await fetchUrl(`${base}/sitemap.xml`);
      if (isValidSitemapXml(fallback)) {
        sitemapPath = "/sitemap.xml";
        sitemapResponse = fallback;
      } else if (siteFiles.robotsTxt) {
        const smMatch = siteFiles.robotsTxt.match(/^\s*Sitemap:\s*(https?:\/\/\S+)/im);
        if (smMatch) {
          const customRes = await fetchUrl(smMatch[1].trim());
          if (isValidSitemapXml(customRes)) {
            sitemapPath = cleanPath(smMatch[1].trim());
            sitemapResponse = customRes;
          }
        }
      }
    } catch {
      // handled below
    }
  }

  if (!isValidSitemapXml(sitemapResponse) || !sitemapResponse) {
    const status = sitemapResponse?.status ?? null;
    siteFiles.sitemapStatus = status;
    findings.push({
      ruleKey: "core.sitemap_missing",
      area: "seo",
      severity: "alto",
      category: "Indexação",
      url: "/sitemap.xml",
      title: "Sitemap XML ausente ou inacessível",
      details: `Nem /sitemap_index.xml nem /sitemap.xml retornaram um XML válido de sitemap (status: ${status ?? "erro de rede"}).`,
      recommendation:
        "Ativar geração de sitemap XML válido (Yoast/RankMath ou rota nativa) e registrá-lo no Search Console e /robots.txt.",
    });
    checks.push({
      url: sitemapPath,
      httpStatus: status,
      ok: false,
      summary: `HTTP ${status ?? "erro"} · Sitemap XML não encontrado`,
    });
  } else {
    siteFiles.sitemapUrl = sitemapPath;
    siteFiles.sitemapStatus = sitemapResponse.status;

    const hasAttachmentSitemap = /attachment-sitemap\.xml/i.test(sitemapResponse.text);
    if (hasAttachmentSitemap) {
      findings.push({
        ruleKey: "core.sitemap_attachment_exposed",
        area: "seo",
        severity: "medio",
        category: "Indexação",
        url: sitemapPath,
        title: "attachment-sitemap.xml exposto no sitemap",
        details:
          "O sub-sitemap attachment-sitemap.xml está listado no índice, expondo páginas rasas de mídia para indexação.",
        recommendation:
          "Desativar páginas de anexo (media attachments) no plugin de SEO para concentrar rastreamento nas páginas estratégicas.",
      });
    }

    const isIndex = /<sitemapindex\b/i.test(sitemapResponse.text);
    if (isIndex) {
      const childSitemaps = extractXmlLocs(sitemapResponse.text);
      const usefulChildren = childSitemaps
        .filter(
          (u) =>
            isSameDomain(u, expectedDomain) &&
            !/attachment|author|tag|category|post_tag|product_tag|wp-sitemap-users/i.test(u)
        )
        .sort((a, b) => {
          const score = (url: string) => {
            if (/page|pages|servico|product|produto/i.test(url)) return 3;
            if (/post|posts|blog/i.test(url)) return 2;
            return 1;
          };
          return score(b) - score(a);
        })
        .slice(0, 2);

      const childResults = await runWithConcurrency(usefulChildren, 2, (childUrl) =>
        fetchUrl(childUrl)
      );
      for (const cr of childResults) {
        if (cr.status === "fulfilled" && cr.value.status < 400) {
          sitemapUrls.push(...extractXmlLocs(cr.value.text));
        }
      }

      siteFiles.sitemapUrlsCount = sitemapUrls.length;
      checks.push({
        url: sitemapPath,
        httpStatus: sitemapResponse.status,
        ok: !hasAttachmentSitemap,
        summary: `HTTP ${sitemapResponse.status} · ${childSitemaps.length} sub-sitemaps · ${sitemapUrls.length} URLs amostradas${
          hasAttachmentSitemap ? " · attachment-sitemap ativo" : ""
        }`,
      });
    } else {
      sitemapUrls.push(...extractXmlLocs(sitemapResponse.text));
      siteFiles.sitemapUrlsCount = sitemapUrls.length;
      checks.push({
        url: sitemapPath,
        httpStatus: sitemapResponse.status,
        ok: !hasAttachmentSitemap,
        summary: `HTTP ${sitemapResponse.status} · ${sitemapUrls.length} URLs listadas`,
      });
    }
  }

  return { siteFiles, sitemapUrls, checks, findings };
}

async function fetchAndInspectHtmlPage(
  fullUrl: string,
  relPath: string,
  options: {
    isHome: boolean;
    fromSitemap: boolean;
    siloSlug: string | null;
    knownPostPaths: Set<string>;
    expectedDomain: string;
    ga4Id?: string | null;
    cacheBust?: boolean;
  }
): Promise<{
  page: ExtractedPageData | null;
  check: AuditCheckItem;
  findings: LiveFinding[];
}> {
  const findings: LiveFinding[] = [];
  let status: number | null = null;

  try {
    const res = await fetchUrl(fullUrl, { cacheBust: options.cacheBust });
    status = res.status;

    if (res.status >= 400) {
      findings.push({
        ruleKey: "core.http_error",
        area: "seo",
        severity: "critico",
        category: "HTTP",
        url: relPath,
        title: `URL retornou HTTP ${res.status}`,
        details: `A URL ${fullUrl} respondeu com status HTTP ${res.status} na verificação ao vivo.`,
        recommendation: "Corrigir a rota quebrada, restaurar a página ou aplicar redirecionamento 301 adequado.",
      });
      return {
        page: null,
        check: { url: relPath, httpStatus: status, ok: false, summary: `HTTP ${status}` },
        findings,
      };
    }

    const $ = cheerio.load(res.text);
    const title = ($("title").first().text() || "").replace(/\s+/g, " ").trim();
    const metaDescription = (
      $('meta[name="description"]').attr("content") ||
      $('meta[property="og:description"]').attr("content") ||
      ""
    )
      .replace(/\s+/g, " ")
      .trim();
    const canonical = ($('link[rel="canonical"]').attr("href") || "").trim() || null;
    const metaRobots = (
      $('meta[name="robots"]').attr("content") ||
      $('meta[name="googlebot"]').attr("content") ||
      ""
    )
      .trim()
      .toLowerCase();

    const h1s = $("h1")
      .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
      .get()
      .filter((t) => t.length > 0);
    const h2s = $("h2")
      .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
      .get()
      .filter((t) => t.length > 0);
    const h3s = $("h3")
      .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
      .get()
      .filter((t) => t.length > 0);

    // JSON-LD inspection
    const schemaTypesSet = new Set<string>();
    const jsonLdObjects: Record<string, unknown>[] = [];
    let validBlocks = 0;
    let invalidBlocks = 0;
    let hasAuthorInJsonLd = false;

    $('script[type="application/ld+json"]').each((idx, el) => {
      const raw = ($(el).html() || "").trim();
      if (!raw) return;

      const hasDraftLeak =
        /"status"\s*:\s*"rascunho"/i.test(raw) ||
        /"prompts_imagem"/i.test(raw);
      if (hasDraftLeak) {
        findings.push({
          ruleKey: "core.jsonld_draft_leak",
          area: "geo",
          severity: "critico",
          category: "JSON-LD",
          url: relPath,
          title: `Rascunho interno vazado em application/ld+json (bloco #${idx + 1})`,
          details:
            "O bloco JSON-LD contém chaves de rascunho interno (status: rascunho ou prompts_imagem) expostas no HTML público.",
          recommendation: "Remover imediatamente o bloco de rascunho da página publicada.",
        });
      }

      try {
        const parsed = JSON.parse(raw);
        validBlocks++;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          jsonLdObjects.push(parsed as Record<string, unknown>);
        }
        extractTypesFromJsonLd(parsed, schemaTypesSet);
        if (hasAuthorFieldInJsonLd(parsed)) hasAuthorInJsonLd = true;
      } catch (parseErr) {
        invalidBlocks++;
        const snippet = raw.slice(0, 160).replace(/\s+/g, " ");
        findings.push({
          ruleKey: "core.jsonld_invalid_syntax",
          area: "geo",
          severity: "critico",
          category: "JSON-LD",
          url: relPath,
          title: `Bloco application/ld+json inválido (bloco #${idx + 1})`,
          details: `Erro ao parsear JSON-LD (${
            parseErr instanceof Error ? parseErr.message : "erro de sintaxe"
          }). Trecho: "${snippet}..."`,
          recommendation:
            'Corrigir a sintaxe JSON ou separar objetos distintos em tags <script type="application/ld+json"> válidas.',
        });
      }
    });

    // Links extraction + leaked dev/draft link check
    const links: ExtractedLink[] = [];
    const leakedLinks: string[] = [];
    let hasWhatsAppLink = false;
    let hasTelOrMailLink = false;

    $("a[href]").each((_, el) => {
      const href = ($(el).attr("href") || "").trim();
      const text = $(el).text().replace(/\s+/g, " ").trim();
      if (!href) return;
      links.push({ href, text });
      if (/claudeusercontent\.com|localhost:\d+|127\.0\.0\.1/i.test(href)) {
        leakedLinks.push(href);
      }
      if (/wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|whatsapp/i.test(href)) {
        hasWhatsAppLink = true;
      }
      if (/^(tel:|mailto:)/i.test(href)) {
        hasTelOrMailLink = true;
      }
    });

    if (leakedLinks.length > 0) {
      findings.push({
        ruleKey: "core.leaked_dev_links",
        area: "seo",
        severity: "critico",
        category: "Links / Conteúdo",
        url: relPath,
        title: `Link vazado de ambiente de rascunho/local (${leakedLinks.length})`,
        details: `Foram detectados links apontando para ambiente indevido: ${leakedLinks.slice(0, 3).join(", ")}.`,
        recommendation: "Substituir pelos links definitivos do domínio em produção.",
      });
    }

    // Accidental noindex on Home or sitemap URL
    if (/\bnoindex\b/i.test(metaRobots) && (options.isHome || options.fromSitemap)) {
      findings.push({
        ruleKey: "core.accidental_noindex",
        area: "seo",
        severity: "critico",
        category: "Indexação",
        url: relPath,
        title: "Meta robots com noindex em página estratégica/do sitemap",
        details: `A página ${relPath} possui <meta name="robots" content="${metaRobots}"> mesmo ${
          options.isHome ? "sendo a Home" : "estando listada no sitemap XML"
        }.`,
        recommendation:
          "Remover a diretiva noindex caso a página deva aparecer no Google, ou retirá-la do sitemap XML.",
      });
    }

    // Cross-domain canonical check
    if (canonical && /^https?:\/\//i.test(canonical) && !isSameDomain(canonical, options.expectedDomain)) {
      findings.push({
        ruleKey: "core.canonical_cross_domain",
        area: "seo",
        severity: "alto",
        category: "SEO Técnico",
        url: relPath,
        title: "Tag canonical aponta para outro domínio",
        details: `A página ${relPath} declara canonical="${canonical}", fora do domínio principal (${options.expectedDomain}).`,
        recommendation:
          "Corrigir a tag <link rel=\"canonical\"> para apontar para a URL canônica deste próprio domínio.",
      });
    }

    // GA4 / GTM tag detection
    const ga4Pattern = options.ga4Id
      ? new RegExp(
          `googletagmanager\\.com\\/gtag\\/js|googletagmanager\\.com\\/gtm\\.js|${options.ga4Id.replace(
            /[.*+?^${}()|[\]\\]/g,
            "\\$&"
          )}|GTM-[A-Z0-9]+|gtag\\s*\\(`,
          "i"
        )
      : /googletagmanager\.com\/gtag\/js|googletagmanager\.com\/gtm\.js|G-[A-Z0-9]{6,}|GTM-[A-Z0-9]+|gtag\s*\(/i;
    const hasGa4OrGtm = ga4Pattern.test(res.text);

    if (options.isHome && !hasGa4OrGtm) {
      findings.push({
        ruleKey: "core.ga4_gtm_missing_home",
        area: "conversao",
        severity: "critico",
        category: "Coleta GA4 / GTM",
        url: "/",
        title: "Tags GA4 / GTM ausentes no HTML inicial da Home",
        details: options.ga4Id
          ? `Não foram detectados scripts do GA4 (${options.ga4Id}) nem GTM no HTML entregue para visitante não logado.`
          : "Não foram detectados scripts do Google Analytics 4 (gtag.js) nem Google Tag Manager (gtm.js) no HTML inicial da Home.",
        recommendation:
          "Confirmar instalação do GA4/GTM para visitantes deslogados e validar o disparo de eventos de contato no DebugView.",
      });
    }

    // Extract clean visible text (without script/style/noscript)
    const cloned = cheerio.load(res.text);
    cloned("script, style, noscript, svg").remove();
    const bodyText = cloned("body").text().replace(/\s+/g, " ").trim();
    const wordCount = bodyText ? bodyText.split(/\s+/).filter(Boolean).length : 0;
    const formsCount = $("form").length;
    const listsCount = $("main ul, main ol, article ul, article ol, ul li").length > 0 ? $("ul, ol").length : 0;
    const tablesCount = $("table").length;
    const hasFaqAccordionOrQa =
      schemaTypesSet.has("FAQPage") ||
      $("details, [class*='faq' i], [id*='faq' i], [class*='accordion' i]").length > 0 ||
      /perguntas\s+frequentes|d[úu]vidas\s+frequentes/i.test(bodyText);

    const isBlogPost =
      !options.isHome &&
      (BLOG_PATH_REGEX.test(relPath) ||
        options.knownPostPaths.has(relPath) ||
        schemaTypesSet.has("BlogPosting") ||
        schemaTypesSet.has("Article"));

    const page: ExtractedPageData = {
      url: relPath,
      fullUrl,
      isHome: options.isHome,
      isBlogPost,
      fromSitemap: options.fromSitemap,
      siloSlug: options.siloSlug,
      httpStatus: status,
      title,
      metaDescription,
      canonical,
      metaRobots,
      h1s,
      h2s,
      h3s,
      schemaTypes: Array.from(schemaTypesSet),
      jsonLdObjects,
      hasAuthorInJsonLd,
      links,
      formsCount,
      listsCount,
      tablesCount,
      hasFaqAccordionOrQa,
      hasWhatsAppLink,
      hasTelOrMailLink,
      hasGa4OrGtm,
      bodyText,
      wordCount,
    };

    const summary = `HTTP ${status} · H1: ${h1s.length} · JSON-LD: ${validBlocks} válidos${
      invalidBlocks > 0 ? ` / ${invalidBlocks} inválidos` : ""
    } · ${wordCount} palavras`;

    return {
      page,
      check: {
        url: relPath,
        httpStatus: status,
        ok: findings.length === 0 && h1s.length === 1 && title.length >= 15,
        summary,
      },
      findings,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro de conexão";
    return {
      page: null,
      check: {
        url: relPath,
        httpStatus: status,
        ok: false,
        summary: `Falha ao carregar (${msg})`,
      },
      findings: [
        {
          ruleKey: "core.fetch_failed",
          area: "seo",
          severity: "alto",
          category: "Disponibilidade",
          url: relPath,
          title: "Falha ao carregar página na auditoria ao vivo",
          details: `Não foi possível acessar ${fullUrl} dentro do limite de ${FETCH_TIMEOUT_MS / 1000}s: ${msg}`,
          recommendation: "Verificar disponibilidade do servidor, SSL e regras de firewall/rate-limit.",
        },
      ],
    };
  }
}

/**
 * Evaluates cross-page Universal SEO rules (title, meta description, canonical, H1 hierarchy)
 * aggregating secondary-page issues cleanly to prevent score noise/false positives.
 */
function runUniversalCrossPageRules(pages: ExtractedPageData[]): LiveFinding[] {
  const findings: LiveFinding[] = [];
  if (pages.length === 0) return findings;

  // 1. Missing or short <title>
  const missingTitle = pages.filter((p) => !p.title);
  if (missingTitle.length > 0) {
    findings.push({
      ruleKey: "core.title_missing",
      area: "seo",
      severity: "alto",
      category: "SEO Técnico",
      url: missingTitle[0].url,
      title:
        missingTitle.length === 1
          ? "Tag <title> ausente"
          : `Tag <title> ausente em ${missingTitle.length} páginas`,
      details: `Nenhuma tag <title> preenchida foi detectada em: ${missingTitle.map((p) => p.url).join(", ")}.`,
      recommendation: "Definir um <title> único e descritivo (entre 35 e 60 caracteres) para cada página indexável.",
    });
  }

  const shortTitle = pages.filter((p) => p.title.length > 0 && p.title.length < 15);
  if (shortTitle.length > 0) {
    findings.push({
      ruleKey: "core.title_short",
      area: "seo",
      severity: "medio",
      category: "SEO Técnico",
      url: shortTitle[0].url,
      title:
        shortTitle.length === 1
          ? `Tag <title> muito curta ("${shortTitle[0].title}")`
          : `Tag <title> muito curta em ${shortTitle.length} páginas`,
      details: `Títulos com menos de 15 caracteres entregam pouco contexto semântico para Google e IAs: ${shortTitle
        .map((p) => `${p.url} ("${p.title}")`)
        .join("; ")}.`,
      recommendation: "Expandir o <title> combinando oferta/assunto principal e proposta de valor clara.",
    });
  }

  // Duplicate <title> across sampled pages
  const titleMap = new Map<string, string[]>();
  for (const p of pages) {
    if (!p.title) continue;
    const key = p.title.toLowerCase();
    const list = titleMap.get(key) ?? [];
    list.push(p.url);
    titleMap.set(key, list);
  }
  const duplicatedGroups = Array.from(titleMap.entries()).filter(([, urls]) => urls.length > 1);
  if (duplicatedGroups.length > 0) {
    const firstUrls = duplicatedGroups[0][1];
    findings.push({
      ruleKey: "core.title_duplicate",
      area: "seo",
      severity: "medio",
      category: "SEO Técnico",
      url: firstUrls[0],
      title: `Tags <title> duplicadas entre páginas (${duplicatedGroups.length} grupo${
        duplicatedGroups.length > 1 ? "s" : ""
      })`,
      details: `Páginas distintas compartilham exatamente o mesmo <title>: ${duplicatedGroups
        .map(([t, urls]) => `"${t.slice(0, 60)}" em [${urls.join(", ")}]`)
        .join(" | ")}.`,
      recommendation: "Escrever um <title> exclusivo refletindo a intenção de busca de cada página.",
    });
  }

  // 2. Missing meta description
  const missingDesc = pages.filter((p) => !p.metaDescription);
  if (missingDesc.length > 0) {
    findings.push({
      ruleKey: "core.meta_description_missing",
      area: "seo",
      severity: "medio",
      category: "SEO Técnico",
      url: missingDesc[0].url,
      title:
        missingDesc.length === 1
          ? "Meta description ausente"
          : `Meta description ausente em ${missingDesc.length} páginas amostradas`,
      details: `Não foi encontrada meta description nas seguintes URLs: ${missingDesc
        .slice(0, 5)
        .map((p) => p.url)
        .join(", ")}${missingDesc.length > 5 ? ` (+${missingDesc.length - 5})` : ""}.`,
      recommendation:
        "Redigir meta descriptions claras (120–155 caracteres) com benefício objetivo e chamada para ação para melhorar o CTR.",
    });
  }

  // 3. Missing canonical tag
  const missingCanonical = pages.filter((p) => !p.canonical);
  if (missingCanonical.length > 0) {
    findings.push({
      ruleKey: "core.canonical_missing",
      area: "seo",
      severity: "medio",
      category: "SEO Técnico",
      url: missingCanonical[0].url,
      title:
        missingCanonical.length === 1
          ? "Tag canonical ausente"
          : `Tag canonical ausente em ${missingCanonical.length} páginas`,
      details: `Nenhuma tag <link rel="canonical"> foi encontrada em: ${missingCanonical
        .slice(0, 5)
        .map((p) => p.url)
        .join(", ")}.`,
      recommendation:
        "Declarar tag canonical autorreferenciada em todas as páginas indexáveis para evitar duplicidade por parâmetros/barras.",
    });
  }

  // 4. H1 hierarchy (missing or multiple H1)
  const missingH1 = pages.filter((p) => p.h1s.length === 0);
  if (missingH1.length > 0) {
    const affectsHome = missingH1.some((p) => p.isHome);
    findings.push({
      ruleKey: "core.h1_missing",
      area: "seo",
      severity: affectsHome ? "alto" : "medio",
      category: "SEO Técnico",
      url: missingH1[0].url,
      title:
        missingH1.length === 1
          ? "<h1> ausente ou vazio no DOM inicial"
          : `<h1> ausente em ${missingH1.length} páginas amostradas`,
      details: `Nenhum <h1> preenchido foi encontrado no HTML inicial de: ${missingH1
        .map((p) => p.url)
        .join(", ")}.`,
      recommendation: "Garantir exatamente um <h1> visível comunicando o tema/oferta central da página.",
    });
  }

  const multipleH1 = pages.filter((p) => p.h1s.length > 1);
  if (multipleH1.length > 0) {
    findings.push({
      ruleKey: "core.h1_multiple",
      area: "seo",
      severity: "medio",
      category: "SEO Técnico",
      url: multipleH1[0].url,
      title:
        multipleH1.length === 1
          ? `Múltiplos <h1> detectados (${multipleH1[0].h1s.length})`
          : `Múltiplos <h1> detectados em ${multipleH1.length} páginas`,
      details: `Foram encontrados mais de um <h1> no mesmo documento: ${multipleH1
        .slice(0, 4)
        .map((p) => `${p.url} (${p.h1s.length} H1s)`)
        .join(", ")}.`,
      recommendation:
        "Manter apenas um <h1> principal por página e rebaixar títulos secundários ou de banners/slides para <h2>/<h3>.",
    });
  }

  return findings;
}

export async function runLiveAudit(
  supabase: SupabaseClient,
  siteId: string,
  targetUrl?: string
): Promise<LiveAuditResult> {
  const { data: site, error: siteErr } = await supabase
    .from("sites")
    .select("id, slug, name, domain, business_vertical, ga4_measurement_id")
    .eq("id", siteId)
    .maybeSingle();

  if (siteErr || !site) {
    throw new Error("Site não encontrado.");
  }

  const verticalDef = getVerticalDefinition(site.business_vertical as BusinessVertical | null);
  const base = String(site.domain || "").replace(/\/$/, "");
  const expectedDomain = normalizeDomain(site.domain || site.slug);

  const [silosRes, postsRes] = await Promise.all([
    supabase.from("silos").select("id, slug").eq("site_id", siteId),
    supabase
      .from("posts")
      .select("slug, silo_id, published_at")
      .eq("site_id", siteId)
      .eq("post_type", "post")
      .order("published_at", { ascending: false }),
  ]);

  const siloSlugById = new Map<string, string>();
  for (const s of (silosRes.data || []) as Array<{ id: string; slug: string }>) {
    siloSlugById.set(s.id, s.slug);
  }
  const postsList = (postsRes.data || []) as Array<{
    slug: string;
    silo_id: string | null;
    published_at: string;
  }>;
  const siloByPath = new Map<string, string | null>(
    postsList.map((p) => [cleanPath(p.slug), p.silo_id ? siloSlugById.get(p.silo_id) ?? null : null])
  );
  const knownPostPaths = new Set(postsList.map((p) => cleanPath(p.slug)));

  const checksRun: AuditCheckItem[] = [];
  const allFindings: LiveFinding[] = [];
  const extractedPages: ExtractedPageData[] = [];
  const auditedTargets: string[] = [];

  const mode: "single_url" | "site_core" =
    targetUrl && targetUrl.trim().length > 0 ? "single_url" : "site_core";
  let securityRulesTested = new Set<string>();

  let siteFiles: ExtractedSiteFiles = {
    robotsStatus: null,
    robotsTxt: null,
    llmsStatus: null,
    llmsTxt: null,
    sitemapUrl: null,
    sitemapStatus: null,
    sitemapUrlsCount: 0,
  };

  if (mode === "single_url" && targetUrl) {
    const trimmed = targetUrl.trim();
    const fullUrl = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `${base}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
    const relPath = cleanPath(fullUrl);
    auditedTargets.push(fullUrl);

    const res = await fetchAndInspectHtmlPage(fullUrl, relPath, {
      isHome: relPath === "/",
      fromSitemap: false,
      siloSlug: siloByPath.get(relPath) ?? null,
      knownPostPaths,
      expectedDomain,
      ga4Id: site.ga4_measurement_id,
      cacheBust: true,
    });
    checksRun.push(res.check);
    allFindings.push(...res.findings);
    if (res.page) extractedPages.push(res.page);
  } else {
    // Run site files + Home in parallel for speed (Vercel-safe)
    const [filesOutcome, homeOutcome, securityOutcome] = await Promise.all([
      auditSiteFilesAndSitemap(base, expectedDomain),
      fetchAndInspectHtmlPage(`${base}/`, "/", {
        isHome: true,
        fromSitemap: true,
        siloSlug: null,
        knownPostPaths,
        expectedDomain,
        ga4Id: site.ga4_measurement_id,
      }),
      runBasicSecurityChecks(base),
    ]);

    securityRulesTested = securityOutcome.testedRules;
    allFindings.push(...securityOutcome.findings);
    siteFiles = filesOutcome.siteFiles;
    checksRun.push(...filesOutcome.checks);
    allFindings.push(...filesOutcome.findings);

    auditedTargets.push(`${base}/`);
    checksRun.push(homeOutcome.check);
    allFindings.push(...homeOutcome.findings);
    if (homeOutcome.page) extractedPages.push(homeOutcome.page);

    // Sample up to 8 strategic URLs from sitemap + Home navigation
    const samplePaths = selectStrategicSamplePaths(
      filesOutcome.sitemapUrls,
      homeOutcome.page?.links ?? [],
      knownPostPaths,
      expectedDomain,
      base
    );

    const sampledResults = await runWithConcurrency(
      samplePaths,
      MAX_CONCURRENCY,
      async (item) => {
        const fullUrl = `${base}${item.path}`;
        auditedTargets.push(fullUrl);
        return fetchAndInspectHtmlPage(fullUrl, item.path, {
          isHome: false,
          fromSitemap: item.fromSitemap,
          siloSlug: siloByPath.get(item.path) ?? null,
          knownPostPaths,
          expectedDomain,
          ga4Id: site.ga4_measurement_id,
        });
      }
    );

    for (const settled of sampledResults) {
      if (settled.status === "fulfilled") {
        checksRun.push(settled.value.check);
        allFindings.push(...settled.value.findings);
        if (settled.value.page) extractedPages.push(settled.value.page);
      }
    }
  }

  // Run universal cross-page SEO rules
  allFindings.push(...runUniversalCrossPageRules(extractedPages));

  // Run pluggable vertical-specific audit rules
  const verticalFindings = verticalDef.auditRules({
    domain: expectedDomain,
    siteName: site.name,
    mode,
    pages: extractedPages,
    siteFiles,
  });
  for (const vf of verticalFindings) {
    allFindings.push({
      ruleKey: vf.ruleKey,
      area: vf.area,
      severity: vf.severity,
      category: vf.category,
      url: vf.url,
      title: vf.title,
      details: vf.details,
      recommendation: vf.recommendation,
    });
  }

  const nowIso = new Date().toISOString();

  // Preserve existing workflow status (em_correcao / resolvida)
  const { data: existingFindings } = await supabase
    .from("audit_findings")
    .select("stable_id, status, url, vertical_rule_key, source")
    .eq("site_id", siteId);

  type ExistingRow = {
    stable_id: string;
    status: FindingStatus;
    url: string;
    vertical_rule_key: string | null;
    source: string | null;
  };
  const existingRows = (existingFindings || []) as ExistingRow[];
  const existingStatusMap = new Map<string, FindingStatus>();
  for (const row of existingRows) {
    existingStatusMap.set(row.stable_id, row.status);
  }
  let reopened = 0;

  // Deduplicate findings by deterministic stable_id
  const dedupedByStableId = new Map<
    string,
    LiveFinding & { stable_id: string; preservedStatus: FindingStatus }
  >();
  for (const f of allFindings) {
    const stableId = buildStableFindingId(expectedDomain, f.url, f.category, f.title);
    if (!dedupedByStableId.has(stableId)) {
      const prevStatus = existingStatusMap.get(stableId);
      // "resolvida" que apareceu de novo = voltou o problema → reabre.
      if (prevStatus === "resolvida") reopened += 1;
      const preservedStatus: FindingStatus = prevStatus === "em_correcao" ? "em_correcao" : "aberta";
      dedupedByStableId.set(stableId, {
        ...f,
        stable_id: stableId,
        preservedStatus,
      });
    }
  }

  const normalizedFindings = Array.from(dedupedByStableId.values());
  const scoreInputs = normalizedFindings.map((f) => ({
    area: f.area,
    severity: f.severity,
    // Segurança básica aparece como alerta, mas não mexe nas notas de SEO/GEO/Conversão.
    active: f.preservedStatus !== "resolvida" && f.category !== SECURITY_CATEGORY,
  }));

  const hasMeasuredPages = extractedPages.length > 0;
  const scores: LiveAuditScores = {
    seo: computePillarScore(scoreInputs, "seo"),
    geo: hasMeasuredPages ? computePillarScore(scoreInputs, "geo") : null,
    conversao: hasMeasuredPages ? computePillarScore(scoreInputs, "conversao") : null,
  };

  // Persist audit_runs summary with the 3 scores
  const { data: runRow, error: runErr } = await supabase
    .from("audit_runs")
    .insert({
      site_id: siteId,
      mode,
      urls_scanned: checksRun.length,
      score_seo: scores.seo,
      score_geo: scores.geo,
      score_conversao: scores.conversao,
      summary: {
        vertical: verticalDef.id,
        verticalLabel: verticalDef.label,
        targetUrls: auditedTargets,
        findingsDetected: normalizedFindings.length,
        activeFindings: scoreInputs.filter((x) => x.active).length,
        checksPassed: checksRun.filter((c) => c.ok).length,
        formula: SCORE_FORMULA_LABEL,
      },
    })
    .select("id")
    .maybeSingle();

  if (runErr) {
    throw new Error(`Erro ao registrar execução de auditoria: ${runErr.message}`);
  }

  const runId = (runRow as { id: string } | null)?.id ?? null;

  // Idempotent UPSERT into audit_findings on (site_id, stable_id)
  let savedCount = 0;
  if (normalizedFindings.length > 0) {
    const upsertRows = normalizedFindings.map((f) => ({
      site_id: siteId,
      stable_id: f.stable_id,
      area: f.area,
      vertical_rule_key: f.ruleKey,
      severity: f.severity,
      category: f.category,
      url: f.url,
      title: f.title,
      details: f.details,
      recommendation: f.recommendation,
      status: f.preservedStatus,
      source: "live_audit",
      last_run_id: runId,
      updated_at: nowIso,
    }));

    const { error: upsertErr } = await supabase
      .from("audit_findings")
      .upsert(upsertRows, { onConflict: "site_id,stable_id" });

    if (upsertErr) {
      throw new Error(`Erro ao salvar achados da auditoria: ${upsertErr.message}`);
    }
    savedCount = upsertRows.length;
  }

  // Auto-resolver: achado aberto/em correção que NÃO apareceu agora, mas cuja checagem rodou de verdade.
  const scope = buildScope(mode, checksRun, extractedPages, securityRulesTested);
  const toResolve = existingRows
    .filter(
      (row) =>
        row.status !== "resolvida" &&
        !dedupedByStableId.has(row.stable_id) &&
        isFindingInScope(row, scope)
    )
    .map((row) => row.stable_id);
  for (let i = 0; i < toResolve.length; i += 100) {
    const { error: resolveErr } = await supabase
      .from("audit_findings")
      .update({ status: "resolvida", updated_at: nowIso, last_run_id: runId })
      .eq("site_id", siteId)
      .in("stable_id", toResolve.slice(i, i + 100));
    if (resolveErr) {
      throw new Error(`Erro ao fechar achados resolvidos: ${resolveErr.message}`);
    }
  }

  return {
    autoResolved: toResolve.length,
    reopened,
    runId,
    auditedAt: nowIso,
    mode,
    vertical: verticalDef.id,
    verticalLabel: verticalDef.label,
    scores,
    targetUrls: auditedTargets,
    checksRun,
    findings: normalizedFindings.map((f) => ({
      ruleKey: f.ruleKey,
      area: f.area,
      severity: f.severity,
      category: f.category,
      url: f.url,
      title: f.title,
      details: f.details,
      recommendation: f.recommendation,
    })),
    savedCount,
  };
}

/** Um alerta que mudou de situação nesta verificação (usado pelo e-mail do vigia diário). */
export interface SecurityChange {
  stableId: string;
  title: string;
  severity: FindingSeverity;
}

export interface SecurityRefreshResult {
  checkedAt: string;
  found: number;
  autoResolved: number;
  reopened: number;
  /** Plataforma detectada nesta verificação (não é salva). */
  platform: { platforms: string[]; subtype: string | null };
  /**
   * Home não respondeu: nenhum alerta antigo de outras regras foi fechado e nada foi gravado,
   * exceto o de certificado quando `certInvalid` (é ele que impede a leitura da Home).
   */
  unreachable?: boolean;
  /** Certificado vencido/inválido: explica a Home "inacessível". */
  certInvalid?: boolean;
  /** Status HTTP da Home (null = não respondeu). */
  homeStatus?: number | null;
  /** O que mudou em relação à verificação anterior. */
  changes: { opened: SecurityChange[]; reopened: SecurityChange[]; resolved: SecurityChange[] };
}

/**
 * Botão "Atualizar" da /seguranca: roda SÓ as checagens security.* (sem crawler de SEO,
 * sem nova linha em audit_runs, sem mexer nas notas). Mesma regra de segurança da
 * auditoria: só fecha o alerta se o teste rodou de verdade. Analogia WP: "rodar de novo"
 * só a aba Segurança do Site Health.
 */
export async function runSecurityRefresh(
  supabase: SupabaseClient,
  siteId: string
): Promise<SecurityRefreshResult> {
  const { data: site } = await supabase
    .from("sites")
    .select("id, slug, domain")
    .eq("id", siteId)
    .maybeSingle();
  if (!site) throw new Error("Site não encontrado.");
  const base = String(site.domain || "").replace(/\/$/, "");
  const expectedDomain = normalizeDomain(site.domain || site.slug);
  const nowIso = new Date().toISOString();

  const out = await runBasicSecurityChecks(base);

  // Home inacessível = verificação incompleta. Não grava nada e não fecha alertas antigos
  // (senão pareceria "passou limpa"). Exceção: certificado vencido. O fetch recusa a página,
  // mas a conexão TLS provou a causa, então só as regras de certificado seguem adiante.
  const certInvalid = out.findings.some((f) => f.ruleKey === "security.cert_invalid");
  if (out.unreachable) {
    if (!certInvalid) {
      return {
        checkedAt: nowIso,
        found: 0,
        autoResolved: 0,
        reopened: 0,
        platform: out.platform,
        unreachable: true,
        homeStatus: null,
        changes: { opened: [], reopened: [], resolved: [] },
      };
    }
    const certRules = new Set(["security.cert_invalid", "security.cert_expiring"]);
    out.findings = out.findings.filter((f) => f.ruleKey !== null && certRules.has(f.ruleKey));
    out.testedRules = new Set([...out.testedRules].filter((k) => certRules.has(k)));
  }

  const { data: existing, error: existingError } = await supabase
    .from("audit_findings")
    .select("stable_id, status, url, vertical_rule_key, source, title, severity")
    .eq("site_id", siteId);
  // Sem a lista anterior, todo alerta pareceria novo: melhor parar aqui.
  if (existingError) throw new Error(`Erro ao ler alertas anteriores: ${existingError.message}`);
  const rows = (existing || []) as Array<{
    stable_id: string;
    status: FindingStatus;
    url: string;
    vertical_rule_key: string | null;
    source: string | null;
    title: string;
    severity: FindingSeverity;
  }>;
  const prev = new Map(rows.map((r) => [r.stable_id, r.status]));

  const changes: SecurityRefreshResult["changes"] = { opened: [], reopened: [], resolved: [] };
  const current = new Map<string, (typeof out.findings)[number] & { status: FindingStatus }>();
  for (const f of out.findings) {
    const stableId = buildStableFindingId(expectedDomain, f.url, f.category, f.title);
    if (current.has(stableId)) continue;
    const before = prev.get(stableId);
    const change: SecurityChange = { stableId, title: f.title, severity: f.severity };
    if (before === "resolvida") changes.reopened.push(change);
    else if (before === undefined) changes.opened.push(change);
    current.set(stableId, { ...f, status: before === "em_correcao" ? "em_correcao" : "aberta" });
  }

  if (current.size > 0) {
    const upsertRows = Array.from(current.entries()).map(([stableId, f]) => ({
      site_id: siteId,
      stable_id: stableId,
      area: f.area,
      vertical_rule_key: f.ruleKey,
      severity: f.severity,
      category: f.category,
      url: f.url,
      title: f.title,
      details: f.details,
      recommendation: f.recommendation,
      status: f.status,
      source: "live_audit",
      updated_at: nowIso,
    }));
    const { error } = await supabase
      .from("audit_findings")
      .upsert(upsertRows, { onConflict: "site_id,stable_id" });
    if (error) throw new Error(`Erro ao salvar alertas de segurança: ${error.message}`);
  }

  const scope = buildScope("site_core", [], [], out.testedRules);
  changes.resolved = rows
    .filter((r) => r.status !== "resolvida" && !current.has(r.stable_id) && isFindingInScope(r, scope))
    .map((r) => ({ stableId: r.stable_id, title: r.title, severity: r.severity }));
  const toResolve = changes.resolved.map((r) => r.stableId);
  for (let i = 0; i < toResolve.length; i += 100) {
    const { error } = await supabase
      .from("audit_findings")
      .update({ status: "resolvida", updated_at: nowIso })
      .eq("site_id", siteId)
      .in("stable_id", toResolve.slice(i, i + 100));
    if (error) throw new Error(`Erro ao fechar alertas resolvidos: ${error.message}`);
  }

  return {
    checkedAt: nowIso,
    found: current.size,
    autoResolved: toResolve.length,
    reopened: changes.reopened.length,
    platform: out.platform,
    unreachable: out.unreachable,
    certInvalid,
    homeStatus: out.homeStatus ?? null,
    changes,
  };
}

export type ReverifyResult = "resolvida" | "persiste" | "reaberta" | "inconclusivo" | "nao_suportado";

const UNIVERSAL_PAGE_RULES = new Set([
  "core.title_missing",
  "core.title_short",
  "core.meta_description_missing",
  "core.canonical_missing",
  "core.h1_missing",
  "core.h1_multiple",
]);

/**
 * Botão "Reverificar" de UM alerta: roda só o teste daquela regra (como o
 * "testar de novo" de um item do Site Health) e atualiza o status.
 * Erro de rede ou regra que precisa do site inteiro = não mexe no status.
 */
export async function reverifyFinding(
  supabase: SupabaseClient,
  findingId: string
): Promise<{ result: ReverifyResult; message: string; siteId: string | null }> {
  const { data: row } = await supabase
    .from("audit_findings")
    .select("id, site_id, status, url, vertical_rule_key, source")
    .eq("id", findingId)
    .maybeSingle();
  if (!row) throw new Error("Achado não encontrado.");
  const f = row as {
    id: string;
    site_id: string;
    status: FindingStatus;
    url: string;
    vertical_rule_key: string | null;
    source: string | null;
  };
  const rk = f.vertical_rule_key;
  const unsupported = (message: string) => ({ result: "nao_suportado" as const, message, siteId: f.site_id });
  if (f.source !== "live_audit" || !rk) {
    return unsupported("Este alerta não veio da auditoria ao vivo; não dá para reverificar sozinho.");
  }

  const { data: site } = await supabase
    .from("sites")
    .select("id, slug, domain, ga4_measurement_id")
    .eq("id", f.site_id)
    .maybeSingle();
  if (!site) throw new Error("Site não encontrado.");
  const base = String(site.domain || "").replace(/\/$/, "");
  const expectedDomain = normalizeDomain(site.domain || site.slug);

  let tested = false;
  let present = false;

  if (rk.startsWith("security.")) {
    const out = await runBasicSecurityChecks(base, new Set([rk]));
    tested = out.testedRules.has(rk);
    present = out.findings.some((x) => x.ruleKey === rk);
  } else if (
    rk === "core.robots_unavailable" ||
    rk === "core.robots_ai_bots_blocked" ||
    rk === "core.llms_txt_missing" ||
    rk === "core.sitemap_missing" ||
    rk === "core.sitemap_attachment_exposed"
  ) {
    const out = await auditSiteFilesAndSitemap(base, expectedDomain);
    tested = isFindingInScope(
      { vertical_rule_key: rk, url: f.url, source: f.source },
      buildScope("site_core", out.checks, [], new Set())
    );
    present = out.findings.some((x) => x.ruleKey === rk);
  } else if (PAGE_LEVEL_RULES.has(rk) || UNIVERSAL_PAGE_RULES.has(rk)) {
    const res = await fetchAndInspectHtmlPage(`${base}${f.url}`, f.url, {
      isHome: f.url === "/",
      fromSitemap: false,
      siloSlug: null,
      knownPostPaths: new Set(),
      expectedDomain,
      ga4Id: site.ga4_measurement_id,
      cacheBust: true,
    });
    const found = [...res.findings, ...(res.page ? runUniversalCrossPageRules([res.page]) : [])];
    present = found.some((x) => x.ruleKey === rk);
    tested = present || res.page !== null;
  } else {
    return unsupported("Esta regra compara várias páginas. Rode a auditoria completa para reverificar.");
  }

  if (!tested) {
    return {
      result: "inconclusivo",
      message: "Não consegui testar agora (erro de rede ou página fora do ar). O status não foi alterado.",
      siteId: f.site_id,
    };
  }

  const nowIso = new Date().toISOString();
  if (present) {
    if (f.status === "resolvida") {
      await supabase.from("audit_findings").update({ status: "aberta", updated_at: nowIso }).eq("id", f.id);
      return { result: "reaberta", message: "O problema voltou: alerta reaberto.", siteId: f.site_id };
    }
    return { result: "persiste", message: "O problema ainda existe.", siteId: f.site_id };
  }
  await supabase.from("audit_findings").update({ status: "resolvida", updated_at: nowIso }).eq("id", f.id);
  return { result: "resolvida", message: "Corrigido: alerta marcado como resolvido.", siteId: f.site_id };
}
