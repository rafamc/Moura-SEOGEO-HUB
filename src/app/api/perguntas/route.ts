import { NextRequest, NextResponse } from "next/server";
import { lerTitulos } from "@/lib/aeo";
import { listarConsultasNoGoogle } from "@/lib/google-apis";
import {
  acharResposta,
  agruparPerguntas,
  ehPerguntaDoGoogle,
  simples,
  type PerguntaAvaliada,
  type ResultadoPerguntas,
  type TituloDaPagina,
} from "@/lib/perguntas";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";
import { isBrandQuery } from "@/lib/url-normalizer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_PAGINAS = 40;
// Em lotes pequenos, para o firewall do site não confundir a visita com um ataque.
const LOTE = 4;
const TIMEOUT_MS = 8000;
// Para de abrir páginas antes de a hospedagem derrubar o pedido.
const ORCAMENTO_MS = 35_000;
const MAX_SALTOS = 5;

const semWww = (host: string) => host.toLowerCase().replace(/^www\./, "");

/** Abre a página sem sair do domínio do site. null = não abriu. */
async function abrirPagina(endereco: string, host: string): Promise<string | null> {
  try {
    let url = new URL(endereco);
    for (let salto = 0; salto <= MAX_SALTOS; salto++) {
      if (!/^https?:$/.test(url.protocol) || semWww(url.hostname) !== host) return null;
      const res = await fetch(url, {
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "User-Agent": "MouraHubCheck/1.0" },
      });
      const destino = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && destino) {
        void res.body?.cancel();
        url = new URL(destino, url);
        continue;
      }
      if (res.status === 200 && (res.headers.get("content-type") ?? "").includes("html")) return await res.text();
      void res.body?.cancel();
      return null;
    }
    return null;
  } catch {
    return null;
  }
}

function caminhoDe(endereco: string): string {
  try {
    return decodeURI(new URL(endereco).pathname);
  } catch {
    return endereco;
  }
}

/**
 * Dúvidas que as pessoas digitam no Google e se a página que aparece responde.
 * Analogia WP: é um relatório que cruza o Search Console com os subtítulos de cada post.
 */
export async function POST(request: NextRequest) {
  try {
    const inicio = Date.now();
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json().catch(() => ({}))) as { siteId?: string };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);

    const [google, siteRes, pautasRes] = await Promise.all([
      listarConsultasNoGoogle(ctx.supabase, siteId),
      ctx.supabase.from("sites").select("domain, brand_regex").eq("id", siteId).single(),
      ctx.supabase.from("editorial_pautas").select("target_query").eq("site_id", siteId),
    ]);
    if (!google.conectado) return NextResponse.json({ conectado: false });
    if ("erro" in google) return NextResponse.json({ error: google.erro }, { status: 502 });

    const dominio = String(siteRes.data?.domain ?? "").trim();
    if (!dominio) return NextResponse.json({ error: "Site sem domínio cadastrado." }, { status: 400 });
    const host = semWww(new URL(/^https?:\/\//i.test(dominio) ? dominio : `https://${dominio}`).hostname);
    const marca = String(siteRes.data?.brand_regex ?? "");

    const grupos = agruparPerguntas(
      google.consultas.filter((c) => ehPerguntaDoGoogle(c.consulta) && !isBrandQuery(c.consulta, marca)),
      google.paginaDe
    );

    // As páginas das perguntas que mais aparecem vêm primeiro. Ausente = não foi aberta; null = não abriu.
    const enderecos = [...new Set(grupos.flatMap((g) => g.pagina ?? []))].slice(0, MAX_PAGINAS);
    const titulos = new Map<string, TituloDaPagina[] | null>();
    for (let i = 0; i < enderecos.length && Date.now() - inicio < ORCAMENTO_MS; i += LOTE) {
      await Promise.all(
        enderecos.slice(i, i + LOTE).map(async (endereco) => {
          const html = await abrirPagina(endereco, host);
          titulos.set(endereco, html === null ? null : lerTitulos(html));
        })
      );
    }

    const pautas = new Set(
      ((pautasRes.data ?? []) as { target_query: string | null }[]).flatMap((p) => (p.target_query ? [simples(p.target_query)] : []))
    );

    const avaliar = (g: (typeof grupos)[number]): Pick<PerguntaAvaliada, "situacao" | "detalhe"> => {
      const respondida = (t: TituloDaPagina | null) => !!t && (t.principal || t.palavras > 0);
      const daPagina = g.pagina ? titulos.get(g.pagina) : undefined;
      const titulo = daPagina ? acharResposta(g.pergunta, daPagina) : null;
      if (titulo && respondida(titulo)) return { situacao: "com_resposta", detalhe: `“${titulo.texto}”` };

      // A resposta pode estar em outra página que já foi aberta.
      for (const [endereco, lista] of titulos) {
        if (endereco === g.pagina || !lista) continue;
        const outro = acharResposta(g.pergunta, lista, true);
        if (outro && respondida(outro)) return { situacao: "com_resposta", detalhe: `“${outro.texto}”, em ${caminhoDe(endereco)}` };
      }
      if (!g.pagina) return { situacao: "nao_conferido", detalhe: "o Google não informou a página" };
      if (daPagina === undefined) return { situacao: "nao_conferido", detalhe: "a página ficou fora desta verificação" };
      if (daPagina === null) return { situacao: "nao_conferido", detalhe: "a página não abriu" };
      if (daPagina.length === 0) return { situacao: "nao_conferido", detalhe: "não consegui ler os títulos da página" };
      return { situacao: "sem_resposta", detalhe: titulo ? "há o título, sem texto logo abaixo" : "nenhum título com essa pergunta" };
    };

    const resultado: ResultadoPerguntas = {
      perguntas: grupos.map((g) => ({
        ...g,
        ...avaliar(g),
        pagina: g.pagina ? caminhoDe(g.pagina) : null,
        jaEhPauta: g.variacoes.some((v) => pautas.has(simples(v))),
      })),
      consultas: google.consultas.length,
    };
    return NextResponse.json({ conectado: true, resultado });
  } catch (err) {
    return authErrorResponse(err);
  }
}
