import { NextRequest, NextResponse } from "next/server";
import { ATALHOS, lerPeriodo, periodoDoAtalho, podeEnviar, podeSairHoje, ultimoDiaLivre, type Atalho } from "@/lib/relatorio";
import { buildRelatorioEmail } from "@/lib/relatorio-email";
import { carregarRelatorio } from "@/lib/relatorio-run";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";
import { enviarEmail } from "@/lib/watch-email";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const SEM_TABELA = "Falta rodar a migration 0015 no Supabase.";

const erro = (mensagem: string, status: number) => NextResponse.json({ error: mensagem }, { status });

async function preparar(rawSiteId: string | null) {
  const ctx = await requireAuth({ adminOnly: true });
  const siteId = await resolveAuthorizedSiteId(ctx, rawSiteId);
  const admin = createSupabaseAdminClient();
  const site = await admin.from("sites").select("name").eq("id", siteId).single();
  if (site.error) throw new Error(site.error.message);
  return { ctx, siteId, admin, site: { name: site.data.name as string } };
}

/** Prévia do período (atalho ou datas livres): o e-mail exatamente como o cliente vai receber. */
export async function GET(request: NextRequest) {
  try {
    const { ctx, siteId, admin, site } = await preparar(request.nextUrl.searchParams.get("siteId"));
    const query = request.nextUrl.searchParams;
    const atalho = ATALHOS.find(([id]) => id === query.get("periodo"))?.[0] as Atalho | undefined;
    const periodo = query.has("inicio")
      ? lerPeriodo(query.get("inicio") ?? "", query.get("fim") ?? "")
      : periodoDoAtalho(atalho ?? "mes");
    if (typeof periodo === "string") return erro(periodo, 400);
    const [relatorio, destinos, envio] = await Promise.all([
      carregarRelatorio(admin, siteId, periodo),
      admin.from("report_recipients").select("emails").eq("site_id", siteId).maybeSingle(),
      admin.from("report_sends").select("sent_at").eq("site_id", siteId).eq("month", periodo.id).maybeSingle(),
    ]);
    const { subject, html } = buildRelatorioEmail(relatorio, site);
    const faltaMigration = destinos.error?.code === "PGRST205" || envio.error?.code === "PGRST205";
    const outro = destinos.error || envio.error;
    if (outro && !faltaMigration) throw new Error(outro.message);

    return NextResponse.json({
      rotulo: periodo.rotulo,
      inicio: periodo.inicio,
      fim: periodo.fim,
      ultimoDia: ultimoDiaLivre(),
      assunto: subject,
      meuEmail: ctx.email,
      html,
      avisos: relatorio.avisos,
      temConteudo: podeEnviar(relatorio),
      liberado: podeSairHoje(periodo),
      emails: (destinos.data?.emails as string[] | undefined) ?? [],
      enviadoEm: (envio.data?.sent_at as string | undefined) ?? null,
      faltaMigration,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** `teste: true` manda só para o admin; senão envia aos clientes, uma vez por período. */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { siteId?: string; inicio?: string; fim?: string; teste?: boolean };
    const { ctx, siteId, admin, site } = await preparar(body.siteId ?? null);
    // Envia exatamente as datas que estavam na prévia.
    const periodo = lerPeriodo(body.inicio ?? "", body.fim ?? "");
    if (typeof periodo === "string") return erro(periodo, 400);

    const relatorio = await carregarRelatorio(admin, siteId, periodo);
    if (!podeEnviar(relatorio)) return erro("Sem dados de cliques nem de contatos: não há o que enviar.", 409);
    const email = buildRelatorioEmail(relatorio, site);

    if (body.teste) {
      await enviarEmail({ to: ctx.email, ...email, subject: `[Teste] ${email.subject}` });
      return NextResponse.json({ para: [ctx.email] });
    }

    if (!podeSairHoje(periodo)) return erro("O Google ainda não fechou este período. O envio abre 5 dias depois do fim.", 409);
    const destinos = await admin.from("report_recipients").select("emails").eq("site_id", siteId).maybeSingle();
    if (destinos.error) return erro(destinos.error.code === "PGRST205" ? SEM_TABELA : destinos.error.message, 500);
    const emails = (destinos.data?.emails as string[] | undefined) ?? [];
    if (emails.length === 0) return erro("Cadastre pelo menos um e-mail para este site.", 400);

    // Grava antes de enviar: a chave (site, mês) barra o clique duplo.
    const trava = await admin.from("report_sends").insert({ site_id: siteId, month: periodo.id, recipients: emails });
    if (trava.error) {
      return trava.error.code === "23505" ? erro("O relatório deste período já foi enviado.", 409) : erro(trava.error.message, 500);
    }
    try {
      // Um e-mail por destinatário: um cliente não vê o endereço do outro.
      for (const to of emails) await enviarEmail({ to, ...email });
    } catch (err) {
      await admin.from("report_sends").delete().eq("site_id", siteId).eq("month", periodo.id);
      console.error("[relatorio] envio", err);
      return erro("O e-mail não saiu. Confira a caixa de envio (SMTP) e tente de novo.", 502);
    }
    return NextResponse.json({ para: emails });
  } catch (err) {
    return authErrorResponse(err);
  }
}
