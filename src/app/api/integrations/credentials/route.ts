import { NextRequest, NextResponse } from "next/server";
import {
  getGoogleConnectionStatus,
  getSiteConnectionConfig,
  updateSiteConnectionConfig,
} from "@/lib/google-apis";
import {
  getIntegrationTasksForSite,
  runIntegrationChecksForSite,
} from "@/lib/integrations";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import { getSupabaseServiceRoleKey } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );

    const [googleOAuth, siteConfig] = await Promise.all([
      getGoogleConnectionStatus(siteId),
      getSiteConnectionConfig(ctx.supabase, siteId),
    ]);

    return NextResponse.json({ googleOAuth, siteConfig });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const body = (await request.json()) as {
      siteId?: string;
      ga4PropertyId?: string | null;
      ga4MeasurementId?: string | null;
      gscSiteUrl?: string | null;
      lookerEmbedUrl?: string | null;
    };

    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);

    // Clients may only update GA4 Property ID and GSC Site URL on their authorized site
    const allowedUpdates =
      ctx.role === "admin"
        ? {
            siteId,
            ga4PropertyId: body.ga4PropertyId,
            ga4MeasurementId: body.ga4MeasurementId,
            gscSiteUrl: body.gscSiteUrl,
            lookerEmbedUrl: body.lookerEmbedUrl,
          }
        : {
            siteId,
            ga4PropertyId: body.ga4PropertyId,
            gscSiteUrl: body.gscSiteUrl,
          };

    const hasSiteUpdates =
      allowedUpdates.ga4PropertyId !== undefined ||
      allowedUpdates.gscSiteUrl !== undefined ||
      (ctx.role === "admin" &&
        (allowedUpdates.ga4MeasurementId !== undefined ||
          allowedUpdates.lookerEmbedUrl !== undefined));

    // Admin writes directly via RLS; client writes allowed GA4/GSC fields on verified site via service role
    const writeClient =
      ctx.role === "admin"
        ? ctx.supabase
        : getSupabaseServiceRoleKey()
          ? createSupabaseAdminClient()
          : ctx.supabase;

    let siteConfig;
    try {
      siteConfig = hasSiteUpdates
        ? await updateSiteConnectionConfig(writeClient, allowedUpdates)
        : await getSiteConnectionConfig(ctx.supabase, siteId);
    } catch (validationErr) {
      const msg =
        validationErr instanceof Error ? validationErr.message : "Dados inválidos.";
      const status = /inválid|ausente|vazio|dígitos|começar com/i.test(msg) ? 400 : 500;
      return NextResponse.json({ error: msg }, { status });
    }

    // Escolha apagada (null): o "já funcionou" antigo não vale mais, senão o painel
    // continuaria mostrando o conector como conectado.
    const cleared = {
      ...(body.ga4PropertyId === null && { ga4_last_ok_at: null, ga4_last_error: null }),
      ...(body.gscSiteUrl === null && { gsc_last_ok_at: null, gsc_last_error: null }),
    };
    if (Object.keys(cleared).length > 0 && getSupabaseServiceRoleKey()) {
      await createSupabaseAdminClient()
        .from("google_oauth_connections")
        .update(cleared)
        .eq("site_id", siteId);
    }

    const googleOAuth = await getGoogleConnectionStatus(siteId);

    let tasksData = await getIntegrationTasksForSite(ctx.supabase, siteId);
    try {
      const checked = await runIntegrationChecksForSite(ctx.supabase, siteId);
      tasksData = { tasks: checked.tasks, summary: checked.summary };
    } catch {
      // Keep refreshed list even if external WP probe fails
    }

    return NextResponse.json({
      ok: true,
      googleOAuth,
      siteConfig,
      tasks: tasksData.tasks,
      summary: tasksData.summary,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
