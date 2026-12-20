import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import { cleanPath } from "@/lib/url-normalizer";
import type { ServicoCheck } from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_IDS = 40;
const CONCURRENCY = 5;
const TIMEOUT_MS = 8000;

function stripTrailingSlash(u: string): string {
  return u.replace(/\/+$/, "");
}

/** Pega o href de <link rel="canonical"> e se há <meta name="robots" content="...noindex...">. */
function readHtmlSignals(html: string): { canonical: string | null; noindex: boolean } {
  const canon = html.match(/<link[^>]+rel=["']canonical["'][^>]*>/i)?.[0] ?? "";
  const href = canon.match(/href=["']([^"']+)["']/i)?.[1] ?? null;
  const metas = html.match(/<meta[^>]+name=["']robots["'][^>]*>/gi) ?? [];
  const noindex = metas.some((m) => /noindex/i.test(m));
  return { canonical: href, noindex };
}

async function checkOne(id: string, base: string, path: string): Promise<ServicoCheck> {
  const url = `${base}${path}`;
  try {
    // redirect: "manual" para ver o redirecionamento em vez de segui-lo sem perceber.
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "User-Agent": "MouraHubCheck/1.0" },
    });
    const status = res.status;
    if (status >= 300 && status < 400) {
      const loc = res.headers.get("location");
      return {
        id,
        verdict: "redirect",
        http_status: status,
        redirect_to: loc ? new URL(loc, url).pathname : null,
        canonical: null,
        detail: "A URL redireciona para outro endereço.",
      };
    }
    if (status === 404 || status === 410) {
      return { id, verdict: "not_found", http_status: status, redirect_to: null, canonical: null, detail: "A página não existe no site." };
    }
    if (status >= 400) {
      return { id, verdict: "error", http_status: status, redirect_to: null, canonical: null, detail: `O site respondeu erro ${status}.` };
    }
    const header = (res.headers.get("x-robots-tag") ?? "").toLowerCase();
    const html = (await res.text()).slice(0, 200_000);
    const { canonical, noindex } = readHtmlSignals(html);
    if (noindex || header.includes("noindex")) {
      return { id, verdict: "noindex", http_status: status, redirect_to: null, canonical, detail: "A página pede ao Google para NÃO indexar (noindex)." };
    }
    if (canonical) {
      let canonPath = canonical;
      try {
        canonPath = new URL(canonical, url).pathname;
      } catch {
        /* mantém o texto cru */
      }
      if (stripTrailingSlash(canonPath) !== stripTrailingSlash(path)) {
        return { id, verdict: "canonical_other", http_status: status, redirect_to: null, canonical: canonPath, detail: "O canonical aponta para outra URL, então o Google tende a mostrar a outra." };
      }
    }
    return { id, verdict: "ok", http_status: status, redirect_to: null, canonical, detail: "Página no ar e sem bloqueio. Sem aparição pode ser só falta de demanda/ranqueamento." };
  } catch {
    return { id, verdict: "error", http_status: null, redirect_to: null, canonical: null, detail: "Não consegui abrir a URL (tempo esgotado ou site fora do ar)." };
  }
}

/**
 * Checagem ao vivo dos itens "sem aparição": abre cada URL do próprio site e olha o que o Google veria.
 *
 * Analogia WP: é o "Ver página" + "ver código-fonte" de cada serviço, feito em lote pelo servidor.
 * Só aceita IDs de itens do site (o caminho vem do banco, nunca do navegador) — assim não vira um
 * "abridor de URLs" arbitrário.
 */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json().catch(() => ({}))) as { siteId?: string; ids?: string[] };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);
    const ids = Array.isArray(body.ids) ? body.ids.slice(0, MAX_IDS).map(String) : [];
    if (ids.length === 0) return NextResponse.json({ checks: [] });

    const [siteRes, itemsRes] = await Promise.all([
      ctx.supabase.from("sites").select("domain").eq("id", siteId).single(),
      ctx.supabase.from("posts").select("id, slug").eq("site_id", siteId).in("id", ids),
    ]);
    const domain = String(siteRes.data?.domain ?? "").trim();
    if (!domain) return NextResponse.json({ error: "Site sem domínio cadastrado." }, { status: 400 });
    const base = stripTrailingSlash(/^https?:\/\//i.test(domain) ? domain : `https://${domain}`);

    const rows = (itemsRes.data || []) as Array<{ id: string; slug: string }>;
    const checks: ServicoCheck[] = [];
    for (let i = 0; i < rows.length; i += CONCURRENCY) {
      const slice = rows.slice(i, i + CONCURRENCY);
      checks.push(...(await Promise.all(slice.map((r) => checkOne(String(r.id), base, cleanPath(String(r.slug)))))));
    }
    return NextResponse.json({ checks });
  } catch (err) {
    return authErrorResponse(err);
  }
}
