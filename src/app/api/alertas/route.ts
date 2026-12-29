import { NextResponse } from "next/server";
import { avaliar, type Abertos } from "@/lib/alerts";
import { carregarEntradas } from "@/lib/alerts-run";
import { normalizeDomain } from "@/lib/bridge-ids";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { authErrorResponse, requireAuth } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

/** Situação dos alertas de todos os sites (admin). Só lê: não envia e-mail nem grava nada. */
export async function GET() {
  try {
    await requireAuth({ adminOnly: true });
    const admin = createSupabaseAdminClient();
    const [sites, memoria] = await Promise.all([
      carregarEntradas(admin),
      admin.from("security_watch").select("site_id, alerts"),
    ]);
    // Sem a migration 0013 a tela funciona; só o aviso por e-mail fica parado.
    const porSite = new Map((memoria.data || []).map((r) => [r.site_id as string, r.alerts as Abertos]));
    return NextResponse.json({
      emailPronto: !memoria.error,
      sites: sites.map((s) => ({
        id: s.id,
        name: s.name,
        domain: normalizeDomain(s.domain),
        leituras: avaliar(s.entrada, porSite.get(s.id) ?? {}).leituras,
      })),
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
