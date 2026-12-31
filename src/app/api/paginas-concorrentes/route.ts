import { NextRequest, NextResponse } from "next/server";
import { listarConsultasNoGoogle } from "@/lib/google-apis";
import { acharDisputas, type ResultadoConcorrentes } from "@/lib/paginas-concorrentes";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";
import { cleanPath, isBrandQuery, normalizeSitePath } from "@/lib/url-normalizer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_DISPUTAS = 50;
const MAX_ENDERECOS = 60;
// Em lotes pequenos, para o firewall do site não confundir a visita com um ataque.
const LOTE = 4;
const TIMEOUT_MS = 8000;
const ORCAMENTO_MS = 30_000;

const semWww = (host: string) => host.toLowerCase().replace(/^www\./, "");

type Conferida = { situacao: "abre" } | { situacao: "mudou"; para: string } | { situacao: "sumiu" } | { situacao: "nao_abriu" };

/** Bate na porta do endereço sem seguir o redirecionamento: só interessa saber se ele ainda é uma página. */
async function conferir(endereco: string, host: string): Promise<Conferida> {
  try {
    const url = new URL(endereco);
    if (!/^https?:$/.test(url.protocol) || semWww(url.hostname) !== host) return { situacao: "nao_abriu" };
    const res = await fetch(url, {
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "User-Agent": "MouraHubCheck/1.0" },
    });
    void res.body?.cancel();
    const destino = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && destino) {
      const para = new URL(destino, url);
      return semWww(para.hostname) === host ? { situacao: "mudou", para: para.href } : { situacao: "sumiu" };
    }
    if (res.status === 404 || res.status === 410) return { situacao: "sumiu" };
    return res.ok ? { situacao: "abre" } : { situacao: "nao_abriu" };
  } catch {
    return { situacao: "nao_abriu" };
  }
}

/**
 * Páginas do site que aparecem no Google para a mesma busca. Lido na hora, nada é gravado.
 * Analogia WP: é um relatório que acha dois posts do mesmo blog brigando pela mesma palavra-chave.
 */
export async function POST(request: NextRequest) {
  try {
    const inicio = Date.now();
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json().catch(() => ({}))) as { siteId?: string };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);

    const [google, siteRes, aliasesRes] = await Promise.all([
      listarConsultasNoGoogle(ctx.supabase, siteId),
      ctx.supabase.from("sites").select("domain, brand_regex").eq("id", siteId).single(),
      ctx.supabase.from("url_aliases").select("old_path, new_path").eq("site_id", siteId),
    ]);
    const erroBanco = siteRes.error || aliasesRes.error;
    if (erroBanco) throw new Error(erroBanco.message);
    if (!google.conectado) return NextResponse.json({ conectado: false });
    if ("erro" in google) return NextResponse.json({ error: google.erro }, { status: 502 });

    const dominio = String(siteRes.data?.domain ?? "").trim();
    if (!dominio) return NextResponse.json({ error: "Site sem domínio cadastrado." }, { status: 400 });
    const host = semWww(new URL(/^https?:\/\//i.test(dominio) ? dominio : `https://${dominio}`).hostname);
    const marca = String(siteRes.data?.brand_regex ?? "");

    // Subdomínios (loja., app.) são outros sites: ficam de fora.
    const linhas = google.porPagina.filter((l) => {
      try {
        return semWww(new URL(l.url).hostname) === host;
      } catch {
        return false;
      }
    });
    const consultas = google.consultas.filter((c) => !isBrandQuery(c.consulta, marca));

    // Aqui endereço antigo é sempre a mesma página, mesmo quando o cadastro pede métricas separadas.
    const aliases = (aliasesRes.data ?? []).map((a) => ({ ...a, merge_metrics: true }));
    const doBlog = new Set(linhas.map((l) => cleanPath(l.url)).filter((p) => p.startsWith("/blog/")));
    const conferidas = new Map<string, Conferida>();
    const paginaDe = (url: string): string | null => {
      let caminho = normalizeSitePath(url, aliases, doBlog).normalizedPath;
      for (let salto = 0; salto < 5; salto++) {
        const c = conferidas.get(caminho);
        if (c?.situacao === "sumiu") return null;
        if (c?.situacao !== "mudou" || cleanPath(c.para) === caminho) break;
        caminho = normalizeSitePath(c.para, aliases, doBlog).normalizedPath;
      }
      return caminho;
    };

    // Endereço real de cada caminho (cleanPath tira maiúsculas): o que mais apareceu.
    const enderecoDe = new Map<string, string>();
    for (const l of [...linhas].sort((a, b) => b.impressoes - a.impressoes)) {
      const caminho = cleanPath(l.url);
      if (!enderecoDe.has(caminho)) enderecoDe.set(caminho, l.url);
    }

    // Tirar um redirecionamento pode revelar outra página disputando: por isso as voltas.
    let disputas = acharDisputas(consultas, linhas, paginaDe).slice(0, MAX_DISPUTAS);
    for (let volta = 0; volta < 3; volta++) {
      const faltam = [...new Set(disputas.flatMap((d) => d.paginas.map((p) => p.caminho)))]
        .filter((p) => !conferidas.has(p))
        .slice(0, MAX_ENDERECOS - conferidas.size);
      if (faltam.length === 0) break;
      for (let i = 0; i < faltam.length && Date.now() - inicio < ORCAMENTO_MS; i += LOTE) {
        await Promise.all(
          faltam.slice(i, i + LOTE).map(async (caminho) => {
            conferidas.set(caminho, await conferir(enderecoDe.get(caminho) ?? `https://${host}${caminho}`, host));
          })
        );
      }
      disputas = acharDisputas(consultas, linhas, paginaDe).slice(0, MAX_DISPUTAS);
    }

    const resultado: ResultadoConcorrentes = {
      disputas,
      consultas: google.consultas.length,
      naoConferidas: [...new Set(disputas.flatMap((d) => d.paginas.map((p) => p.caminho)))].filter(
        (p) => (conferidas.get(p)?.situacao ?? "nao_abriu") === "nao_abriu"
      ),
    };
    return NextResponse.json({ conectado: true, resultado });
  } catch (err) {
    return authErrorResponse(err);
  }
}
