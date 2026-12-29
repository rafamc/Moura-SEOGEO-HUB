import { NextRequest, NextResponse } from "next/server";
import { mesDoRelatorio, podeEnviar, hojeEmBrasilia, DIA_DO_RELATORIO } from "@/lib/relatorio";
import { buildRelatorioEmail } from "@/lib/relatorio-email";
import { carregarRelatorio } from "@/lib/relatorio-run";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";
import { enviarEmail } from "@/lib/watch-email";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_EMAILS = 5;
const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/i;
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

/** Prévia do mês fechado: o e-mail exatamente como o cliente vai receber. */
export async function GET(request: NextRequest) {
  try {
    const { siteId, admin, site } = await preparar(request.nextUrl.searchParams.get("siteId"));
    const mes = mesDoRelatorio();
    const [relatorio, destinos, envio] = await Promise.all([
      carregarRelatorio(admin, siteId, mes.id),
      admin.from("report_recipients").select("emails").eq("site_id", siteId).maybeSingle(),
      admin.from("report_sends").select("sent_at").eq("site_id", siteId).eq("month", mes.id).maybeSingle(),
    ]);
    const { subject, html } = buildRelatorioEmail(relatorio, site);
    const faltaMigration = destinos.error?.code === "PGRST205" || envio.error?.code === "PGRST205";
    const outro = destinos.error || envio.error;
    if (outro && !faltaMigration) throw new Error(outro.message);

    return NextResponse.json({
      mes: `${mes.nome} de ${mes.ano}`,
      mesId: mes.id,
      assunto: subject,
      html,
      avisos: relatorio.avisos,
      temConteudo: podeEnviar(relatorio),
      liberado: Number(hojeEmBrasilia().slice(8, 10)) >= DIA_DO_RELATORIO,
      emails: (destinos.data?.emails as string[] | undefined) ?? [],
      enviadoEm: (envio.data?.sent_at as string | undefined) ?? null,
      faltaMigration,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Salva quem recebe o relatório deste site. */
export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { siteId?: string; emails?: unknown };
    const { siteId, admin } = await preparar(body.siteId ?? null);
    if (!Array.isArray(body.emails)) return erro("Envie a lista de e-mails.", 400);
    const emails = [...new Set(body.emails.map((e) => String(e).trim().toLowerCase()).filter(Boolean))];
    const invalido = emails.find((e) => !EMAIL.test(e));
    if (invalido) return erro(`E-mail inválido: ${invalido}`, 400);
    if (emails.length > MAX_EMAILS) return erro(`No máximo ${MAX_EMAILS} e-mails por site.`, 400);

    const { error } = await admin
      .from("report_recipients")
      .upsert({ site_id: siteId, emails, updated_at: new Date().toISOString() }, { onConflict: "site_id" });
    if (error) return erro(error.code === "PGRST205" ? SEM_TABELA : error.message, 500);
    return NextResponse.json({ emails });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** `teste: true` manda só para o admin; senão envia aos clientes, uma vez por mês. */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { siteId?: string; mesId?: string; teste?: boolean };
    const { ctx, siteId, admin, site } = await preparar(body.siteId ?? null);
    const mes = mesDoRelatorio();
    // A tela pode estar aberta desde o mês passado: só envia o mês que foi visto.
    if (body.mesId !== mes.id) return erro("O mês mudou. Recarregue a tela e revise de novo.", 409);

    const relatorio = await carregarRelatorio(admin, siteId, mes.id);
    if (!podeEnviar(relatorio)) return erro("Sem dados de cliques nem de contatos: não há o que enviar.", 409);
    const email = buildRelatorioEmail(relatorio, site);

    if (body.teste) {
      await enviarEmail({ to: ctx.email, ...email, subject: `[Teste] ${email.subject}` });
      return NextResponse.json({ para: [ctx.email] });
    }

    if (Number(hojeEmBrasilia().slice(8, 10)) < DIA_DO_RELATORIO) {
      return erro(`O envio abre no dia ${DIA_DO_RELATORIO}, quando o Google já fechou o mês.`, 409);
    }
    const destinos = await admin.from("report_recipients").select("emails").eq("site_id", siteId).maybeSingle();
    if (destinos.error) return erro(destinos.error.code === "PGRST205" ? SEM_TABELA : destinos.error.message, 500);
    const emails = (destinos.data?.emails as string[] | undefined) ?? [];
    if (emails.length === 0) return erro("Cadastre pelo menos um e-mail para este site.", 400);

    // Grava antes de enviar: a chave (site, mês) barra o clique duplo.
    const trava = await admin.from("report_sends").insert({ site_id: siteId, month: mes.id, recipients: emails });
    if (trava.error) {
      return trava.error.code === "23505" ? erro("Este relatório já foi enviado.", 409) : erro(trava.error.message, 500);
    }
    try {
      // Um e-mail por destinatário: um cliente não vê o endereço do outro.
      for (const to of emails) await enviarEmail({ to, ...email });
    } catch (err) {
      await admin.from("report_sends").delete().eq("site_id", siteId).eq("month", mes.id);
      console.error("[relatorio] envio", err);
      return erro("O e-mail não saiu. Confira a caixa de envio (SMTP) e tente de novo.", 502);
    }
    return NextResponse.json({ para: emails });
  } catch (err) {
    return authErrorResponse(err);
  }
}
