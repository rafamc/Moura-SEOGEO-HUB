import { NextRequest, NextResponse } from "next/server";
import { applyClaudeImport, previewClaudeImport } from "@/lib/claude-bridge";
import { authErrorResponse, requireAuth } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as {
      payload?: unknown;
      dryRun?: boolean;
      filename?: string;
    };

    if (body.payload === undefined || body.payload === null || body.payload === "") {
      return NextResponse.json(
        {
          valid: false,
          errors: ["Nenhum payload JSON enviado para validação."],
        },
        { status: 400 }
      );
    }

    const isDryRun = body.dryRun !== false;
    if (isDryRun) {
      const preview = await previewClaudeImport(ctx.supabase, body.payload);
      return NextResponse.json(preview, { status: preview.valid ? 200 : 400 });
    }

    const filename =
      typeof body.filename === "string" && body.filename.trim().length > 0
        ? body.filename.trim()
        : "moura-ponte-retorno.json";

    const result = await applyClaudeImport(ctx.supabase, body.payload, filename);
    return NextResponse.json(result, { status: result.valid ? 200 : 400 });
  } catch (err) {
    return authErrorResponse(err);
  }
}
