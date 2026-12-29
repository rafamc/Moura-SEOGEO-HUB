import { NextRequest, NextResponse } from "next/server";
import { readPluginSummary } from "@/lib/plugin-check";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Contagem da seção "Plugins e temas" (admin). Só lê o que já está guardado. */
export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(ctx, request.nextUrl.searchParams.get("siteId"));
    return NextResponse.json({ summary: await readPluginSummary(ctx.supabase, siteId) });
  } catch (err) {
    return authErrorResponse(err);
  }
}
