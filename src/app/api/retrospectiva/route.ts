import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import type { DiaGsc } from "@/lib/marco-impact";
import { ANO, calcularRetrospectiva } from "@/lib/retrospectiva";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );

    // Só dado real: esta tela é mostrada ao cliente, então não há plano B com o demo.
    const [serieRes, marcosRes] = await Promise.all([
      ctx.supabase
        .from("gsc_daily_metrics")
        .select("*")
        .eq("site_id", siteId)
        .eq("is_demo", false)
        .order("metric_date", { ascending: true }),
      ctx.supabase
        .from("site_annotations")
        .select("id, event_date, title, category")
        .eq("site_id", siteId)
        // "coleta" é aviso de falha na medição, não um marco do projeto.
        .neq("category", "coleta")
        .gte("event_date", `${ANO}-01-01`)
        .lte("event_date", `${ANO}-12-31`)
        .order("event_date", { ascending: true }),
    ]);
    if (serieRes.error) throw new Error(serieRes.error.message);
    if (marcosRes.error) throw new Error(marcosRes.error.message);

    return NextResponse.json({
      retrospectiva: calcularRetrospectiva((serieRes.data ?? []) as DiaGsc[]),
      marcos: marcosRes.data ?? [],
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
