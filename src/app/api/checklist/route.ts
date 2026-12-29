import { NextRequest, NextResponse } from "next/server";
import { aceitaNaoSeAplica, CHAVE_MEDICAO_DESDE, CHAVE_SEM_LOCAL, ITENS_MANUAIS } from "@/lib/checklist";
import { carregarChecklist } from "@/lib/checklist-run";
import { hojeEmBrasilia } from "@/lib/relatorio";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const erro = (mensagem: string, status: number) => NextResponse.json({ error: mensagem }, { status });

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(ctx, request.nextUrl.searchParams.get("siteId"));
    return NextResponse.json(await carregarChecklist(createSupabaseAdminClient(), siteId));
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Grava uma confirmação. `acao`: "ok" (conferi hoje), "na" (não se aplica) ou "limpar". */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json().catch(() => ({}))) as { siteId?: string; item?: string; acao?: string; data?: string };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId);
    const hoje = hojeEmBrasilia();

    const ehData = body.item === CHAVE_MEDICAO_DESDE;
    // Estes só podem ser dispensados: quem diz se está certo é o próprio Hub.
    const soDispensa = body.item === CHAVE_SEM_LOCAL || aceitaNaoSeAplica(body.item ?? "");
    if (!ehData && !soDispensa && !ITENS_MANUAIS.some((i) => i.id === body.item)) return erro("Item desconhecido.", 400);
    if (!["ok", "na", "limpar"].includes(body.acao ?? "") || (soDispensa && body.acao === "ok")) return erro("Ação desconhecida.", 400);
    const data = ehData ? (body.data ?? "") : hoje;
    if (body.acao !== "limpar" && (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(Date.parse(data)) || data > hoje)) {
      return erro("Informe uma data válida, até hoje.", 400);
    }

    const tabela = createSupabaseAdminClient().from("checklist_items");
    const { error } =
      body.acao === "limpar"
        ? await tabela.delete().eq("site_id", siteId).eq("item_key", body.item!)
        : await tabela.upsert(
            { site_id: siteId, item_key: body.item, status: body.acao, confirmed_on: data, updated_at: new Date().toISOString() },
            { onConflict: "site_id,item_key" }
          );
    if (error?.code === "PGRST205") return erro("Falta rodar a migration 0017 no Supabase.", 409);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
