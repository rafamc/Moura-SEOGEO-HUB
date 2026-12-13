import { NextRequest, NextResponse } from "next/server";
import { buildClaudeExportPayload, logBridgeActivity } from "@/lib/claude-bridge";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteParam = request.nextUrl.searchParams.get("siteId");
    const download = request.nextUrl.searchParams.get("download") === "1";
    const record = request.nextUrl.searchParams.get("record") === "1";

    const siteTarget: string | "all" =
      siteParam === "all" ? "all" : await resolveAuthorizedSiteId(ctx, siteParam);

    const payload = await buildClaudeExportPayload(ctx.supabase, { siteId: siteTarget });
    const dateStamp = payload.gerado_em.slice(0, 10);
    const filename = `seo-geo_${dateStamp}.json`;

    if (download || record) {
      const totalFindings = payload.sites.reduce((acc, s) => acc + s.achados.length, 0);
      const totalMetrics = payload.sites.reduce((acc, s) => acc + s.metricas.length, 0);
      await logBridgeActivity(ctx.supabase, "export", filename, payload, {
        scope: siteTarget,
        sitesCount: payload.sites.length,
        totalFindings,
        totalMetrics,
      });
    }

    const body = JSON.stringify(payload, null, 2);
    const headers: Record<string, string> = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Bridge-Filename": filename,
    };

    if (download) {
      headers["Content-Disposition"] = `attachment; filename="${filename}"`;
    }

    return new NextResponse(body, { status: 200, headers });
  } catch (err) {
    return authErrorResponse(err);
  }
}
