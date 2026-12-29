import { NextRequest, NextResponse } from "next/server";
import { readDismissedSiteIds, SETUP_DISMISSED_KEY } from "@/lib/setup";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

/** Sites de que o usuário logado já saiu do setup. */
export async function GET() {
  try {
    const ctx = await requireAuth();
    const { data } = await ctx.supabase.auth.getUser();
    return NextResponse.json({ dismissedSiteIds: readDismissedSiteIds(data.user?.user_metadata) });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Marca "já saí do setup" para um site (grava no próprio login, sem migration). */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const body = (await request.json()) as { siteId?: string };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);

    const { data } = await ctx.supabase.auth.getUser();
    const current = readDismissedSiteIds(data.user?.user_metadata);
    if (!current.includes(siteId)) {
      const { error } = await ctx.supabase.auth.updateUser({
        data: { [SETUP_DISMISSED_KEY]: [...current, siteId] },
      });
      if (error) {
        return NextResponse.json({ error: "Não foi possível salvar." }, { status: 500 });
      }
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
