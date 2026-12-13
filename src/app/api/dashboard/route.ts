import { NextRequest, NextResponse } from "next/server";
import { getDashboardPayload } from "@/lib/dashboard";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );
    const payload = await getDashboardPayload(ctx.supabase, siteId);
    return NextResponse.json(payload);
  } catch (err) {
    return authErrorResponse(err);
  }
}
