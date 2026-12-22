/**
 * Detecção passiva da plataforma do site (só GET, nada é salvo).
 *
 * Analogia WP: é o plugin de segurança perguntando "isto é WordPress?" olhando
 * pistas públicas (/wp-content/, generator) antes de rodar as checagens de WP.
 * Pista fraca ou conflitante = "desconhecido" (só regras universais).
 *
 * ATENÇÃO a falsos positivos: SPA e alguns hosts devolvem 200 + index.html para
 * qualquer URL. Por isso toda sondagem aqui valida o CONTEÚDO, nunca só o status.
 */
import type { PlatformInfo, PythonFlavor, SecurityPlatform } from "./security-areas";

const TIMEOUT_MS = 6000;
const SNIPPET_BYTES = 4096;
const UA = "Mozilla/5.0 (compatible; MouraSEOGEOHub-Auditor/2.0)";

export interface ProbeResult {
  status: number;
  headers: Headers;
  /** Só os primeiros bytes, em memória, para validar formato. Nunca gravado nem exibido. */
  snippet: string;
}

function sameHost(finalUrl: string, host: string): boolean {
  try {
    return new URL(finalUrl).hostname.replace(/^www\./, "") === host.replace(/^www\./, "");
  } catch {
    return false;
  }
}

/** GET que lê no máximo ~4 KB e descarta o resto (não baixa arquivos sensíveis). null = erro de rede. */
export async function safeProbe(url: string, host: string, maxBytes: number = SNIPPET_BYTES): Promise<ProbeResult | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": UA, "Cache-Control": "no-cache" },
    });
    if (res.url && !sameHost(res.url, host)) {
      await res.body?.cancel().catch(() => {});
      return null; // saiu para outro domínio: inconclusivo
    }
    let snippet = "";
    if (res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let total = 0;
      while (total < maxBytes) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        total += value.length;
        snippet += decoder.decode(value, { stream: true });
      }
      await reader.cancel().catch(() => {});
    }
    return { status: res.status, headers: res.headers, snippet: snippet.slice(0, maxBytes) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface HomeLike {
  headers: Headers;
  text: string;
}

const UNKNOWN: PlatformInfo = { platforms: ["desconhecido"], subtype: null };

function isHtmlResponse(p: ProbeResult): boolean {
  const ct = (p.headers.get("content-type") || "").toLowerCase();
  return ct.includes("text/html") || /^\s*<(!doctype|html|head|body)/i.test(p.snippet);
}

/** Sondagens de Python: cada uma só vale se o CONTEÚDO bater com o formato esperado. */
const PYTHON_PROBES: { path: string; flavor: PythonFlavor; match: (p: ProbeResult) => boolean }[] = [
  {
    path: "/openapi.json",
    flavor: "fastapi",
    match: (p) => p.status === 200 && !isHtmlResponse(p) && /^\s*\{\s*"(openapi|swagger)"\s*:/.test(p.snippet),
  },
  {
    path: "/_stcore/health",
    flavor: "streamlit",
    match: (p) => p.status === 200 && !isHtmlResponse(p) && p.snippet.trim().toLowerCase() === "ok",
  },
  {
    path: "/_dash-layout",
    flavor: "dash",
    match: (p) => p.status === 200 && !isHtmlResponse(p) && /^\s*\{[\s\S]*"(props|type)"\s*:/.test(p.snippet),
  },
  {
    // /static/admin/ não lista pasta; um arquivo conhecido do admin do Django prova a presença.
    path: "/static/admin/css/base.css",
    flavor: "django",
    match: (p) =>
      p.status === 200 &&
      (p.headers.get("content-type") || "").toLowerCase().includes("css") &&
      !isHtmlResponse(p) &&
      /django|--primary\s*:/i.test(p.snippet),
  },
];

/**
 * @param base  origem do site (https://dominio), sem barra final.
 * @param home  resposta da Home já baixada (reaproveitada: não repete a requisição).
 */
export async function detectSecurityPlatform(base: string, host: string, home: HomeLike | null): Promise<PlatformInfo> {
  if (!home) return UNKNOWN;
  const html = home.text.toLowerCase();
  const server = (home.headers.get("server") || "").toLowerCase();
  const poweredBy = (home.headers.get("x-powered-by") || "").toLowerCase();
  const cookies = (home.headers.get("set-cookie") || "").toLowerCase();

  const hits = new Set<SecurityPlatform>();
  if (
    /\/wp-content\/|\/wp-includes\/|rel=["']https:\/\/api\.w\.org\/["']|<meta[^>]+name=["']generator["'][^>]+wordpress/.test(html)
  ) {
    hits.add("wordpress");
  }
  if (html.includes("/_next/") || poweredBy.includes("next.js")) hits.add("nextjs");
  // SPA clássica (Vite na raiz): <div id="root"> + /assets/index-HASH.js.
  const classicSpa = /<div id=["']root["']/.test(html) && /\/assets\/index-[\w-]+\.js/.test(html);
  // Ilhas React dentro de um tema WordPress (ex.: tema filho com bundle Vite em /assets/dist/):
  // <script type="module" crossorigin src="...-HASH.js"> + um contêiner "...root" (id="rm-preview-root").
  const viteIsland =
    /<script[^>]+type=["']module["'][^>]+crossorigin[^>]+src=["'][^"']*-[\w-]{6,}\.js/.test(html) &&
    /<div[^>]+id=["'][\w-]*root["']/.test(html);
  if (classicSpa || viteIsland) hits.add("spa");

  const pyServer = /gunicorn|uvicorn|werkzeug|daphne|hypercorn|waitress/.test(server);
  const djangoCookie = /(^|[\s,;])(csrftoken|sessionid)=/.test(cookies);
  if (pyServer || djangoCookie) hits.add("python");

  // Subtipo vindo só do cabeçalho/cookie (informativo).
  let headerFlavor: PythonFlavor | null = null;
  if (djangoCookie) headerFlavor = "django";
  else if (server.includes("werkzeug")) headerFlavor = "flask";

  // Sinais fortes de plataformas diferentes ao mesmo tempo (WordPress + Next.js, ou qualquer um + Python)
  // = não confiável. "spa" é o único que pode se somar: site híbrido WordPress + React (Vite) vira lista.
  // Python vence SPA: Streamlit/Dash servem uma casca "root" parecida com SPA.
  const strong = [...hits].filter((h) => h !== "spa" && h !== "python");
  if (strong.length > 1) return UNKNOWN;
  if (strong.length === 1 && hits.has("python")) return UNKNOWN;
  if (strong.length === 1) {
    const platforms: SecurityPlatform[] = [strong[0]];
    if (strong[0] === "wordpress" && hits.has("spa")) platforms.push("spa");
    return { platforms, subtype: null };
  }

  // Sem pista forte (ou SPA/Python): sondagens com validação de conteúdo.
  const probes = await Promise.all(PYTHON_PROBES.map((p) => safeProbe(`${base}${p.path}`, host)));
  const matched = PYTHON_PROBES.filter((p, i) => probes[i] && p.match(probes[i]!));
  if (matched.length > 0) {
    const flavors = new Set(matched.map((m) => m.flavor));
    if (headerFlavor) flavors.add(headerFlavor);
    return { platforms: ["python"], subtype: flavors.size === 1 ? [...flavors][0] : null };
  }
  if (hits.has("python")) return { platforms: ["python"], subtype: headerFlavor };

  // WordPress "limpo" (tema que esconde /wp-content/) ou casca React por cima do WP:
  // /wp-json/ com o formato da REST API (valida o conteúdo; SPA devolve index.html para tudo).
  const wp = await safeProbe(`${base}/wp-json/`, host);
  const isWp = Boolean(wp && wp.status === 200 && !isHtmlResponse(wp) && /"namespaces"\s*:/.test(wp.snippet));
  if (hits.has("spa")) return { platforms: isWp ? ["wordpress", "spa"] : ["spa"], subtype: null };
  if (isWp) return { platforms: ["wordpress"], subtype: null };
  return UNKNOWN;
}
