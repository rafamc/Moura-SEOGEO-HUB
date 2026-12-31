import { NextRequest, NextResponse } from "next/server";
import { ETAPAS, MAX_NOTA, ehEtapa, ehSiteDeSaude, validarNovoLead, type Etapa } from "@/lib/leads";
import { AuthError, authErrorResponse, requireAuth, resolveAuthorizedSiteId, type AuthContext } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_LISTA = 1000;
const CAMPOS =
  "id, source, stage, name, phone, email, company, message, note, page_path, mail_failed, arrived_at, lead_events(stage, at)";

/** O erro do banco vai para o log; a tela recebe uma frase. */
function falha(acao: string, detalhe: string): never {
  console.error(`[leads] ${acao}: ${detalhe}`);
  throw new AuthError(`Não foi possível ${acao}. Tente de novo.`, 500);
}

async function lerAjustes(ctx: AuthContext, siteId: string) {
  const { data, error } = await ctx.supabase.from("lead_settings").select("enabled, mode").eq("site_id", siteId).maybeSingle();
  if (error) falha("ler os leads", `${error.message} (migration 0022 aplicada?)`);
  return { ligado: data?.enabled === true, modo: data?.mode === "completo" ? ("completo" as const) : ("minimo" as const) };
}

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(ctx, request.nextUrl.searchParams.get("siteId"));
    const ajustes = await lerAjustes(ctx, siteId);
    const [lista, limpeza, ...contagens] = await Promise.all([
      ctx.supabase
        .from("leads")
        .select(CAMPOS)
        .eq("site_id", siteId)
        .is("anonymized_at", null)
        .order("arrived_at", { ascending: false })
        .order("at", { referencedTable: "lead_events", ascending: true })
        .limit(MAX_LISTA),
      ctx.supabase.from("lead_cleanup").select("last_run_at, last_count").maybeSingle(),
      // Os totais contam também os que já perderam os dados pessoais.
      ...ETAPAS.map((etapa) =>
        ctx.supabase.from("leads").select("id", { count: "exact", head: true }).eq("site_id", siteId).eq("stage", etapa)
      ),
    ]);
    const erro = lista.error ?? limpeza.error ?? contagens.find((c) => c.error)?.error;
    if (erro) falha("ler os leads", erro.message);
    const totais = Object.fromEntries(ETAPAS.map((e, i) => [e, contagens[i].count ?? 0])) as Record<Etapa, number>;
    return NextResponse.json({ ...ajustes, leads: lista.data ?? [], totais, limpeza: limpeza.data && { em: limpeza.data.last_run_at, apagados: limpeza.data.last_count } });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Registro manual. O que chega pelo formulário entra por /api/conector, com a chave do site. */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const siteId = await resolveAuthorizedSiteId(ctx, typeof body.siteId === "string" ? body.siteId : null);
    const { ligado, modo } = await lerAjustes(ctx, siteId);
    if (!ligado) throw new AuthError("O registro de leads está desligado neste site.", 403);
    const conferido = validarNovoLead(body, modo, new Date());
    if ("error" in conferido) throw new AuthError(conferido.error, 400);
    const { data, error } = await ctx.supabase.from("leads").insert({ ...conferido.lead, site_id: siteId }).select("id").single();
    if (error) falha("salvar o contato", error.message);
    return NextResponse.json({ ok: true, id: data.id });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Liga, desliga e escolhe o modo. O banco apaga os campos extras quando o modo passa a ser o mínimo. */
export async function PUT(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const siteId = await resolveAuthorizedSiteId(ctx, typeof body.siteId === "string" ? body.siteId : null);
    const { ligado, modo } = body;
    if (typeof ligado !== "boolean" || (modo !== "minimo" && modo !== "completo")) throw new AuthError("Ajuste inválido.", 400);
    if (modo === "completo") {
      const { data: site, error } = await ctx.supabase.from("sites").select("business_vertical").eq("id", siteId).single();
      if (error) falha("salvar os ajustes", error.message);
      if (ehSiteDeSaude(site.business_vertical)) throw new AuthError("Site de saúde usa só o modo mínimo.", 400);
    }

    if (modo === "minimo") {
      const { count, error } = await ctx.supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("site_id", siteId)
        .or("company.not.is.null,message.not.is.null,note.not.is.null,page_path.not.is.null");
      // Sem o número certo não dá para avisar: melhor não apagar.
      if (error || count === null) falha("conferir os contatos", error?.message ?? "contagem vazia");
      // Só apaga se a pessoa confirmou exatamente esta quantidade.
      if (count > 0 && body.apagarDe !== count) return NextResponse.json({ confirmar: count }, { status: 409 });
    }

    const { error } = await ctx.supabase
      .from("lead_settings")
      .upsert({ site_id: siteId, enabled: ligado, mode: modo, updated_at: new Date().toISOString() });
    if (error) falha("salvar os ajustes", error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Muda a etapa ou a anotação. Os dados que a pessoa enviou não são editados aqui. */
export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const siteId = await resolveAuthorizedSiteId(ctx, typeof body.siteId === "string" ? body.siteId : null);
    if (typeof body.id !== "string") throw new AuthError("Falta dizer qual é o contato.", 400);

    const mudancas: { stage?: Etapa; note?: string | null } = {};
    if (body.stage !== undefined) {
      if (!ehEtapa(body.stage)) throw new AuthError("Etapa inválida.", 400);
      mudancas.stage = body.stage;
    }
    if (body.note !== undefined) {
      if (typeof body.note !== "string" || body.note.length > MAX_NOTA) throw new AuthError(`A anotação passa de ${MAX_NOTA} letras.`, 400);
      if ((await lerAjustes(ctx, siteId)).modo !== "completo") throw new AuthError("Este site guarda só nome, contato e etapa.", 400);
      mudancas.note = body.note.trim() || null;
    }
    if (Object.keys(mudancas).length === 0) throw new AuthError("Nada para mudar.", 400);

    const { data, error } = await ctx.supabase
      .from("leads")
      .update(mudancas)
      .eq("id", body.id)
      .eq("site_id", siteId)
      .is("anonymized_at", null)
      .select("id")
      .maybeSingle();
    if (error) falha("salvar o contato", error.message);
    if (!data) throw new AuthError("Contato não encontrado. Ele pode ter sido apagado.", 404);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Apaga de vez, com o histórico de etapas (LGPD). */
export async function DELETE(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(ctx, request.nextUrl.searchParams.get("siteId"));
    const id = request.nextUrl.searchParams.get("id");
    if (!id) throw new AuthError("Falta dizer qual é o contato.", 400);
    const { error } = await ctx.supabase.from("leads").delete().eq("id", id).eq("site_id", siteId);
    if (error) falha("apagar o contato", error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
