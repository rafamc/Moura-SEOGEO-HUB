import { NextRequest, NextResponse } from "next/server";
import { runIntegrationChecksForSite } from "@/lib/integrations";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    let rawSiteId: string | null = request.nextUrl.searchParams.get("siteId");
    try {
      const body = (await request.json()) as { siteId?: string };
      if (body?.siteId) {
        rawSiteId = String(body.siteId);
      }
    } catch {
      // Allow empty body when siteId is passed as query param
    }

    const siteId = await resolveAuthorizedSiteId(ctx, rawSiteId);
    const result = await runIntegrationChecksForSite(ctx.supabase, siteId);
    return NextResponse.json(result);
  } catch (err) {
    return authErrorResponse(err);
  }
}
