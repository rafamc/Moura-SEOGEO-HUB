import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import { listarPaginasNoGoogle } from "@/lib/google-apis";
import { sugerirDestino, type PaginaQuebrada, type Resultado404 } from "@/lib/redirecionamentos";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_URLS = 300;
const CONCORRENCIA = 8;
const TIMEOUT_MS = 8000;
// Para de abrir URLs antes de a hospedagem derrubar o pedido; a tela mostra quantas ficaram de fora.
const ORCAMENTO_MS = 35_000;
const MAX_SALTOS = 5;

const semWww = (host: string) => host.toLowerCase().replace(/^www\./, "");

/** Segue os redirecionamentos, sem sair do domínio do site. null = não respondeu. */
async function statusFinal(url: URL, host: string): Promise<{ status: number; redirecionou: boolean } | null> {
  let atual = url;
  try {
    for (let salto = 0; salto <= MAX_SALTOS; salto++) {
      const res = await fetch(atual, {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "User-Agent": "MouraHubCheck/1.0" },
      });
      void res.body?.cancel();
      const destino = res.headers.get("location");
      if (res.status < 300 || res.status >= 400 || !destino) return { status: res.status, redirecionou: salto > 0 };
      atual = new URL(destino, atual);
      if (semWww(atual.hostname) !== host) return { status: 200, redirecionou: true };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Pega as URLs que o Google mostrou, abre cada uma e devolve as que dão 404/410.
 * Analogia WP: é o relatório de 404 do plugin Redirection, mas só com o que o Google ainda exibe.
 * Os endereços vêm do Search Console e só o domínio do próprio site é aberto.
 */
export async function POST(request: NextRequest) {
  try {
    const inicio = Date.now();
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json().catch(() => ({}))) as { siteId?: string };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);

    const [google, siteRes, aliasesRes] = await Promise.all([
      listarPaginasNoGoogle(ctx.supabase, siteId),
      ctx.supabase.from("sites").select("domain").eq("id", siteId).single(),
      ctx.supabase.from("url_aliases").select("old_path, new_path").eq("site_id", siteId),
    ]);
    if (!google.conectado) return NextResponse.json({ conectado: false });
    if ("erro" in google) return NextResponse.json({ error: google.erro }, { status: 502 });

    const dominio = String(siteRes.data?.domain ?? "").trim();
    if (!dominio) return NextResponse.json({ error: "Site sem domínio cadastrado." }, { status: 400 });
    const base = new URL(/^https?:\/\//i.test(dominio) ? dominio : `https://${dominio}`);
    const host = semWww(base.hostname);

    // #trechos da mesma página viram uma linha só.
    const porCaminho = new Map<string, { url: URL; impressoes: number; cliques: number }>();
    for (const p of google.paginas) {
      let url: URL;
      try {
        url = new URL(p.url);
      } catch {
        continue;
      }
      if (semWww(url.hostname) !== host) continue;
      url.hash = "";
      const caminho = url.pathname + url.search;
      const anterior = porCaminho.get(caminho);
      porCaminho.set(caminho, {
        url,
        impressoes: p.impressoes + (anterior?.impressoes ?? 0),
        cliques: p.cliques + (anterior?.cliques ?? 0),
      });
    }

    const lista = [...porCaminho.entries()]
      .sort((a, b) => b[1].impressoes - a[1].impressoes)
      .slice(0, MAX_URLS);

    const quebradas: Array<Omit<PaginaQuebrada, "sugestao" | "motivo">> = [];
    const vivas: string[] = [];
    let verificadas = 0;
    let semResposta = 0;
    for (let i = 0; i < lista.length && Date.now() - inicio < ORCAMENTO_MS; i += CONCORRENCIA) {
      await Promise.all(
        lista.slice(i, i + CONCORRENCIA).map(async ([caminho, p]) => {
          const final = await statusFinal(p.url, host);
          verificadas++;
          if (!final || final.status >= 500) semResposta++;
          else if (final.status === 404 || final.status === 410) {
            quebradas.push({ caminho, status: final.status, impressoes: p.impressoes, cliques: p.cliques });
          } else if (final.status === 200 && !final.redirecionou && !p.url.search) {
            vivas.push(p.url.pathname);
          }
        })
      );
    }

    // De-para já cadastrado em Dados vale mais que o palpite, se o destino estiver no ar.
    const semBarra = (c: string) => c.toLowerCase().replace(/\/+$/, "") || "/";
    const vivasPorChave = new Map(vivas.map((v) => [semBarra(v), v]));
    const cadastrados = new Map(
      ((aliasesRes.data ?? []) as Array<{ old_path: string; new_path: string }>).map((a) => [
        semBarra(a.old_path),
        semBarra(a.new_path),
      ])
    );

    const resultado: Resultado404 = {
      quebradas: quebradas
        .sort((a, b) => b.impressoes - a.impressoes)
        .map((q) => {
          const cadastrado = vivasPorChave.get(cadastrados.get(semBarra(q.caminho)) ?? "");
          return cadastrado
            ? { ...q, sugestao: cadastrado, motivo: "cadastrado" as const }
            : { ...q, ...sugerirDestino(q.caminho, vivas) };
        }),
      vivas: vivas.sort(),
      verificadas,
      encontradas: porCaminho.size,
      semResposta,
    };
    return NextResponse.json({ conectado: true, resultado });
  } catch (err) {
    return authErrorResponse(err);
  }
}
