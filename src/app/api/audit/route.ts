import { NextRequest, NextResponse } from "next/server";
import { buildStableFindingId, normalizeDomain } from "@/lib/bridge-ids";
import { classifyFindingArea } from "@/lib/claude-bridge";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";
import type {
  AuditFindingRecord,
  AuditRunRecord,
  ClaudeEvaluationRecord,
  SiteRecord,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const STATUS_ORDER: Record<string, number> = {
  aberta: 0,
  em_correcao: 1,
  resolvida: 2,
};

const SEVERITY_ORDER: Record<string, number> = {
  critico: 0,
  alto: 1,
  medio: 2,
  baixo: 3,
};

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth();
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );

    const [siteRes, findingsRes, latestRunRes] = await Promise.all([
      ctx.supabase.from("sites").select("*").eq("id", siteId).single(),
      ctx.supabase.from("audit_findings").select("*").eq("site_id", siteId),
      ctx.supabase
        .from("audit_runs")
        .select("*")
        .eq("site_id", siteId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (siteRes.error || !siteRes.data) {
      return NextResponse.json({ error: "Site não encontrado." }, { status: 404 });
    }

    const site = siteRes.data as unknown as SiteRecord;
    const latestRun = (latestRunRes.data as unknown as AuditRunRecord | null) ?? null;

    const rawFindings = ((findingsRes.data || []) as AuditFindingRecord[]).sort((a, b) => {
      const stDiff = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
      if (stDiff !== 0) return stDiff;
      const sevDiff = (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9);
      if (sevDiff !== 0) return sevDiff;
      return (b.updated_at || "").localeCompare(a.updated_at || "");
    });

    // Only admin can read internal claude_evaluations; clients never receive them
    const evalByAchadoId = new Map<string, ClaudeEvaluationRecord>();
    if (ctx.role === "admin") {
      const { data: evals } = await ctx.supabase.from("claude_evaluations").select("*");
      for (const e of (evals || []) as ClaudeEvaluationRecord[]) {
        evalByAchadoId.set(e.achado_id, e);
      }
    }

    const dominio = normalizeDomain(site.domain || site.slug);
    const findings: AuditFindingRecord[] = rawFindings.map((f) => {
      const stableId = f.stable_id || buildStableFindingId(dominio, f.url, f.category, f.title);
      const area = f.area || classifyFindingArea(f.category, f.url, f.title);
      return {
        ...f,
        area,
        stable_id: stableId,
        claude_evaluation:
          ctx.role === "admin" ? evalByAchadoId.get(stableId) ?? null : null,
      };
    });

    return NextResponse.json({ site, latestRun, findings });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const body = (await request.json()) as {
      id: string;
      status: "aberta" | "em_correcao" | "resolvida";
    };
    if (!body.id || !["aberta", "em_correcao", "resolvida"].includes(body.status)) {
      return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
    }
    const { error } = await ctx.supabase
      .from("audit_findings")
      .update({ status: body.status, updated_at: new Date().toISOString() })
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
    const { error } = await ctx.supabase.from("audit_findings").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
