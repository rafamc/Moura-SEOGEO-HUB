import type { UrlAliasRecord } from "./types";

const STATIC_ROOT_PATHS = new Set([
  "/",
  "/eu-faco-sites/",
  "/como-posso-te-ajudar/",
  "/como-posso-te-ajudar/google-business-profile/",
  "/manutencao-wordpress/",
  "/diagnostico-de-site-gratis/",
  "/portfolio/",
  "/blog/",
  "/contato/",
  "/contato/orcamento/",
  "/contato/briefing/",
  "/web-designer-sul-de-minas-gerais/",
  "/politica-de-privacidade/",
  "/termos-de-servico/",
  "/cancelamento/",
  "/termos-e-condicoes/",
]);

export function cleanPath(rawUrlOrPath: string): string {
  const trimmed = (rawUrlOrPath || "").trim();
  if (!trimmed) return "/";

  let pathname = trimmed;
  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const parsed = new URL(trimmed);
      pathname = parsed.pathname;
    } else {
      // Strip query string and hash if present
      pathname = trimmed.split("?")[0].split("#")[0];
    }
  } catch {
    pathname = trimmed.split("?")[0].split("#")[0];
  }

  if (!pathname.startsWith("/")) {
    pathname = `/${pathname}`;
  }
  pathname = pathname.replace(/\/+/g, "/");
  if (!pathname.endsWith("/")) {
    pathname = `${pathname}/`;
  }
  return pathname.toLowerCase();
}

/**
 * Normalizes a URL path for GSC/GA4 CSV imports:
 * 1. Cleans domain/query/hash and enforces leading & trailing slash.
 * 2. Checks url_aliases:
 *    - If an alias exists with merge_metrics = 0, keep old_path SEPARATE (do NOT merge).
 *    - If an alias exists with merge_metrics = 1, map old_path -> new_path.
 * 3. Applies the 54-rule 301 convention (`/slug/` -> `/blog/slug/`) ONLY when the
 *    post slug exists in knownBlogSlugs and the path is not a static root page.
 */
export function normalizeSitePath(
  rawUrlOrPath: string,
  aliases: Pick<UrlAliasRecord, "old_path" | "new_path" | "merge_metrics">[],
  knownBlogSlugs: Set<string>
): { normalizedPath: string; mappedFromAlias: boolean; keptSeparateByAlias: boolean } {
  const cleaned = cleanPath(rawUrlOrPath);

  const alias = aliases.find((a) => cleanPath(a.old_path) === cleaned);
  if (alias) {
    if (!alias.merge_metrics) {
      return {
        normalizedPath: cleaned,
        mappedFromAlias: false,
        keptSeparateByAlias: true,
      };
    }
    return {
      normalizedPath: cleanPath(alias.new_path),
      mappedFromAlias: true,
      keptSeparateByAlias: false,
    };
  }

  if (STATIC_ROOT_PATHS.has(cleaned) || cleaned.startsWith("/blog/")) {
    return {
      normalizedPath: cleaned,
      mappedFromAlias: false,
      keptSeparateByAlias: false,
    };
  }

  // Check if `/slug/` corresponds to a known `/blog/slug/` post (post-16/11/2026 301 rules)
  const candidateBlogPath = `/blog${cleaned}`;
  if (knownBlogSlugs.has(candidateBlogPath)) {
    return {
      normalizedPath: candidateBlogPath,
      mappedFromAlias: true,
      keptSeparateByAlias: false,
    };
  }

  return {
    normalizedPath: cleaned,
    mappedFromAlias: false,
    keptSeparateByAlias: false,
  };
}

export function isBrandQuery(query: string, brandRegex: string): boolean {
  if (!query || !brandRegex) return false;
  try {
    const regex = new RegExp(brandRegex, "i");
    return regex.test(query);
  } catch {
    return false;
  }
}
