import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import type { EditorialPautaRecord, PostRecord, SiloRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

function parseJsonStringArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map(String);
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );

    const [siteRes, silosRes, postsRes, pautasRes] = await Promise.all([
      ctx.supabase.from("sites").select("*").eq("id", siteId).single(),
      ctx.supabase
        .from("silos")
        .select("*")
        .eq("site_id", siteId)
        .order("created_at", { ascending: true }),
      ctx.supabase
        .from("posts")
        .select("*")
        .eq("site_id", siteId)
        .eq("post_type", "post")
        .order("published_at", { ascending: false }),
      ctx.supabase.from("editorial_pautas").select("*").eq("site_id", siteId),
    ]);

    const rawSilos = (silosRes.data || []) as SiloRecord[];
    const rawPosts = (postsRes.data || []) as Array<Record<string, unknown>>;
    const rawPautas = (pautasRes.data || []) as EditorialPautaRecord[];

    const siloById = new Map<string, SiloRecord>(rawSilos.map((s) => [s.id, s]));
    const postCountBySilo = new Map<string, number>();
    const pautaCountBySilo = new Map<string, number>();

    for (const p of rawPosts) {
      const sid = p.silo_id as string | null;
      if (sid) postCountBySilo.set(sid, (postCountBySilo.get(sid) ?? 0) + 1);
    }
    for (const ep of rawPautas) {
      if (ep.silo_id && ep.status !== "publicada") {
        pautaCountBySilo.set(ep.silo_id, (pautaCountBySilo.get(ep.silo_id) ?? 0) + 1);
      }
    }

    const silos = rawSilos
      .map((s) => ({
        ...s,
        post_count: postCountBySilo.get(s.id) ?? 0,
        pauta_count: pautaCountBySilo.get(s.id) ?? 0,
      }))
      .sort((a, b) => {
        const rA = a.role === "trafego" ? 0 : 1;
        const rB = b.role === "trafego" ? 0 : 1;
        return rA - rB;
      });

    const posts: PostRecord[] = rawPosts.map((p) => {
      const sid = (p.silo_id as string | null) ?? null;
      const silo = sid ? siloById.get(sid) : null;
      return {
        id: String(p.id),
        site_id: String(p.site_id),
        wp_id: p.wp_id !== null && p.wp_id !== undefined ? Number(p.wp_id) : null,
        title: String(p.title),
        slug: String(p.slug),
        published_at: String(p.published_at),
        silo_id: sid,
        silo_name: silo?.name ?? null,
        silo_role: silo?.role ?? null,
        wp_categories: parseJsonStringArray(p.wp_categories),
        wp_tags: parseJsonStringArray(p.wp_tags),
        out_of_vocab: Boolean(p.out_of_vocab),
        status: String(p.status),
        synced_at: p.synced_at ? String(p.synced_at) : null,
      };
    });

    const pautas: EditorialPautaRecord[] = rawPautas
      .map((ep) => ({
        ...ep,
        silo_name: ep.silo_id ? siloById.get(ep.silo_id)?.name ?? null : null,
      }))
      .sort((a, b) => {
        const aNull = a.scheduled_date ? 0 : 1;
        const bNull = b.scheduled_date ? 0 : 1;
        if (aNull !== bNull) return aNull - bNull;
        if (a.scheduled_date && b.scheduled_date) {
          const dDiff = a.scheduled_date.localeCompare(b.scheduled_date);
          if (dDiff !== 0) return dDiff;
        }
        return (b.created_at || "").localeCompare(a.created_at || "");
      });

    return NextResponse.json({ site: siteRes.data, silos, posts, pautas });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as {
      siteId?: string;
      title: string;
      silo_id?: string | null;
      target_query?: string | null;
      scheduled_date?: string | null;
      status?: string;
      notes?: string | null;
    };

    if (!body.title || !body.title.trim()) {
      return NextResponse.json({ error: "Título da pauta é obrigatório." }, { status: 400 });
    }

    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);
    const scheduledDate =
      body.scheduled_date && body.scheduled_date.trim() ? body.scheduled_date.trim() : null;
    const status =
      body.status === "em_producao" || body.status === "publicada"
        ? body.status
        : scheduledDate
          ? "planejada"
          : "ideia";

    const { data, error } = await ctx.supabase
      .from("editorial_pautas")
      .insert({
        site_id: siteId,
        title: body.title.trim(),
        silo_id: body.silo_id || null,
        target_query: body.target_query?.trim() || null,
        status,
        scheduled_date: scheduledDate,
        notes: body.notes?.trim() || null,
      })
      .select("id")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, id: data.id });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as {
      kind: "pauta" | "post";
      id: string;
      silo_id?: string | null;
      status?: string;
      scheduled_date?: string | null;
      title?: string;
      target_query?: string | null;
      notes?: string | null;
    };

    if (!body.id) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    if (body.kind === "post") {
      const { error } = await ctx.supabase
        .from("posts")
        .update({ silo_id: body.silo_id ?? null })
        .eq("id", body.id);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true });
    }

    const { data: existing, error: fetchErr } = await ctx.supabase
      .from("editorial_pautas")
      .select("status, scheduled_date")
      .eq("id", body.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: "Pauta não encontrada." }, { status: 404 });
    }

    const nextDate =
      body.scheduled_date !== undefined
        ? body.scheduled_date && body.scheduled_date.trim()
          ? body.scheduled_date.trim()
          : null
        : existing.scheduled_date;

    let nextStatus = body.status ?? existing.status;
    if (
      body.scheduled_date !== undefined &&
      nextStatus !== "em_producao" &&
      nextStatus !== "publicada"
    ) {
      nextStatus = nextDate ? "planejada" : "ideia";
    }

    const patch: Record<string, unknown> = {
      status: nextStatus,
      scheduled_date: nextDate,
    };
    if (body.title !== undefined) patch.title = body.title;
    if (body.silo_id !== undefined) patch.silo_id = body.silo_id ?? null;
    if (body.target_query !== undefined) patch.target_query = body.target_query;
    if (body.notes !== undefined) patch.notes = body.notes;

    const { error } = await ctx.supabase
      .from("editorial_pautas")
      .update(patch)
      .eq("id", body.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const id = request.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID inválido." }, { status: 400 });

    const { error } = await ctx.supabase.from("editorial_pautas").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
