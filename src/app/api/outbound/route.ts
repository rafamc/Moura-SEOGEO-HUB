import { NextRequest, NextResponse } from "next/server";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import type { OutboundLeadRecord, OutboundStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const ALLOWED_STATUSES = new Set<OutboundStatus>([
  "Mapeado",
  "Diagnóstico Enviado",
  "Em Negociação",
  "Fechado",
  "Pausado",
]);

const STATUS_ORDER: Record<string, number> = {
  "Em Negociação": 0,
  "Diagnóstico Enviado": 1,
  Mapeado: 2,
  Pausado: 3,
  Fechado: 4,
};

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );

    const [siteRes, leadsRes] = await Promise.all([
      ctx.supabase.from("sites").select("*").eq("id", siteId).single(),
      ctx.supabase.from("outbound_leads").select("*").eq("site_id", siteId),
    ]);

    const leads = ((leadsRes.data || []) as OutboundLeadRecord[]).sort((a, b) => {
      const sDiff = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
      if (sDiff !== 0) return sDiff;
      const aHasDate = a.next_step_date ? 0 : 1;
      const bHasDate = b.next_step_date ? 0 : 1;
      if (aHasDate !== bHasDate) return aHasDate - bHasDate;
      if (a.next_step_date && b.next_step_date) {
        const dDiff = a.next_step_date.localeCompare(b.next_step_date);
        if (dDiff !== 0) return dDiff;
      }
      return (b.created_at || "").localeCompare(a.created_at || "");
    });

    return NextResponse.json({ site: siteRes.data, leads });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as {
      siteId?: string;
      company_name: string;
      segment_channel: string;
      identified_pain: string;
      diagnostic_url?: string | null;
      diagnostic_markdown?: string | null;
      status?: OutboundStatus;
      next_step?: string | null;
      next_step_date?: string | null;
    };

    if (!body.company_name?.trim() || !body.identified_pain?.trim()) {
      return NextResponse.json(
        { error: "Empresa/Lead e Dor Identificada são obrigatórios." },
        { status: 400 }
      );
    }

    const siteId = await resolveAuthorizedSiteId(ctx, body.siteId ?? null);
    const status: OutboundStatus =
      body.status && ALLOWED_STATUSES.has(body.status) ? body.status : "Mapeado";
    const now = new Date().toISOString();

    const { data, error } = await ctx.supabase
      .from("outbound_leads")
      .insert({
        site_id: siteId,
        company_name: body.company_name.trim(),
        segment_channel: (body.segment_channel || "Prospecção Ativa").trim(),
        identified_pain: body.identified_pain.trim(),
        diagnostic_url: body.diagnostic_url?.trim() || null,
        diagnostic_markdown: body.diagnostic_markdown?.trim() || null,
        status,
        next_step: body.next_step?.trim() || null,
        next_step_date: body.next_step_date?.trim() || null,
        created_at: now,
        updated_at: now,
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
      id: string;
      company_name?: string;
      segment_channel?: string;
      identified_pain?: string;
      diagnostic_url?: string | null;
      diagnostic_markdown?: string | null;
      status?: OutboundStatus;
      next_step?: string | null;
      next_step_date?: string | null;
    };

    if (!body.id) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const { data: existing, error: fetchErr } = await ctx.supabase
      .from("outbound_leads")
      .select("*")
      .eq("id", body.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: "Lead não encontrado." }, { status: 404 });
    }

    const nextStatus =
      body.status && ALLOWED_STATUSES.has(body.status)
        ? body.status
        : (String(existing.status) as OutboundStatus);

    const { error } = await ctx.supabase
      .from("outbound_leads")
      .update({
        company_name:
          body.company_name !== undefined
            ? body.company_name.trim()
            : String(existing.company_name),
        segment_channel:
          body.segment_channel !== undefined
            ? body.segment_channel.trim()
            : String(existing.segment_channel),
        identified_pain:
          body.identified_pain !== undefined
            ? body.identified_pain.trim()
            : String(existing.identified_pain),
        diagnostic_url:
          body.diagnostic_url !== undefined
            ? body.diagnostic_url?.trim() || null
            : (existing.diagnostic_url as string | null),
        diagnostic_markdown:
          body.diagnostic_markdown !== undefined
            ? body.diagnostic_markdown?.trim() || null
            : (existing.diagnostic_markdown as string | null),
        status: nextStatus,
        next_step:
          body.next_step !== undefined
            ? body.next_step?.trim() || null
            : (existing.next_step as string | null),
        next_step_date:
          body.next_step_date !== undefined
            ? body.next_step_date?.trim() || null
            : (existing.next_step_date as string | null),
        updated_at: new Date().toISOString(),
      })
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

    const { error } = await ctx.supabase.from("outbound_leads").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
