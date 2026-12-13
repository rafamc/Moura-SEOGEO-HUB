/**
 * Pure deterministic ID and normalization helpers for the Moura Ponte JSON bridge.
 * Kept free of node:* imports so both server routes and client components can import it safely.
 */

export function normalizeDomain(rawDomain: string): string {
  const trimmed = (rawDomain || "").trim();
  if (!trimmed) return "site-desconhecido";
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    return parsed.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return trimmed
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .split(/[/?#]/)[0]
      .toLowerCase();
  }
}

export function normalizeFindingUrl(rawUrl: string): string {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "/";

  let pathname = trimmed;
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      pathname = new URL(trimmed).pathname;
    } else {
      pathname = trimmed.split("?")[0].split("#")[0];
    }
  } catch {
    pathname = trimmed.split("?")[0].split("#")[0];
  }

  if (!pathname.startsWith("/")) {
    pathname = `/${pathname}`;
  }
  pathname = pathname.replace(/\/+/g, "/").toLowerCase();

  // Preserve file paths without trailing slash (e.g. /llms.txt, /sitemap_index.xml, /robots.txt)
  const looksLikeFile = /\/[^/]+\.[a-z0-9]{2,5}$/i.test(pathname);
  if (looksLikeFile) {
    return pathname;
  }

  if (pathname !== "/" && !pathname.endsWith("/")) {
    pathname = `${pathname}/`;
  }
  return pathname;
}

export function slugifyAscii(input: string): string {
  return (input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Deterministic, stable finding ID across exports:
 * `${cleanDomain}::${cleanUrl}::${slugify(category)}::${slugify(title).slice(0, 60)}`
 */
export function buildStableFindingId(
  domain: string,
  url: string,
  category: string,
  title: string
): string {
  const cleanDomain = normalizeDomain(domain);
  const cleanUrl = normalizeFindingUrl(url);
  const catSlug = slugifyAscii(category) || "geral";
  const titleSlug = slugifyAscii(title).slice(0, 60).replace(/-+$/g, "") || "achado";
  return `${cleanDomain}::${cleanUrl}::${catSlug}::${titleSlug}`;
}

export function buildActionDedupeKey(
  dominio: string,
  actionDate: string,
  acao: string
): string {
  const cleanDomain = normalizeDomain(dominio);
  const cleanDate = (actionDate || "").trim();
  const normalizedAction = (acao || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  return `${cleanDomain}::${cleanDate}::${normalizedAction}`;
}
