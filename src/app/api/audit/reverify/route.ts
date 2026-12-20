import { NextRequest, NextResponse } from "next/server";
import { reverifyFinding } from "@/lib/auditor";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json().catch(() => ({}))) as { id?: string };
    if (!body.id) return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    // Primeiro confirma que o admin tem acesso ao site dono do achado; só então testa.
    const { data: owner } = await ctx.supabase
      .from("audit_findings")
      .select("site_id")
      .eq("id", body.id)
      .maybeSingle();
    if (!owner) return NextResponse.json({ error: "Achado não encontrado." }, { status: 404 });
    await resolveAuthorizedSiteId(ctx, (owner as { site_id: string }).site_id);
    const result = await reverifyFinding(ctx.supabase, body.id);
    return NextResponse.json({ ok: true, result: result.result, message: result.message });
  } catch (err) {
    return authErrorResponse(err);
  }
}
