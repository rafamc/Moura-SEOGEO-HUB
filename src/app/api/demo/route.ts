import { NextRequest, NextResponse } from "next/server";
import { clearDemoDataset, loadDemoDataset } from "@/lib/demo-dataset";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as { siteId?: string; action?: "load" | "clear" };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);

    if (body.action === "clear") {
      await clearDemoDataset(ctx.supabase, siteId);
      return NextResponse.json({
        ok: true,
        action: "clear",
        message: "Dados de demonstração removidos.",
      });
    }

    const res = await loadDemoDataset(ctx.supabase, siteId);
    return NextResponse.json({
      ok: true,
      action: "load",
      rowsInserted: res.rowsInserted,
      message: `Dataset fictício de demonstração carregado (${res.rowsInserted} registros).`,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
