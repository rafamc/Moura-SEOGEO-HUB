import { NextRequest, NextResponse } from "next/server";
import { getBridgeState, updateClaudeActionStatus } from "@/lib/claude-bridge";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import type { ClaudeActionStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteParam = request.nextUrl.searchParams.get("siteId");
    const siteTarget: string | "all" =
      !siteParam || siteParam === "all"
        ? "all"
        : await resolveAuthorizedSiteId(ctx, siteParam);

    const state = await getBridgeState(ctx.supabase, siteTarget);
    return NextResponse.json(state);
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as {
      id?: string;
      status?: ClaudeActionStatus;
    };

    if (
      !body.id ||
      typeof body.id !== "string" ||
      !body.status ||
      !["aberta", "em_andamento", "concluida"].includes(body.status)
    ) {
      return NextResponse.json(
        {
          error:
            "Parâmetros inválidos. Informe id e status (aberta | em_andamento | concluida).",
        },
        { status: 400 }
      );
    }

    const updated = await updateClaudeActionStatus(ctx.supabase, body.id, body.status);
    if (!updated) {
      return NextResponse.json({ error: "Ação não encontrada." }, { status: 404 });
    }

    return NextResponse.json({ ok: true, action: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
