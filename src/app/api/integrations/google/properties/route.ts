import { NextRequest, NextResponse } from "next/server";
import { listGooglePropertiesForSite } from "@/lib/google-apis";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    // Both admin and authorized client may discover properties from their connected Google account
    const ctx = await requireAuth();
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );

    const result = await listGooglePropertiesForSite(siteId);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return authErrorResponse(err);
  }
}
