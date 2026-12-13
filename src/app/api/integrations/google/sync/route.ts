import { NextRequest, NextResponse } from "next/server";
import { testAndSyncGoogleApis } from "@/lib/google-apis";
import { getIntegrationTasksForSite } from "@/lib/integrations";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
      syncData?: boolean;
    };
    const rawSiteId =
      body.siteId !== undefined && body.siteId !== null
        ? String(body.siteId)
        : request.nextUrl.searchParams.get("siteId");
    const siteId = await resolveAuthorizedSiteId(ctx, rawSiteId);
    const syncData = body.syncData !== false;

    const result = await testAndSyncGoogleApis(ctx.supabase, siteId, syncData);
    const refreshed = await getIntegrationTasksForSite(ctx.supabase, siteId);

    return NextResponse.json({
      ok: true,
      result,
      tasks: refreshed.tasks,
      summary: refreshed.summary,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
