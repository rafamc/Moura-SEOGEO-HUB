import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import { fetchWpPostTypes } from "@/lib/wp-sync";

export const dynamic = "force-dynamic";

/**
 * Lista os post types que o WordPress do site expõe na REST API
 * (equivalente a get_post_types() — só os que têm show_in_rest).
 */
export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );

    const { data: site } = await ctx.supabase
      .from("sites")
      .select("wp_rest_url")
      .eq("id", siteId)
      .maybeSingle();

    if (!site?.wp_rest_url) {
      return NextResponse.json(
        { error: "Configure o WP REST Endpoint do site antes de detectar post types." },
        { status: 400 }
      );
    }

    const types = await fetchWpPostTypes(String(site.wp_rest_url));
    return NextResponse.json({ types });
  } catch (err) {
    return authErrorResponse(err);
  }
}
