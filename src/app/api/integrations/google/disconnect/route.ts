import { NextRequest, NextResponse } from "next/server";
import { disconnectGoogleOAuthConnection } from "@/lib/google-apis";
import { getIntegrationTasksForSite } from "@/lib/integrations";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    // Both admin and authorized client (for their own site_id) may disconnect their Google account
    const ctx = await requireAuth();
    const body = (await request.json().catch(() => ({}))) as { siteId?: string };
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      body.siteId ?? request.nextUrl.searchParams.get("siteId")
    );

    const googleOAuth = await disconnectGoogleOAuthConnection(siteId);
    const refreshed = await getIntegrationTasksForSite(ctx.supabase, siteId);

    return NextResponse.json({
      ok: true,
      googleOAuth,
      tasks: refreshed.tasks,
      summary: refreshed.summary,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
