import { NextRequest, NextResponse } from "next/server";
import { getDashboardPayload } from "@/lib/dashboard";
import { getGoogleConnectionStatus, getSiteConnectionConfig } from "@/lib/google-apis";
import {
  getConnectorHealth,
  getGoogleExpiry,
  type ConnectorHealth,
  type GoogleExpiry,
} from "@/lib/connector-health";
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
    const [payload, health] = await Promise.all([
      getDashboardPayload(ctx.supabase, siteId),
      loadConnectorHealth(ctx.supabase, siteId),
    ]);
    return NextResponse.json({
      ...payload,
      connectorHealth: health?.connectorHealth ?? null,
      googleExpiry: health?.googleExpiry ?? null,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Saúde dos conectores; se falhar, o painel segue sem selo (nunca derruba a tela). */
async function loadConnectorHealth(
  supabase: Parameters<typeof getSiteConnectionConfig>[0],
  siteId: string
): Promise<{ connectorHealth: ConnectorHealth[]; googleExpiry: GoogleExpiry | null } | null> {
  try {
    const [oauth, config] = await Promise.all([
      getGoogleConnectionStatus(siteId),
      getSiteConnectionConfig(supabase, siteId),
    ]);
    return {
      connectorHealth: getConnectorHealth(oauth, config),
      googleExpiry: getGoogleExpiry(oauth),
    };
  } catch {
    return null;
  }
}
