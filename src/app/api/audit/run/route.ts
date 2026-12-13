import { NextRequest, NextResponse } from "next/server";
import { runLiveAudit } from "@/lib/auditor";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
      targetUrl?: string;
    };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);
    const result = await runLiveAudit(ctx.supabase, siteId, body.targetUrl);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return authErrorResponse(err);
  }
}
