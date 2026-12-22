import { NextRequest, NextResponse } from "next/server";
import { runSecurityRefresh } from "@/lib/auditor";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

/** Roda só a verificação básica de segurança do site (admin). */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json().catch(() => ({}))) as { siteId?: string };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);
    const result = await runSecurityRefresh(ctx.supabase, siteId);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return authErrorResponse(err);
  }
}
