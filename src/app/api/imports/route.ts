import { NextRequest, NextResponse } from "next/server";
import { importCsvForSite, type CsvImportType } from "@/lib/csv-importers";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES = new Set<CsvImportType>([
  "gsc_dates",
  "gsc_pages",
  "gsc_queries",
  "gsc_search_appearance",
  "ga4_contacts",
  "ga4_ai_sessions",
]);

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const siteId = await resolveAuthorizedSiteId(
      ctx,
      request.nextUrl.searchParams.get("siteId")
    );
    const { data: logs, error } = await ctx.supabase
      .from("import_logs")
      .select("*")
      .eq("site_id", siteId)
      .order("imported_at", { ascending: false })
      .limit(30);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ logs: logs || [] });
  } catch (err) {
    return authErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });
    const contentType = request.headers.get("content-type") || "";
    let siteIdParam: string | null = null;
    let sourceType: CsvImportType = "gsc_pages";
    let periodLabel: "current" | "previous" = "current";
    let filename = "importacao.csv";
    let csvText = "";

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      siteIdParam = form.get("siteId") ? String(form.get("siteId")) : null;
      sourceType = String(form.get("sourceType") || "gsc_pages") as CsvImportType;
      periodLabel = form.get("periodLabel") === "previous" ? "previous" : "current";
      const file = form.get("file");
      if (file instanceof File) {
        filename = file.name;
        csvText = await file.text();
      } else if (form.get("csvText")) {
        csvText = String(form.get("csvText"));
      }
    } else {
      const body = (await request.json()) as {
        siteId?: string;
        sourceType: CsvImportType;
        periodLabel?: "current" | "previous";
        filename?: string;
        csvText: string;
      };
      siteIdParam = body.siteId ? String(body.siteId) : null;
      sourceType = body.sourceType;
      periodLabel = body.periodLabel === "previous" ? "previous" : "current";
      filename = body.filename || "importacao.csv";
      csvText = body.csvText || "";
    }

    if (!ALLOWED_TYPES.has(sourceType)) {
      return NextResponse.json(
        { error: `Tipo de importação inválido: ${sourceType}` },
        { status: 400 }
      );
    }
    if (!csvText.trim()) {
      return NextResponse.json(
        { error: "Envie um arquivo CSV ou cole o conteúdo CSV." },
        { status: 400 }
      );
    }

    const siteId = await resolveAuthorizedSiteId(ctx, siteIdParam);
    const summary = await importCsvForSite(ctx.supabase, {
      siteId,
      sourceType,
      periodLabel,
      filename,
      csvText,
    });

    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    return authErrorResponse(err);
  }
}
