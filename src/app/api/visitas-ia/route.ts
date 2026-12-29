import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import { montarVisitasIa, type LinhaIa } from "@/lib/ai-pages";
import { getGoogleConnectionStatus, getSiteConnectionConfig } from "@/lib/google-apis";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );

    // Só dado real: esta tela é mostrada ao cliente.
    const buscar = (colunas: string) =>
      ctx.supabase
        .from("ga4_ai_sessions")
        .select(colunas)
        .eq("site_id", siteId)
        .eq("period_label", "current")
        .eq("is_demo", false);

    let [sessoesRes, postsRes] = await Promise.all([
      buscar("source_name, sessions, contact_events, landing_page"),
      ctx.supabase.from("posts").select("slug, title").eq("site_id", siteId),
    ]);
    // 42703 = a coluna landing_page ainda não existe (migration 0012).
    if (sessoesRes.error?.code === "42703") {
      sessoesRes = await buscar("source_name, sessions, contact_events");
    }
    if (sessoesRes.error) throw new Error(sessoesRes.error.message);

    const linhas = (sessoesRes.data ?? []) as unknown as LinhaIa[];
    const titulos = new Map(
      ((postsRes.data ?? []) as Array<{ slug: string; title: string }>).map((p) => [p.slug, p.title])
    );

    let ga4Conectado = true;
    if (linhas.length === 0) {
      const [google, config] = await Promise.all([
        getGoogleConnectionStatus(siteId),
        getSiteConnectionConfig(ctx.supabase, siteId),
      ]);
      ga4Conectado = google.connected && /^\d{6,12}$/.test(config.ga4PropertyId ?? "");
    }

    return NextResponse.json({ visitas: montarVisitasIa(linhas, titulos), ga4Conectado });
  } catch (err) {
    return authErrorResponse(err);
  }
}
