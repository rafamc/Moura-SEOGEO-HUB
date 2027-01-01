import { NextRequest, NextResponse } from "next/server";
import { runLiveAudit } from "@/lib/auditor";
import { ensureIntegrationTasksForSite } from "@/lib/integrations";
import { authErrorResponse, requireAuth } from "@/lib/supabase/auth";
import type {
  BusinessVertical,
  Ga4ChecklistItem,
  OnboardStepResult,
  SiteRecord,
} from "@/lib/types";
import {
  getVerticalDefinition,
  isValidBusinessVertical,
  VERTICAL_LIST,
} from "@/lib/verticals/registry";
import { syncWordPressSite } from "@/lib/wp-sync";

export const dynamic = "force-dynamic";

function normalizeDomainInput(raw: string): { domain: string; slug: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("Domínio / URL é obrigatório.");
  }
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    throw new Error("Informe um domínio ou URL válido (ex.: https://calibratec.net.br).");
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname.includes(".")) {
    throw new Error("Domínio inválido — inclua a extensão (ex.: .com.br, .net).");
  }
  const slug = hostname.replace(/^www\./, "");
  const domain = `${parsed.protocol}//${hostname}`;
  return { domain, slug };
}

function buildBrandRegex(brandTerms: string | undefined, clientName: string, slug: string): string {
  const escape = (s: string) =>
    s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*");
  if (brandTerms && brandTerms.trim().length > 0) {
    const parts = brandTerms
      .split(/[,|\n;]+/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map(escape);
    if (parts.length > 0) return parts.join("|");
  }
  const baseName = clientName.trim();
  const rootSlug = slug.split(".")[0] || "";
  const candidates = new Set<string>();
  if (baseName) candidates.add(escape(baseName));
  if (rootSlug && rootSlug.toLowerCase() !== baseName.toLowerCase()) {
    candidates.add(escape(rootSlug));
  }
  return Array.from(candidates).join("|");
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireAuth({ adminOnly: true });

    const body = (await request.json()) as {
      name: string;
      domain: string;
      siteType?: "cliente" | "proprio";
      businessVertical?: BusinessVertical;
      brandTerms?: string;
      ga4Id?: string;
      ga4PropertyId?: string;
      gscSiteUrl?: string;
      lookerEmbedUrl?: string;
      syncWp?: boolean;
      runAudit?: boolean;
      createDefaultSilos?: boolean;
    };

    const name = (body.name || "").trim();
    if (!name) {
      return NextResponse.json(
        { error: "Nome do cliente/projeto é obrigatório." },
        { status: 400 }
      );
    }

    if (!body.businessVertical || !isValidBusinessVertical(body.businessVertical)) {
      return NextResponse.json(
        {
          error:
            `Vertical de negócio é obrigatória (${VERTICAL_LIST.map((v) => v.id).join(", ")}).`,
        },
        { status: 400 }
      );
    }
    const businessVertical: BusinessVertical = body.businessVertical;
    const verticalDef = getVerticalDefinition(businessVertical);

    let domain: string;
    let slug: string;
    try {
      const normalized = normalizeDomainInput(body.domain || "");
      domain = normalized.domain;
      slug = normalized.slug;
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Domínio inválido." },
        { status: 400 }
      );
    }

    const siteType: "cliente" | "proprio" = body.siteType === "proprio" ? "proprio" : "cliente";

    const ga4Id = body.ga4Id?.trim() || null;
    const ga4PropertyId = body.ga4PropertyId?.trim() || null;
    if (ga4PropertyId && /^G-/i.test(ga4PropertyId)) {
      return NextResponse.json(
        {
          error: `O valor "${ga4PropertyId}" é um Measurement ID (G-...). Informe o Property ID numérico de ~9 dígitos (ou deixe em branco para configurar depois).`,
        },
        { status: 400 }
      );
    }
    if (ga4PropertyId && !/^\d{6,12}$/.test(ga4PropertyId)) {
      return NextResponse.json(
        { error: "GA4 Property ID deve conter apenas números (6 a 12 dígitos)." },
        { status: 400 }
      );
    }

    // Em branco = ninguém escolheu ainda (a leitura usa o domínio como padrão).
    const gscSiteUrl = body.gscSiteUrl?.trim() || null;
    const lookerEmbedUrl = body.lookerEmbedUrl?.trim() || null;
    const brandRegex = buildBrandRegex(body.brandTerms, name, slug);
    const wpRestUrl = `${domain}/wp-json/wp/v2`;

    const syncWp = body.syncWp !== false;
    const shouldAudit = body.runAudit !== false;
    const createDefaultSilos = body.createDefaultSilos !== false;

    const { data: existing } = await ctx.supabase
      .from("sites")
      .select("id, name")
      .eq("slug", slug)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        {
          error: `O domínio "${slug}" já está cadastrado (${existing.name}). Selecione-o no menu de sites.`,
        },
        { status: 409 }
      );
    }

    const steps: OnboardStepResult[] = [];
    let silosCreated = 0;
    let wpDetected = false;
    let postsSynced = 0;
    let findingsCreated = 0;
    let auditScores: {
      seo: number | null;
      geo: number | null;
      conversao: number | null;
    } | null = null;

    const checklist: Ga4ChecklistItem[] = [
      {
        id: "ga4_firing",
        label: ga4Id
          ? `GA4 (${ga4Id}) disparando para visitantes não logados`
          : "GA4 / GTM disparando para visitantes não logados",
        checked: false,
        note: `Validar na aba Network ou DebugView ao carregar ${domain}.`,
      },
      {
        id: "whatsapp_key_event",
        label: "Evento clique_whatsapp marcado como Evento-Chave no GA4",
        checked: false,
        note: "Confirmar rastreamento do CTA principal de WhatsApp.",
      },
      {
        id: "lead_forms",
        label: "Eventos generate_lead / lead_contato_site configurados nos formulários",
        checked: false,
        note: "Validar envio real de formulário de orçamento/contato.",
      },
      {
        id: "hostname_bot_filter",
        label: `Filtro de hostname (${slug}) e exclusão de tráfego interno ativos`,
        checked: false,
        note: "Garante dados limpos no painel e no Looker Studio.",
      },
    ];

    // STEP 1: Create site + vertical-specific silos + integration tasks
    const { data: createdSite, error: insertErr } = await ctx.supabase
      .from("sites")
      .insert({
        slug,
        name,
        domain,
        site_type: siteType,
        business_vertical: businessVertical,
        ga4_measurement_id: ga4Id,
        ga4_property_id: ga4PropertyId,
        gsc_site_url: gscSiteUrl,
        wp_rest_url: wpRestUrl,
        brand_regex: brandRegex,
        looker_embed_url: lookerEmbedUrl,
        commercial_alarm_text: null,
        ga4_checklist: checklist,
        cadence_days: "ter,qui",
        is_active: true,
      })
      .select("*")
      .single();

    if (insertErr || !createdSite) {
      throw new Error(insertErr?.message || "Falha ao criar site no Supabase.");
    }

    const site = createdSite as unknown as SiteRecord;
    const siteId = site.id;

    await ensureIntegrationTasksForSite(ctx.supabase, siteId);

    if (createDefaultSilos) {
      const { data: insertedSilos, error: siloErr } = await ctx.supabase
        .from("silos")
        .insert(
          verticalDef.defaultSilos.map((s) => ({
            site_id: siteId,
            name: s.name,
            slug: s.slug,
            role: s.role,
            hub_url: s.hub_url,
            schema_rule: s.schema_rule,
            description: s.description,
          }))
        )
        .select("id, name, slug");

      if (!siloErr && insertedSilos) {
        silosCreated = insertedSilos.length;
        await ctx.supabase.from("controlled_taxonomy").upsert(
          insertedSilos.map((s) => ({
            site_id: siteId,
            type: "category",
            name: s.name,
            slug: s.slug,
            silo_id: s.id,
          })),
          { onConflict: "site_id,type,slug", ignoreDuplicates: true }
        );
      }
    }

    steps.push({
      step: "Cadastro no Supabase (PostgreSQL)",
      status: "ok",
      detail: createDefaultSilos
        ? `Site "${slug}" criado na vertical ${verticalDef.label} com ${silosCreated} silos padrão (${verticalDef.defaultSilos
            .map((s) => s.name)
            .join(", ")}).`
        : `Site "${slug}" criado na vertical ${verticalDef.label} sem silos pré-definidos.`,
    });

    // STEP 2: WordPress REST API Sync
    if (syncWp) {
      try {
        const wpRes = await syncWordPressSite(ctx.supabase, siteId);
        wpDetected = true;
        postsSynced = wpRes.postsUpserted;
        steps.push({
          step: "Sincronização WordPress REST API",
          status: "ok",
          detail: `WordPress detectado: ${wpRes.postsFetched} posts, ${wpRes.categoriesFound} categorias e ${wpRes.tagsFound} tags sincronizados${
            wpRes.outOfVocabPosts > 0
              ? ` (${wpRes.outOfVocabPosts} posts fora do vocabulário controlado)`
              : ""
          }.`,
        });
      } catch (wpErr) {
        wpDetected = false;
        const reason = wpErr instanceof Error ? wpErr.message : "endpoint inacessível";
        steps.push({
          step: "Sincronização WordPress REST API",
          status: "skipped",
          detail: `WordPress REST API não detectada ou bloqueada em ${wpRestUrl} (${reason}). Site cadastrado normalmente sem posts WP.`,
        });
      }
    } else {
      steps.push({
        step: "Sincronização WordPress REST API",
        status: "skipped",
        detail: "Sincronização WordPress desmarcada pelo usuário.",
      });
    }

    // STEP 3: Live SEO/GEO Audit v2 (vertical-aware)
    if (shouldAudit) {
      try {
        const auditRes = await runLiveAudit(ctx.supabase, siteId);
        findingsCreated = auditRes.savedCount;
        auditScores = auditRes.scores;
        steps.push({
          step: `Auditoria SEO/GEO v2 (${verticalDef.label})`,
          status: "ok",
          detail: `${auditRes.checksRun.length} alvos auditados · Scores: SEO ${auditRes.scores.seo} / GEO ${auditRes.scores.geo} / Conversão ${auditRes.scores.conversao} · ${auditRes.savedCount} achados registrados.`,
        });
      } catch (auditErr) {
        const reason = auditErr instanceof Error ? auditErr.message : "falha na verificação";
        steps.push({
          step: "Auditoria SEO/GEO v2",
          status: "error",
          detail: `Não foi possível concluir a auditoria ao vivo: ${reason}. Você pode rodar novamente em /auditoria.`,
        });
      }
    } else {
      steps.push({
        step: "Auditoria SEO/GEO v2",
        status: "skipped",
        detail: "Auditoria inicial desmarcada pelo usuário.",
      });
    }

    // STEP 4: Google OAuth 2.0 onboarding reminder
    steps.push({
      step: "Conexão Google OAuth 2.0 (GA4 / Search Console)",
      status: "skipped",
      detail:
        "8 tarefas de integração criadas. Conecte a conta Google via OAuth 2.0 na tela de Onboarding (/onboarding) para sincronizar GA4 + GSC.",
    });

    return NextResponse.json({
      ok: true,
      site,
      steps,
      summary: {
        vertical: businessVertical,
        silosCreated,
        wpDetected,
        postsSynced,
        findingsCreated,
        scores: auditScores,
        googleConnected: false,
      },
      googleTest: null,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
