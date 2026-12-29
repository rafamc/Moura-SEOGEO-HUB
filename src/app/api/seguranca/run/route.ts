import { NextRequest, NextResponse } from "next/server";
import { runSecurityRefresh } from "@/lib/auditor";
import { runPluginCheck } from "@/lib/plugin-check";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

/** Roda a verificação básica de segurança e compara a lista de plugins, se houver (admin). */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json().catch(() => ({}))) as { siteId?: string };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);
    // Uma não derruba a outra: sem a base de falhas, a verificação do site continua valendo.
    const [result, plugins] = await Promise.all([
      runSecurityRefresh(ctx.supabase, siteId),
      Promise.resolve()
        .then(() => runPluginCheck(createSupabaseAdminClient(), siteId))
        .catch((err: unknown) => {
          console.error(`[conector] comparação: ${err instanceof Error ? err.message : "erro"}`);
          return null;
        }),
    ]);
    return NextResponse.json({ ok: true, ...result, plugins });
  } catch (err) {
    return authErrorResponse(err);
  }
}
