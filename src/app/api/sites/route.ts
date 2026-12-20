import { NextRequest, NextResponse } from "next/server";
import type { BusinessVertical } from "@/lib/types";
import { isValidBusinessVertical } from "@/lib/verticals/registry";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const ctx = await requireAuth();
    const { data: sites, error } = await ctx.supabase
      .from("sites")
      .select("*")
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ sites: sites || [] });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as {
      siteId?: string;
      looker_embed_url?: string | null;
      brand_regex?: string;
      commercial_alarm_text?: string | null;
      ga4_checklist?: unknown;
      wp_rest_url?: string | null;
      sync_post_types?: string[];
      domain?: string;
      cadence_days?: string;
      business_vertical?: BusinessVertical;
    };

    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.looker_embed_url !== undefined) {
      updates.looker_embed_url = body.looker_embed_url ? body.looker_embed_url.trim() : null;
    }
    if (body.brand_regex !== undefined) {
      updates.brand_regex = body.brand_regex.trim();
    }
    if (body.commercial_alarm_text !== undefined) {
      updates.commercial_alarm_text = body.commercial_alarm_text
        ? body.commercial_alarm_text.trim()
        : null;
    }
    if (body.ga4_checklist !== undefined) {
      updates.ga4_checklist = Array.isArray(body.ga4_checklist) ? body.ga4_checklist : [];
    }
    if (body.wp_rest_url !== undefined) {
      updates.wp_rest_url = body.wp_rest_url ? body.wp_rest_url.trim() : null;
    }
    if (body.sync_post_types !== undefined) {
      // slugs de post type do WP: minúsculas, números, _ e -. "post" sempre fica na lista.
      const clean = Array.isArray(body.sync_post_types)
        ? body.sync_post_types.filter((t) => typeof t === "string" && /^[a-z0-9_-]{1,40}$/.test(t))
        : [];
      updates.sync_post_types = Array.from(new Set(["post", ...clean]));
    }
    if (body.domain !== undefined) {
      // domain é obrigatório no site: só aceita URL http(s) válida, sem barra final
      const raw = String(body.domain).trim().replace(/\/+$/, "");
      let parsed: URL | null = null;
      try {
        parsed = new URL(raw);
      } catch {
        parsed = null;
      }
      if (!parsed || !/^https?:$/.test(parsed.protocol) || parsed.pathname !== "/") {
        return NextResponse.json(
          { error: "domain inválido: use algo como https://www.exemplo.com.br" },
          { status: 400 }
        );
      }
      updates.domain = raw;
    }
    if (body.cadence_days !== undefined) {
      updates.cadence_days = body.cadence_days.trim();
    }
    if (isValidBusinessVertical(body.business_vertical)) {
      updates.business_vertical = body.business_vertical;
    }

    const { data: updated, error } = await ctx.supabase
      .from("sites")
      .update(updates)
      .eq("id", siteId)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, site: updated });
  } catch (err) {
    return authErrorResponse(err);
  }
}
