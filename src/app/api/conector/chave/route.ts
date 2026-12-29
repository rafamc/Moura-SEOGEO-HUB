import { NextRequest, NextResponse } from "next/server";
import { generateConnectorKey, hashConnectorKey, type InventoryItem } from "@/lib/connector";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { authErrorResponse, requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Confirma o admin e o site antes de qualquer leitura ou gravação. */
async function authorize(rawSiteId: unknown) {
  const ctx = await requireAuth({ adminOnly: true });
  const siteId = await resolveAuthorizedSiteId(ctx, typeof rawSiteId === "string" ? rawSiteId : null);
  return { ctx, siteId };
}

const readSiteId = async (request: NextRequest) =>
  ((await request.json().catch(() => null)) as { siteId?: unknown } | null)?.siteId;

const unavailable = (action: string, message: string) => {
  console.error(`[conector] ${action}: ${message}`);
  return NextResponse.json({ error: "Não foi possível acessar o conector." }, { status: 503 });
};

/** Situação do conector (admin). connector = null: nenhuma chave criada ainda. */
export async function GET(request: NextRequest) {
  try {
    const { ctx, siteId } = await authorize(request.nextUrl.searchParams.get("siteId"));
    const [connector, inventory] = await Promise.all([
      ctx.supabase
        .from("site_connectors")
        .select("created_at, revoked_at, last_received_at, connector_version")
        .eq("site_id", siteId)
        .maybeSingle(),
      ctx.supabase.from("site_inventory").select("received_at, wp_version, items").eq("site_id", siteId).maybeSingle(),
    ]);
    const error = connector.error || inventory.error;
    if (error) return unavailable("leitura", error.message);
    const items = (inventory.data?.items ?? []) as InventoryItem[];
    return NextResponse.json({
      connector: connector.data ?? null,
      inventory: inventory.data
        ? {
            received_at: inventory.data.received_at,
            wp_version: inventory.data.wp_version,
            plugins: items.filter((i) => i.type === "plugin").length,
            themes: items.filter((i) => i.type === "theme").length,
          }
        : null,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Gera a chave e a mostra uma única vez. A anterior para de funcionar na hora. */
export async function POST(request: NextRequest) {
  try {
    const { siteId } = await authorize(await readSiteId(request));
    const key = generateConnectorKey();
    const { error } = await createSupabaseAdminClient().from("site_connectors").upsert(
      {
        site_id: siteId,
        key_hash: hashConnectorKey(key),
        created_at: new Date().toISOString(),
        revoked_at: null,
        last_received_at: null,
      },
      { onConflict: "site_id" }
    );
    if (error) return unavailable("gerar chave", error.message);
    return NextResponse.json({ key }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** Revoga a chave. A última lista e os alertas continuam como estavam. */
export async function DELETE(request: NextRequest) {
  try {
    const { siteId } = await authorize(await readSiteId(request));
    const { error } = await createSupabaseAdminClient()
      .from("site_connectors")
      .update({ revoked_at: new Date().toISOString() })
      .eq("site_id", siteId)
      .is("revoked_at", null);
    if (error) return unavailable("revogar", error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
