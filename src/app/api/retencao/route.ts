import { NextRequest, NextResponse } from "next/server";
import { normalizeDomain } from "@/lib/bridge-ids";
import { GOOGLE_DATA_TABLES, getRetention, type RetentionSite } from "@/lib/google-retention";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { authErrorResponse, requireAuth } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

type Admin = ReturnType<typeof createSupabaseAdminClient>;

async function loadSites(admin: Admin): Promise<RetentionSite[]> {
  const [sites, connections] = await Promise.all([
    admin.from("sites").select("id, name, domain, google_disconnected_at, google_data_purged_at").order("name"),
    admin.from("google_oauth_connections").select("site_id"),
  ]);
  if (sites.error) {
    throw new Error(
      sites.error.message.includes("google_")
        ? "Falta rodar a migração 0011 no Supabase."
        : sites.error.message
    );
  }
  // Sem saber quem está conectado, não dá para liberar exclusão nenhuma.
  if (connections.error) throw new Error(connections.error.message);

  const connected = new Set((connections.data || []).map((c) => c.site_id as string));
  return (sites.data || []).map((s) => {
    const disconnectedAt = (s.google_disconnected_at as string | null) ?? null;
    const purgedAt = (s.google_data_purged_at as string | null) ?? null;
    return {
      id: s.id as string,
      name: s.name as string,
      domain: normalizeDomain(s.domain as string),
      disconnectedAt,
      purgedAt,
      ...getRetention({ hasConnection: connected.has(s.id as string), disconnectedAt, purgedAt }),
    };
  });
}

export async function GET() {
  try {
    await requireAuth({ adminOnly: true });
    return NextResponse.json({ sites: await loadSites(createSupabaseAdminClient()) });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Apaga para sempre os números do Google de um site sem conexão. */
export async function POST(request: NextRequest) {
  try {
    await requireAuth({ adminOnly: true });
    const body = (await request.json().catch(() => ({}))) as { siteId?: string; confirmDomain?: string };

    const admin = createSupabaseAdminClient();
    const site = (await loadSites(admin)).find((s) => s.id === body.siteId);
    if (!site) return NextResponse.json({ error: "Site não encontrado." }, { status: 404 });
    if (site.state === "conectado") {
      return NextResponse.json({ error: "Este site ainda está conectado. Desconecte antes de apagar." }, { status: 409 });
    }
    if (!body.confirmDomain?.trim() || normalizeDomain(body.confirmDomain) !== site.domain) {
      return NextResponse.json({ error: "O domínio digitado não confere." }, { status: 400 });
    }

    let deleted = 0;
    for (const table of GOOGLE_DATA_TABLES) {
      // is_demo = false: dado de demonstração não veio do Google.
      const { error, count } = await admin
        .from(table)
        .delete({ count: "exact" })
        .eq("site_id", site.id)
        .eq("is_demo", false);
      // Parou no meio: não marca como apagado, e repetir é seguro.
      if (error) throw new Error(`Erro ao apagar ${table}: ${error.message}. Tente de novo.`);
      deleted += count ?? 0;
    }

    const { error } = await admin
      .from("sites")
      .update({ google_data_purged_at: new Date().toISOString(), google_disconnected_at: null })
      .eq("id", site.id);
    if (error) throw new Error(`Dados apagados, mas a data não foi registrada: ${error.message}`);

    return NextResponse.json({ deleted });
  } catch (err) {
    return authErrorResponse(err);
  }
}
