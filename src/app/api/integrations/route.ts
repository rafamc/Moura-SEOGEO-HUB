import { NextRequest, NextResponse } from "next/server";
import {
  getIntegrationTasksForSite,
  updateIntegrationTaskStatus,
} from "@/lib/integrations";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import type { IntegrationStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_STATUSES: IntegrationStatus[] = ["aberta", "em_correcao", "resolvida"];

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );
    const data = await getIntegrationTasksForSite(ctx.supabase, siteId);
    return NextResponse.json(data);
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as { id?: string; status?: IntegrationStatus };
    if (!body.id || !body.status || !VALID_STATUSES.includes(body.status)) {
      return NextResponse.json(
        { error: "Parâmetros inválidos (id e status obrigatórios)." },
        { status: 400 }
      );
    }
    const updated = await updateIntegrationTaskStatus(ctx.supabase, body.id, body.status);
    if (!updated) {
      return NextResponse.json(
        { error: "Tarefa de integração não encontrada." },
        { status: 404 }
      );
    }
    const data = await getIntegrationTasksForSite(ctx.supabase, updated.site_id);
    return NextResponse.json({ ok: true, task: updated, ...data });
  } catch (err) {
    return authErrorResponse(err);
  }
}
