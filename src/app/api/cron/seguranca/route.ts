import { createHash, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { rodarAlertas } from "@/lib/alerts-run";
import { limparLeadsAntigos, type ResultadoLimpeza } from "@/lib/leads-server";
import { avisarRelatorio } from "@/lib/relatorio-run";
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
  let limpeza: ResultadoLimpeza | null = null;
  try {
    const admin = createSupabaseAdminClient();
    // Primeiro a limpeza dos leads (12 meses): assim, uma falha do vigia não a impede. Ela nunca lança erro.
    limpeza = await limparLeadsAntigos(admin);
    // Alertas primeiro, para os avisos saírem no mesmo e-mail. Se falharem, o vigia segue.
    const alerts = await rodarAlertas(admin).catch((err) => {
      console.error("[alertas]", err);
      return null;
    });
    const summary = await runSecurityWatch(admin, {
      ...defaultWatchDeps,
      sendReport: sendWatchEmail,
    });
    // Do dia 5 em diante: avisa só o admin. Nada vai para cliente por aqui.
    const relatorio = await avisarRelatorio(admin).catch((err) => {
      console.error("[relatorio]", err);
      return null;
    });
    const ok = summary.failed === 0 && summary.pluginsFailed === 0 && !summary.emailError && alerts !== null && relatorio !== null && limpeza.estado !== "erro";
    return NextResponse.json({ ok, ...summary, alerts, relatorio, limpeza }, { status: ok ? 200 : 500 });
  } catch (err) {
    console.error("[vigia]", err);
    return NextResponse.json({ error: "O vigia falhou. Veja o log do servidor.", limpeza }, { status: 500 });
  } finally {
    running = false;
  }
}
