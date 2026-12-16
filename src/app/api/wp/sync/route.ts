import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import { syncWordPressSite } from "@/lib/wp-sync";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
      reassignSilos?: boolean;
    };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);
    const result = await syncWordPressSite(ctx.supabase, siteId, {
      reassignSilos: body.reassignSilos === true,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return authErrorResponse(err);
  }
}
