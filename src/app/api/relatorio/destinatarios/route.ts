import { NextRequest, NextResponse } from "next/server";
import { mesDoRelatorio } from "@/lib/relatorio";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

const MAX_PESSOAS = 10;
const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/i;
const erro = (mensagem: string, status: number) => NextResponse.json({ error: mensagem }, { status });

/** Todos os sites ativos, quem recebe em cada um e se o mês já saiu. */
export async function GET() {
  try {
    await requireAuth({ adminOnly: true });
    const admin = createSupabaseAdminClient();
    const mes = mesDoRelatorio();
    const [sites, destinos, envios] = await Promise.all([
      admin.from("sites").select("id, name, domain").eq("is_active", true).order("name"),
      admin.from("report_recipients").select("*"),
      admin.from("report_sends").select("site_id, sent_at").eq("month", mes.id),
    ]);
    const falha = sites.error || destinos.error || envios.error;
    if (falha) return erro(falha.code === "PGRST205" ? "Falta rodar a migration 0015 no Supabase." : falha.message, 500);

    return NextResponse.json({
      mes: mes.nome,
      sites: (sites.data ?? []).map((s) => {
        const d = (destinos.data ?? []).find((x) => x.site_id === s.id);
        const nomes = (d?.names ?? {}) as Record<string, string>;
        return {
          id: s.id,
          name: s.name,
          domain: s.domain,
          pessoas: ((d?.emails ?? []) as string[]).map((email) => ({ nome: nomes[email] ?? "", email })),
          enviadoEm: (envios.data ?? []).find((e) => e.site_id === s.id)?.sent_at ?? null,
        };
      }),
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Grava a lista inteira de um site (incluir, editar e remover passam por aqui). */
export async function PUT(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json().catch(() => ({}))) as { siteId?: string; pessoas?: unknown };
    if (!body.siteId) return erro("Informe o site.", 400);
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId);
    if (!Array.isArray(body.pessoas)) return erro("Envie a lista de pessoas.", 400);

    const nomes: Record<string, string> = {};
    const emails: string[] = [];
    for (const p of body.pessoas as Array<{ nome?: unknown; email?: unknown }>) {
      const email = String(p?.email ?? "").trim().toLowerCase();
      if (!EMAIL.test(email)) return erro(`E-mail inválido: ${email || "(vazio)"}`, 400);
      if (emails.includes(email)) return erro(`${email} já está na lista.`, 400);
      emails.push(email);
      const nome = String(p?.nome ?? "").trim().slice(0, 80);
      if (nome) nomes[email] = nome;
    }
    if (emails.length > MAX_PESSOAS) return erro(`No máximo ${MAX_PESSOAS} pessoas por site.`, 400);

    const { error } = await createSupabaseAdminClient()
      .from("report_recipients")
      .upsert({ site_id: siteId, emails, names: nomes, updated_at: new Date().toISOString() }, { onConflict: "site_id" });
    if (error) {
      return erro(error.code === "PGRST204" ? "Falta rodar a migration 0016 no Supabase." : error.message, 500);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
