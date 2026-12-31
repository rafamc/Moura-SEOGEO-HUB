import { NextRequest, NextResponse } from "next/server";
import { resumirLeitura } from "@/lib/leitura";
import { lerLeitura } from "@/lib/leitura-server";
import { ErroRobos } from "@/lib/robos-ia-server";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(ctx, request.nextUrl.searchParams.get("siteId"));
    const [somas, conector] = await Promise.all([
      lerLeitura(ctx.supabase, siteId),
      ctx.supabase.from("site_connectors").select("connector_version, revoked_at").eq("site_id", siteId).maybeSingle(),
    ]);
    const versao = conector.data && !conector.data.revoked_at ? conector.data.connector_version : null;
    return NextResponse.json({ paginas: resumirLeitura(somas), ultimo: somas.ultimo, versaoConector: versao ?? null });
  } catch (err) {
    if (err instanceof ErroRobos) return NextResponse.json({ error: err.message }, { status: err.status });
    return authErrorResponse(err);
  }
}
