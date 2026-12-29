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
      skip?: unknown;
    };
    const rawSiteId =
      body.siteId !== undefined && body.siteId !== null
        ? String(body.siteId)
        : request.nextUrl.searchParams.get("siteId");
    const siteId = await resolveAuthorizedSiteId(ctx, rawSiteId);
    const syncData = Boolean(body.syncData);

    const skip = Array.isArray(body.skip)
      ? body.skip.filter((v): v is "ga4" | "gsc" => v === "ga4" || v === "gsc")
      : [];

    const result = await testAndSyncGoogleApis(ctx.supabase, siteId, syncData, skip);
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
