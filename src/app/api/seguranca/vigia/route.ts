import { NextRequest, NextResponse } from "next/server";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

/** Situação do vigia diário de um site (admin). state = null: ainda não rodou. */
export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(ctx, request.nextUrl.searchParams.get("siteId"));
    const { data, error } = await ctx.supabase
      .from("security_watch")
      .select("last_run_at, down_since, last_error")
      .eq("site_id", siteId)
      .maybeSingle();
    if (error) {
      console.error(`[vigia] leitura: ${error.message}`);
      return NextResponse.json({ error: "Não foi possível ler o vigia." }, { status: 503 });
    }
    return NextResponse.json({ state: data ?? null });
  } catch (err) {
    return authErrorResponse(err);
  }
}
