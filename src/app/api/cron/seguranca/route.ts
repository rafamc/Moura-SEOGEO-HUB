import { createHash, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { defaultWatchDeps, runSecurityWatch } from "@/lib/security-watch";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendWatchEmail } from "@/lib/watch-email";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MIN_SECRET_LENGTH = 32;
let running = false;

const digest = (v: string) => createHash("sha256").update(v).digest();

/**
 * Vigia diário: chamado pelo Cron Job da Hostinger, sem login.
 * A chave vai no cabeçalho (Authorization: Bearer), nunca na URL, que fica em logs.
 */
export async function POST(request: NextRequest) {
  const secret = (process.env.CRON_SECRET || "").trim();
  if (secret.length < MIN_SECRET_LENGTH) {
    return NextResponse.json({ error: "Vigia não configurado." }, { status: 503 });
  }
  const received = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!timingSafeEqual(digest(received), digest(secret))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  if (running) return NextResponse.json({ error: "O vigia já está rodando." }, { status: 409 });

  running = true;
  try {
    const summary = await runSecurityWatch(createSupabaseAdminClient(), {
      ...defaultWatchDeps,
      sendReport: sendWatchEmail,
    });
    const ok = summary.failed === 0 && !summary.emailError;
    return NextResponse.json({ ok, ...summary }, { status: ok ? 200 : 500 });
  } catch (err) {
    console.error("[vigia]", err);
    return NextResponse.json({ error: "O vigia falhou. Veja o log do servidor." }, { status: 500 });
  } finally {
    running = false;
  }
}
