import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import { getVerticalDefinition } from "@/lib/verticals/registry";

export const dynamic = "force-dynamic";

interface SiloInput {
  name?: string;
  slug?: string;
  role?: string;
  hub_url?: string | null;
  schema_rule?: string | null;
  description?: string | null;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " e ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function cleanSilo(input: SiloInput): { ok: true; row: Record<string, unknown> } | { ok: false; error: string } {
  const name = (input.name ?? "").trim();
  if (!name) return { ok: false, error: "Nome do silo é obrigatório." };
  const slug = slugify((input.slug ?? "").trim() || name);
  if (!slug) return { ok: false, error: "Slug inválido." };
  const role = input.role === "autoridade" ? "autoridade" : input.role === "trafego" ? "trafego" : null;
  if (!role) return { ok: false, error: "Papel do silo deve ser Tráfego ou Autoridade." };
  const hub = (input.hub_url ?? "").trim();
  return {
    ok: true,
    row: {
      name,
      slug,
      role,
      hub_url: hub || null,
      schema_rule: (input.schema_rule ?? "").trim() || null,
      description: (input.description ?? "").trim() || null,
    },
  };
}

/**
 * Vocabulário controlado = categorias do WordPress que espelham os silos do site.
 * Recria a linha do silo em controlled_taxonomy (nome/slug podem ter mudado).
 */
async function syncTaxonomyForSilos(
  supabase: SupabaseClient,
  siteId: string,
  silos: Array<{ id: string; name: string; slug: string }>
) {
  if (silos.length === 0) return;
  await supabase
    .from("controlled_taxonomy")
    .delete()
    .eq("site_id", siteId)
    .eq("type", "category")
    .in(
      "silo_id",
      silos.map((s) => s.id)
    );
  await supabase.from("controlled_taxonomy").upsert(
    silos.map((s) => ({ site_id: siteId, type: "category", name: s.name, slug: s.slug, silo_id: s.id })),
    { onConflict: "site_id,type,slug" }
  );
}

/**
 * POST /api/silos
 *  - { siteId, action: "seed_defaults" } → cria os silos padrão da vertical do site
 *    (só os que ainda não existem pelo slug).
 *  - { siteId, silo: {...} } → cria um silo.
 */
export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as { siteId?: string; action?: string; silo?: SiloInput };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);

    if (body.action === "seed_defaults") {
      const [{ data: site }, { data: existing }] = await Promise.all([
        ctx.supabase.from("sites").select("business_vertical").eq("id", siteId).single(),
        ctx.supabase.from("silos").select("slug").eq("site_id", siteId),
      ]);
      const vertical = getVerticalDefinition((site?.business_vertical as string | null) ?? null);
      const have = new Set((existing ?? []).map((s) => s.slug as string));
      const toInsert = vertical.defaultSilos
        .filter((s) => !have.has(s.slug))
        .map((s) => ({
          site_id: siteId,
          name: s.name,
          slug: s.slug,
          role: s.role,
          hub_url: s.hub_url,
          schema_rule: s.schema_rule,
          description: s.description,
        }));
      if (toInsert.length === 0) {
        return NextResponse.json({ ok: true, created: 0, vertical: vertical.label });
      }
      const { data: inserted, error } = await ctx.supabase
        .from("silos")
        .insert(toInsert)
        .select("id, name, slug");
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      await syncTaxonomyForSilos(ctx.supabase, siteId, inserted ?? []);
      return NextResponse.json({ ok: true, created: inserted?.length ?? 0, vertical: vertical.label });
    }

    const parsed = cleanSilo(body.silo ?? {});
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

    const { data, error } = await ctx.supabase
      .from("silos")
      .insert({ ...parsed.row, site_id: siteId })
      .select("id, name, slug")
      .single();
    if (error) {
      const dup = error.code === "23505";
      return NextResponse.json(
        { error: dup ? "Já existe um silo com esse slug neste site." : error.message },
        { status: dup ? 409 : 500 }
      );
    }
    await syncTaxonomyForSilos(ctx.supabase, siteId, [data]);
    return NextResponse.json({ ok: true, id: data.id });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** PATCH /api/silos — { siteId, id, silo: {...} } edita um silo do site ativo. */
export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as { siteId?: string; id?: string; silo?: SiloInput };
    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);
    if (!body.id) return NextResponse.json({ error: "ID do silo inválido." }, { status: 400 });

    const parsed = cleanSilo(body.silo ?? {});
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

    const { data, error } = await ctx.supabase
      .from("silos")
      .update(parsed.row)
      .eq("id", body.id)
      .eq("site_id", siteId)
      .select("id, name, slug")
      .maybeSingle();
    if (error) {
      const dup = error.code === "23505";
      return NextResponse.json(
        { error: dup ? "Já existe um silo com esse slug neste site." : error.message },
        { status: dup ? 409 : 500 }
      );
    }
    if (!data) return NextResponse.json({ error: "Silo não encontrado neste site." }, { status: 404 });
    await syncTaxonomyForSilos(ctx.supabase, siteId, [data]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}

/** DELETE /api/silos?siteId=…&id=… — posts e pautas do silo ficam "sem silo" (FK SET NULL). */
export async function DELETE(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(ctx, request.nextUrl.searchParams.get("siteId"));
    const id = request.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID do silo inválido." }, { status: 400 });

    await ctx.supabase.from("controlled_taxonomy").delete().eq("site_id", siteId).eq("silo_id", id);
    const { error } = await ctx.supabase.from("silos").delete().eq("id", id).eq("site_id", siteId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
