import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptToken, encryptToken } from "./crypto";
import { createSupabaseAdminClient } from "./supabase/admin";
import { getSupabaseServiceRoleKey } from "./supabase/config";
import type {
  DiscoveredGa4Property,
  DiscoveredGscProperty,
  GoogleApiCheckStatus,
  GoogleOAuthConnectionStatus,
  GooglePropertiesDiscoveryResult,
  GoogleTestResult,
  SiteConnectionConfig,
  SiteRecord,
  UrlAliasRecord,
} from "./types";
import { cleanPath, isBrandQuery, normalizeSitePath } from "./url-normalizer";
import { insertAiSessions, SEM_PAGINA } from "./ai-pages";
import { insertGscDaily } from "./gsc-daily";
import type { Cobertura, DiaGsc } from "./marco-impact";
import type { EntradaRelatorio, Periodo } from "./relatorio";
import type { SinaisGa4 } from "./checklist";
import type { LinhaPorPagina } from "./paginas-concorrentes";
import type { ConsultaNoGoogle } from "./perguntas";
import { ajustarContatos, contactKind, filtroContatos, type ContactKind } from "./contact-events";

export const GOOGLE_OAUTH_SCOPES = [
  "https://www.googleapis.com/auth/webmasters.readonly",
  "https://www.googleapis.com/auth/analytics.readonly",
  "openid",
  "email",
  "profile",
] as const;

/** As duas permissões de leitura de dados (as demais são só identificação). */
export function hasRequiredGoogleScopes(granted: string[]): boolean {
  return GOOGLE_OAUTH_SCOPES.filter((s) => s.startsWith("https://")).every((s) => granted.includes(s));
}

// Sem form_submit: o GA4 o dispara sozinho em qualquer formulário, até na busca do site.
// Se um site usar form_submit só para contato, cadastre em vertical_config.contact_events.
const DEFAULT_CONTACT_EVENTS = [
  "clique_whatsapp",
  "whatsapp_click",
  "click_whatsapp",
  "generate_lead",
  "lead_contato_site",
  "contact",
  "agendamento",
  "solicitar_orcamento",
  "orcamento_enviado",
  "pedido_cotacao",
  "analisador_start",
  "analisador_complete",
];

const AI_SOURCE_REGEX =
  "(chatgpt|openai|perplexity|claude\\.ai|gemini\\.google|copilot\\.microsoft|you\\.com|deepseek|meta\\.ai)";

const OAUTH_NOT_CONNECTED_MSG =
  "Conecte sua conta Google via OAuth 2.0 na tela de Onboarding para liberar GA4 e Search Console.";

export function isGoogleOAuthConfigured(): boolean {
  const clientId = (process.env.GOOGLE_OAUTH_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GOOGLE_OAUTH_CLIENT_SECRET || "").trim();
  return Boolean(
    clientId &&
      clientSecret &&
      !clientId.includes("<seu-") &&
      !clientSecret.includes("<seu-")
  );
}

export function getGoogleOAuthRedirectUri(requestOrigin?: string): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || "").trim();
  const origin = (configured || requestOrigin || "http://localhost:3000").replace(/\/$/, "");
  return `${origin}/api/integrations/google/callback`;
}

export function buildGoogleConsentUrl(params: {
  state: string;
  redirectUri: string;
}): string {
  const clientId = (process.env.GOOGLE_OAUTH_CLIENT_ID || "").trim();
  if (!clientId || clientId.includes("<seu-")) {
    throw new Error("GOOGLE_OAUTH_CLIENT_ID não configurado no servidor.");
  }

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_OAUTH_SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "select_account consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", params.state);
  return url.toString();
}

function decodeEmailFromIdToken(idToken?: string): string | null {
  if (!idToken) return null;
  try {
    const parts = idToken.split(".");
    if (parts.length < 2) return null;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
      email?: string;
    };
    return payload.email?.trim() || null;
  } catch {
    return null;
  }
}

export async function exchangeGoogleCodeForTokens(params: {
  code: string;
  redirectUri: string;
}): Promise<{
  accessToken: string;
  refreshToken: string | null;
  googleEmail: string;
  scopes: string[];
}> {
  const clientId = (process.env.GOOGLE_OAUTH_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GOOGLE_OAUTH_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) {
    throw new Error(
      "GOOGLE_OAUTH_CLIENT_ID e GOOGLE_OAUTH_CLIENT_SECRET não configurados no servidor."
    );
  }

  const body = new URLSearchParams({
    code: params.code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: params.redirectUri,
    grant_type: "authorization_code",
  });

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    cache: "no-store",
  });

  const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    scope?: string;
    id_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(
      tokenJson.error_description ||
        tokenJson.error ||
        `Falha ao trocar código OAuth (HTTP ${tokenRes.status}).`
    );
  }

  let googleEmail = decodeEmailFromIdToken(tokenJson.id_token) || "";
  if (!googleEmail) {
    try {
      const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        cache: "no-store",
      });
      if (userInfoRes.ok) {
        const ui = (await userInfoRes.json().catch(() => ({}))) as { email?: string };
        googleEmail = ui.email?.trim() || "";
      }
    } catch {
      // ignore fallback
    }
  }

  const scopes = (tokenJson.scope || "")
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    accessToken: tokenJson.access_token,
    refreshToken: tokenJson.refresh_token?.trim() || null,
    googleEmail: googleEmail || "conta-google-conectada",
    scopes,
  };
}

export async function saveGoogleOAuthConnection(params: {
  siteId: string;
  userId: string;
  googleEmail: string;
  refreshToken: string | null;
  scopes: string[];
}): Promise<GoogleOAuthConnectionStatus> {
  const admin = createSupabaseAdminClient();
  const now = new Date().toISOString();

  let encryptedRefreshToken: string | null = params.refreshToken
    ? encryptToken(params.refreshToken)
    : null;

  if (!encryptedRefreshToken) {
    // Preserve previous refresh token if Google omitted refresh_token on re-consent
    const { data: prev } = await admin
      .from("google_oauth_connections")
      .select("encrypted_refresh_token")
      .eq("site_id", params.siteId)
      .maybeSingle();
    encryptedRefreshToken = (prev?.encrypted_refresh_token as string | null) || null;
  }

  if (!encryptedRefreshToken) {
    throw new Error(
      "O Google não retornou um refresh_token. Remova o acesso anterior em myaccount.google.com/permissions e tente conectar novamente."
    );
  }

  const { error } = await admin.from("google_oauth_connections").upsert(
    {
      site_id: params.siteId,
      connected_by: params.userId,
      google_email: params.googleEmail,
      encrypted_refresh_token: encryptedRefreshToken,
      scopes: params.scopes,
      status: "connected",
      last_error: null,
      updated_at: now,
    },
    { onConflict: "site_id" }
  );

  if (error) {
    throw new Error(`Erro ao salvar conexão Google OAuth: ${error.message}`);
  }

  // Reconectou dentro do prazo: o relógio de exclusão para (o histórico é mantido).
  await markGoogleDisconnected(params.siteId, null);

  // Data da (re)conexão, à parte: se a migração 0008 ainda não rodou, a conexão segue funcionando.
  try {
    await admin
      .from("google_oauth_connections")
      .update({ connected_at: now })
      .eq("site_id", params.siteId);
  } catch {
    // non-fatal
  }

  await admin
    .from("integration_tasks")
    .update({
      status: "resolvida",
      auto_verified: true,
      last_checked_at: now,
      updated_at: now,
    })
    .eq("site_id", params.siteId)
    .eq("task_key", "gcp_service_account");

  return getGoogleConnectionStatus(params.siteId);
}

/**
 * Liga (data) ou desliga (null) o relógio de exclusão dos dados do site (ver google-retention.ts).
 * Não derruba a conexão se falhar, mas deixa rastro no log: sem a data não há prazo.
 */
async function markGoogleDisconnected(siteId: string, at: string | null): Promise<void> {
  const { error } = await createSupabaseAdminClient()
    .from("sites")
    .update(at ? { google_disconnected_at: at, google_data_purged_at: null } : { google_disconnected_at: null })
    .eq("id", siteId);
  if (error) console.error("[retencao] data de desconexão não gravada:", siteId, error.message);
}

export async function disconnectGoogleOAuthConnection(
  siteId: string
): Promise<GoogleOAuthConnectionStatus> {
  const admin = createSupabaseAdminClient();
  const now = new Date().toISOString();

  let hadConnection = false;

  // Best-effort token revocation at Google
  try {
    const { data: existing } = await admin
      .from("google_oauth_connections")
      .select("encrypted_refresh_token")
      .eq("site_id", siteId)
      .maybeSingle();
    hadConnection = Boolean(existing);
    if (existing?.encrypted_refresh_token) {
      const token = decryptToken(String(existing.encrypted_refresh_token));
      await fetch(
        `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`,
        { method: "POST", cache: "no-store" }
      ).catch(() => {});
    }
  } catch {
    // Non-fatal: always delete local record even if remote revoke fails
  }

  const { error } = await admin
    .from("google_oauth_connections")
    .delete()
    .eq("site_id", siteId);

  if (error) {
    throw new Error(`Erro ao desconectar conta Google: ${error.message}`);
  }

  // Só conta quem estava conectado: clicar de novo não reinicia os 90 dias.
  if (hadConnection) await markGoogleDisconnected(siteId, now);

  await admin
    .from("integration_tasks")
    .update({
      status: "aberta",
      auto_verified: false,
      last_checked_at: now,
      updated_at: now,
    })
    .eq("site_id", siteId)
    .in("task_key", ["gcp_service_account", "gcp_apis"]);

  return getGoogleConnectionStatus(siteId);
}

export async function listGooglePropertiesForSite(
  siteId: string
): Promise<GooglePropertiesDiscoveryResult> {
  const tokenData = await getOAuthAccessTokenForSite(siteId);
  if (!tokenData) {
    return {
      connected: false,
      googleEmail: null,
      ga4Properties: [],
      gscProperties: [],
      ga4Error: "Nenhuma conta Google conectada via OAuth 2.0 para este site.",
      gscError: "Nenhuma conta Google conectada via OAuth 2.0 para este site.",
    };
  }

  const { accessToken, googleEmail } = tokenData;

  const fetchGa4Properties = async (): Promise<DiscoveredGa4Property[]> => {
    const props: DiscoveredGa4Property[] = [];
    let pageToken: string | undefined;
    for (let page = 0; page < 3; page++) {
      const url = new URL("https://analyticsadmin.googleapis.com/v1beta/accountSummaries");
      url.searchParams.set("pageSize", "200");
      if (pageToken) url.searchParams.set("pageToken", pageToken);

      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      const json = (await res.json().catch(() => ({}))) as {
        accountSummaries?: Array<{
          displayName?: string;
          propertySummaries?: Array<{
            property?: string;
            displayName?: string;
          }>;
        }>;
        nextPageToken?: string;
        error?: { message?: string };
      };

      if (!res.ok) {
        const rawMsg = json.error?.message || `HTTP ${res.status}`;
        if (
          res.status === 403 &&
          /has not been used|disabled|service_disabled|analyticsadmin/i.test(rawMsg)
        ) {
          throw new Error(
            "A Google Analytics Admin API ainda não está ativada no projeto Google Cloud (moura-seogeo-hub). Ative-a na Biblioteca de APIs para listar propriedades automaticamente."
          );
        }
        throw new Error(`Erro ao listar propriedades GA4 (HTTP ${res.status}): ${rawMsg}`);
      }

      for (const acc of json.accountSummaries || []) {
        const accountName = acc.displayName || "Conta GA4";
        for (const ps of acc.propertySummaries || []) {
          const rawProp = ps.property || "";
          const propertyId = rawProp.replace(/^properties\//i, "").trim();
          if (!propertyId) continue;
          props.push({
            propertyId,
            displayName: ps.displayName || `Propriedade ${propertyId}`,
            accountName,
          });
        }
      }

      if (!json.nextPageToken) break;
      pageToken = json.nextPageToken;
    }

    return props.sort((a, b) => a.displayName.localeCompare(b.displayName));
  };

  const fetchGscProperties = async (): Promise<DiscoveredGscProperty[]> => {
    const res = await fetch("https://www.googleapis.com/webmasters/v3/sites", {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as {
      siteEntry?: Array<{
        siteUrl?: string;
        permissionLevel?: string;
      }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      const rawMsg = json.error?.message || `HTTP ${res.status}`;
      if (res.status === 403 && /has not been used|disabled|service_disabled/i.test(rawMsg)) {
        throw new Error(
          "A Google Search Console API ainda não está ativada no projeto Google Cloud (moura-seogeo-hub)."
        );
      }
      throw new Error(`Erro ao listar propriedades Search Console (HTTP ${res.status}): ${rawMsg}`);
    }

    return (json.siteEntry || [])
      .filter((e) => Boolean(e.siteUrl))
      .map((e) => ({
        siteUrl: e.siteUrl!,
        permissionLevel: e.permissionLevel || "siteRestrictedUser",
      }))
      .sort((a, b) => a.siteUrl.localeCompare(b.siteUrl));
  };

  const [ga4Settled, gscSettled] = await Promise.allSettled([
    fetchGa4Properties(),
    fetchGscProperties(),
  ]);

  return {
    connected: true,
    googleEmail,
    ga4Properties: ga4Settled.status === "fulfilled" ? ga4Settled.value : [],
    gscProperties: gscSettled.status === "fulfilled" ? gscSettled.value : [],
    ga4Error:
      ga4Settled.status === "rejected"
        ? ga4Settled.reason instanceof Error
          ? ga4Settled.reason.message
          : "Falha ao listar propriedades GA4."
        : null,
    gscError:
      gscSettled.status === "rejected"
        ? gscSettled.reason instanceof Error
          ? gscSettled.reason.message
          : "Falha ao listar propriedades Search Console."
        : null,
  };
}

/**
 * Returns ONLY safe public metadata about a site's Google OAuth connection.
 * NEVER returns refresh tokens or secrets.
 */
export async function getGoogleConnectionStatus(
  siteId: string
): Promise<GoogleOAuthConnectionStatus> {
  const oauthConfigured = isGoogleOAuthConfigured();
  if (!getSupabaseServiceRoleKey()) {
    return {
      connected: false,
      googleEmail: null,
      status: null,
      lastError: null,
      lastSyncedAt: null,
      scopes: [],
      oauthConfigured,
    };
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("google_oauth_connections")
      .select("google_email, status, last_error, last_synced_at, scopes")
      .eq("site_id", siteId)
      .maybeSingle();

    if (error || !data) {
      return {
        connected: false,
        googleEmail: null,
        status: null,
        lastError: null,
        lastSyncedAt: null,
        scopes: [],
        oauthConfigured,
      };
    }

    const status =
      data.status === "connected" || data.status === "revoked" || data.status === "error"
        ? data.status
        : null;

    // Colunas da migração 0004 lidas à parte: se ainda não existirem, o resto segue funcionando.
    const { data: health } = await admin
      .from("google_oauth_connections")
      .select("ga4_last_ok_at, ga4_last_error, gsc_last_ok_at, gsc_last_error")
      .eq("site_id", siteId)
      .maybeSingle();

    // Coluna da migração 0008, também lida à parte.
    const { data: conn } = await admin
      .from("google_oauth_connections")
      .select("connected_at")
      .eq("site_id", siteId)
      .maybeSingle();

    return {
      connectedAt: (conn?.connected_at as string | null | undefined) ?? null,
      connected: status === "connected",
      googleEmail: data.google_email || null,
      status,
      lastError: data.last_error || null,
      lastSyncedAt: data.last_synced_at || null,
      scopes: Array.isArray(data.scopes) ? (data.scopes as string[]) : [],
      oauthConfigured,
      ga4LastOkAt: health?.ga4_last_ok_at ?? null,
      ga4LastError: health?.ga4_last_error ?? null,
      gscLastOkAt: health?.gsc_last_ok_at ?? null,
      gscLastError: health?.gsc_last_error ?? null,
    };
  } catch {
    return {
      connected: false,
      googleEmail: null,
      status: null,
      lastError: null,
      lastSyncedAt: null,
      scopes: [],
      oauthConfigured,
    };
  }
}

async function getOAuthAccessTokenForSite(
  siteId: string
): Promise<{ accessToken: string; googleEmail: string } | null> {
  if (!getSupabaseServiceRoleKey()) return null;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("google_oauth_connections")
    .select("id, google_email, encrypted_refresh_token, status")
    .eq("site_id", siteId)
    .maybeSingle();

  if (error || !data || data.status !== "connected" || !data.encrypted_refresh_token) {
    return null;
  }

  const clientId = (process.env.GOOGLE_OAUTH_CLIENT_ID || "").trim();
  const clientSecret = (process.env.GOOGLE_OAUTH_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) {
    throw new Error(
      "GOOGLE_OAUTH_CLIENT_ID e GOOGLE_OAUTH_CLIENT_SECRET não configurados no servidor."
    );
  }

  const refreshToken = decryptToken(data.encrypted_refresh_token);

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    cache: "no-store",
  });

  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !json.access_token) {
    const errText = json.error_description || json.error || `HTTP ${res.status}`;
    const isRevoked =
      json.error === "invalid_grant" ||
      /revoked|expired/i.test(errText);

    await admin
      .from("google_oauth_connections")
      .update({
        status: isRevoked ? "revoked" : "error",
        last_error: errText,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id);

    throw new Error(
      `Falha ao renovar token OAuth 2.0 do Google (${errText}). Reconecte a conta Google na tela de Onboarding.`
    );
  }

  return {
    accessToken: json.access_token,
    googleEmail: data.google_email,
  };
}

export async function getSiteConnectionConfig(
  supabase: SupabaseClient,
  siteId: string
): Promise<SiteConnectionConfig> {
  const { data: site, error } = await supabase
    .from("sites")
    .select("id, domain, ga4_property_id, ga4_measurement_id, gsc_site_url, looker_embed_url")
    .eq("id", siteId)
    .maybeSingle();

  if (error || !site) {
    throw new Error("Site não encontrado.");
  }

  const defaultGsc = `${String(site.domain || "").replace(/\/$/, "")}/`;

  return {
    siteId: site.id,
    ga4PropertyId: site.ga4_property_id?.trim() || null,
    ga4MeasurementId: site.ga4_measurement_id?.trim() || null,
    gscSiteUrl: site.gsc_site_url?.trim() || defaultGsc,
    gscSiteUrlSaved: !!site.gsc_site_url?.trim(),
    lookerEmbedUrl: site.looker_embed_url?.trim() || null,
  };
}

export async function updateSiteConnectionConfig(
  supabase: SupabaseClient,
  params: {
    siteId: string;
    ga4PropertyId?: string | null;
    ga4MeasurementId?: string | null;
    gscSiteUrl?: string | null;
    lookerEmbedUrl?: string | null;
  }
): Promise<SiteConnectionConfig> {
  const { data: existing, error: fetchError } = await supabase
    .from("sites")
    .select("id, domain, ga4_property_id, ga4_measurement_id, gsc_site_url, looker_embed_url")
    .eq("id", params.siteId)
    .maybeSingle();

  if (fetchError || !existing) {
    throw new Error("Site não encontrado.");
  }

  const ga4PropertyId =
    params.ga4PropertyId !== undefined
      ? params.ga4PropertyId?.trim() || null
      : existing.ga4_property_id ?? null;

  if (ga4PropertyId && /^G-/i.test(ga4PropertyId)) {
    throw new Error(
      `O valor "${ga4PropertyId}" é um Measurement ID (G-...). O campo GA4 Property ID exige o número de ~9 dígitos (em GA4 → Administrador → Detalhes da propriedade).`
    );
  }
  if (ga4PropertyId && !/^\d{6,12}$/.test(ga4PropertyId)) {
    throw new Error(
      "GA4 Property ID deve conter apenas números (6 a 12 dígitos, ex.: 384920145)."
    );
  }

  const ga4MeasurementId =
    params.ga4MeasurementId !== undefined
      ? params.ga4MeasurementId?.trim() || null
      : existing.ga4_measurement_id ?? null;

  const gscSiteUrl =
    params.gscSiteUrl !== undefined
      ? params.gscSiteUrl?.trim() || null
      : existing.gsc_site_url ?? null;

  if (gscSiteUrl && !/^(sc-domain:|https?:\/\/)/i.test(gscSiteUrl)) {
    throw new Error(
      "Propriedade Search Console deve começar com https:// (ex.: https://rafaelmoura.net/) ou sc-domain: (ex.: sc-domain:rafaelmoura.net)."
    );
  }

  const lookerEmbedUrl =
    params.lookerEmbedUrl !== undefined
      ? params.lookerEmbedUrl?.trim() || null
      : existing.looker_embed_url ?? null;

  if (lookerEmbedUrl && !/^https:\/\//i.test(lookerEmbedUrl)) {
    throw new Error("URL de Embed do Looker Studio deve começar com https://.");
  }

  const { error: updateError } = await supabase
    .from("sites")
    .update({
      ga4_property_id: ga4PropertyId,
      ga4_measurement_id: ga4MeasurementId,
      gsc_site_url: gscSiteUrl,
      looker_embed_url: lookerEmbedUrl,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.siteId);

  if (updateError) {
    throw new Error(`Erro ao atualizar configurações do site: ${updateError.message}`);
  }

  return getSiteConnectionConfig(supabase, params.siteId);
}

function isoDateDaysAgo(daysAgo: number): string {
  const dt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  return dt.toISOString().slice(0, 10);
}

function formatGa4Date(yyyymmdd: string): string {
  if (/^\d{8}$/.test(yyyymmdd)) {
    return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
  }
  return yyyymmdd;
}

function translateGoogleApiError(
  service: "GA4" | "GSC",
  status: number,
  rawMessage: string,
  googleEmail: string
): string {
  const lower = rawMessage.toLowerCase();
  if (
    status === 403 &&
    (lower.includes("has not been used") ||
      lower.includes("disabled") ||
      lower.includes("service_disabled"))
  ) {
    return service === "GA4"
      ? "A Google Analytics Data API ainda não está ativada no projeto GCP do app."
      : "A Google Search Console API ainda não está ativada no projeto GCP do app.";
  }
  if (status === 403) {
    return service === "GA4"
      ? `Permissão negada (403). A conta Google conectada (${googleEmail}) precisa ter acesso de Visualizador na propriedade GA4 informada.`
      : `Permissão negada (403) no Search Console. A conta Google conectada (${googleEmail}) precisa ter acesso à propriedade configurada.`;
  }
  if (status === 404 || status === 400) {
    return service === "GA4"
      ? "Propriedade GA4 não encontrada ou ID inválido. Confira o ID numérico de ~9 dígitos em GA4 → Administrador → Detalhes da propriedade."
      : "Propriedade não encontrada no Search Console. Confira se o formato exato corresponde ao cadastrado no GSC (ex.: https://rafaelmoura.net/ ou sc-domain:rafaelmoura.net).";
  }
  return `Erro HTTP ${status} na API ${service}: ${rawMessage || "resposta inesperada do Google."}`;
}

interface Ga4ReportRow {
  dimensionValues?: Array<{ value?: string }>;
  metricValues?: Array<{ value?: string }>;
}

interface Ga4ReportResponse {
  rows?: Ga4ReportRow[];
  error?: { code?: number; message?: string; status?: string };
}

interface GscRow {
  keys?: string[];
  clicks?: number;
  impressions?: number;
  ctr?: number;
  position?: number;
}

interface GscQueryResponse {
  rows?: GscRow[];
  error?: { code?: number; message?: string; status?: string };
}

export async function testAndSyncGoogleApis(
  supabase: SupabaseClient,
  siteId: string,
  syncData = false,
  /** Conectores que a pessoa deixou de fora: não são lidos nem têm saúde gravada. */
  skip: ReadonlyArray<"ga4" | "gsc"> = []
): Promise<GoogleTestResult> {
  const { data: siteData, error: siteErr } = await supabase
    .from("sites")
    .select("*")
    .eq("id", siteId)
    .maybeSingle();

  if (siteErr || !siteData) {
    throw new Error("Site não encontrado.");
  }
  const site = siteData as unknown as SiteRecord;

  const testedAt = new Date().toISOString();
  const googleOAuth = await getGoogleConnectionStatus(siteId);
  const siteConfig = await getSiteConnectionConfig(supabase, siteId);

  if (!googleOAuth.connected) {
    return {
      testedAt,
      syncData,
      googleOAuth,
      ga4: {
        tested: false,
        ok: false,
        propertyId: siteConfig.ga4PropertyId,
        message: OAUTH_NOT_CONNECTED_MSG,
        details:
          "Nenhuma conta Google conectada via OAuth 2.0 para este site ainda.",
      },
      gsc: {
        tested: false,
        ok: false,
        siteUrl: siteConfig.gscSiteUrl,
        message: OAUTH_NOT_CONNECTED_MSG,
        details:
          "Nenhuma conta Google conectada via OAuth 2.0 para este site ainda.",
      },
      searchAppearanceProbe: {
        tested: false,
        ok: false,
        message: OAUTH_NOT_CONNECTED_MSG,
        appearances: [],
        hasAiOverviews: false,
      },
    };
  }

  const tokenData = await getOAuthAccessTokenForSite(siteId);
  if (!tokenData) {
    return {
      testedAt,
      syncData,
      googleOAuth,
      ga4: {
        tested: false,
        ok: false,
        propertyId: siteConfig.ga4PropertyId,
        message: OAUTH_NOT_CONNECTED_MSG,
      },
      gsc: {
        tested: false,
        ok: false,
        siteUrl: siteConfig.gscSiteUrl,
        message: OAUTH_NOT_CONNECTED_MSG,
      },
      searchAppearanceProbe: {
        tested: false,
        ok: false,
        message: OAUTH_NOT_CONNECTED_MSG,
        appearances: [],
        hasAiOverviews: false,
      },
    };
  }

  const { accessToken, googleEmail } = tokenData;

  const [aliasesRes, postsRes] = await Promise.all([
    supabase
      .from("url_aliases")
      .select("old_path, new_path, merge_metrics")
      .eq("site_id", siteId),
    supabase.from("posts").select("slug").eq("site_id", siteId),
  ]);

  const aliases = (aliasesRes.data || []) as Pick<
    UrlAliasRecord,
    "old_path" | "new_path" | "merge_metrics"
  >[];
  const knownBlogSlugs = new Set(
    ((postsRes.data || []) as Array<{ slug: string }>).map((p) => cleanPath(p.slug))
  );

  // Use admin client when syncing metrics if available (allows client-triggered sync on authorized site)
  const writeClient = getSupabaseServiceRoleKey()
    ? createSupabaseAdminClient()
    : supabase;

  // Support optional per-site contact events in vertical_config.contact_events
  const customContactEvents = Array.isArray(
    (site.vertical_config as Record<string, unknown> | undefined)?.contact_events
  )
    ? ((site.vertical_config as Record<string, unknown>).contact_events as unknown[])
        .filter((e): e is string => typeof e === "string" && e.trim().length > 0)
        .map((e) => e.trim())
    : [];
  const contactEventsFilter = Array.from(
    new Set([...DEFAULT_CONTACT_EVENTS, ...customContactEvents])
  );

  // 1. TEST & OPTIONAL SYNC: GA4 DATA API
  const ga4Result: GoogleTestResult["ga4"] = {
    tested: false,
    ok: false,
    propertyId: siteConfig.ga4PropertyId,
    message: "GA4 Property ID (numérico) não preenchido para este site.",
  };

  if (skip.includes("ga4")) {
    // Fora por escolha: fica "não testado".
  } else if (siteConfig.ga4PropertyId && /^\d{6,12}$/.test(siteConfig.ga4PropertyId)) {
    ga4Result.tested = true;
    const ga4Endpoint = `https://analyticsdata.googleapis.com/v1beta/properties/${siteConfig.ga4PropertyId}:runReport`;

    try {
      const contactRes = await fetch(ga4Endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          dateRanges: [{ startDate: "28daysAgo", endDate: "today" }],
          dimensions: [
            { name: "date" },
            { name: "eventName" },
            { name: "landingPagePlusQueryString" },
          ],
          metrics: [{ name: "eventCount" }],
          dimensionFilter: filtroContatos(contactEventsFilter),
          limit: 1000,
        }),
        cache: "no-store",
      });

      const contactJson = (await contactRes.json().catch(() => ({}))) as Ga4ReportResponse;
      ga4Result.httpStatus = contactRes.status;

      if (!contactRes.ok) {
        const rawErr = contactJson.error?.message || `HTTP ${contactRes.status}`;
        ga4Result.ok = false;
        ga4Result.message = translateGoogleApiError(
          "GA4",
          contactRes.status,
          rawErr,
          googleEmail
        );
        ga4Result.details = rawErr;
      } else {
        const sessionsRes = await fetch(ga4Endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            dateRanges: [{ startDate: "28daysAgo", endDate: "today" }],
            metrics: [{ name: "sessions" }],
          }),
          cache: "no-store",
        });
        const sessionsJson = (await sessionsRes.json().catch(() => ({}))) as Ga4ReportResponse;
        const totalSessions28d = Number(
          sessionsJson.rows?.[0]?.metricValues?.[0]?.value ?? "0"
        );

        const aiBody = {
          dateRanges: [{ startDate: "28daysAgo", endDate: "today" }],
          dimensions: [{ name: "sessionSource" }, { name: "landingPagePlusQueryString" }],
          metrics: [{ name: "sessions" }, { name: "keyEvents" }],
          dimensionFilter: {
            filter: {
              fieldName: "sessionSource",
              stringFilter: {
                matchType: "PARTIAL_REGEXP",
                value: AI_SOURCE_REGEX,
                caseSensitive: false,
              },
            },
          },
          limit: 10000,
        };
        let aiRes = await fetch(ga4Endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(aiBody),
          cache: "no-store",
        });
        if (!aiRes.ok) {
          aiRes = await fetch(ga4Endpoint, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              ...aiBody,
              metrics: [{ name: "sessions" }],
            }),
            cache: "no-store",
          });
        }
        const aiJson = (await aiRes.json().catch(() => ({}))) as Ga4ReportResponse;

        const contactRows = ajustarContatos(contactJson.rows ?? [], 1, contactEventsFilter);
        const aiRows = aiRes.ok ? aiJson.rows ?? [] : [];

        const totalContactCount = contactRows.reduce(
          (acc, r) => acc + Number(r.metricValues?.[0]?.value ?? "0"),
          0
        );
        const totalAiSessions = aiRows.reduce(
          (acc, r) => acc + Number(r.metricValues?.[0]?.value ?? "0"),
          0
        );

        ga4Result.ok = true;
        ga4Result.totalSessions28d = totalSessions28d;
        ga4Result.contactEventsCount = totalContactCount;
        ga4Result.aiSessionsCount = totalAiSessions;
        ga4Result.message = `GA4 conectado (Property ${siteConfig.ga4PropertyId}): ${totalSessions28d.toLocaleString("pt-BR")} sessões, ${totalContactCount.toLocaleString("pt-BR")} eventos de contato e ${totalAiSessions.toLocaleString("pt-BR")} sessões de IA nos últimos 28 dias.`;

        if (syncData) {
          await writeClient
            .from("ga4_contact_events")
            .delete()
            .eq("site_id", siteId)
            .eq("period_label", "current")
            .eq("is_demo", false);

          const contactInserts: Array<Record<string, unknown>> = [];
          for (const row of contactRows) {
            const rawDate = row.dimensionValues?.[0]?.value || "";
            const eventName = row.dimensionValues?.[1]?.value || "";
            const rawLanding = row.dimensionValues?.[2]?.value || "/";
            const count = Math.round(Number(row.metricValues?.[0]?.value ?? "0"));
            if (!eventName || count <= 0) continue;
            const norm = normalizeSitePath(rawLanding, aliases, knownBlogSlugs);
            contactInserts.push({
              site_id: siteId,
              period_label: "current",
              event_date: formatGa4Date(rawDate),
              event_name: eventName,
              landing_page: norm.normalizedPath,
              event_count: count,
              is_demo: false,
            });
          }
          if (contactInserts.length > 0) {
            const { error } = await writeClient
              .from("ga4_contact_events")
              .insert(contactInserts);
            if (error) throw new Error(error.message);
          }

          await writeClient
            .from("ga4_ai_sessions")
            .delete()
            .eq("site_id", siteId)
            .eq("period_label", "current")
            .eq("is_demo", false);

          const aiInserts: Array<Record<string, unknown>> = [];
          for (const row of aiRows) {
            const sourceName = (row.dimensionValues?.[0]?.value || "").trim();
            const sessions = Math.round(Number(row.metricValues?.[0]?.value ?? "0"));
            const keyEvents = Math.round(Number(row.metricValues?.[1]?.value ?? "0"));
            if (!sourceName || sessions <= 0) continue;
            const landing = (row.dimensionValues?.[1]?.value || "").trim();
            aiInserts.push({
              site_id: siteId,
              period_label: "current",
              source_name: sourceName,
              sessions,
              contact_events: keyEvents,
              landing_page:
                !landing || landing === SEM_PAGINA
                  ? SEM_PAGINA
                  : normalizeSitePath(landing, aliases, knownBlogSlugs).normalizedPath,
              is_demo: false,
            });
          }
          const { error: aiError } = await insertAiSessions(writeClient, aiInserts);
          if (aiError) throw new Error(aiError.message);

          const synced = contactInserts.length + aiInserts.length;
          await writeClient.from("import_logs").insert({
            site_id: siteId,
            source_type: "ga4_api_sync",
            filename: `GA4 API (${siteConfig.ga4PropertyId})`,
            rows_imported: synced,
            period_label: "current",
            is_demo: false,
          });
          ga4Result.rowsSynced = synced;
        }
      }
    } catch (err) {
      ga4Result.ok = false;
      ga4Result.message = `Erro de rede/execução ao consultar GA4: ${
        err instanceof Error ? err.message : "falha inesperada"
      }`;
    }
  } else if (siteConfig.ga4PropertyId && /^G-/i.test(siteConfig.ga4PropertyId)) {
    ga4Result.tested = true;
    ga4Result.ok = false;
    ga4Result.message = `Valor "${siteConfig.ga4PropertyId}" é um Measurement ID (G-...), não o Property ID numérico de ~9 dígitos.`;
  }

  // 2. TEST & OPTIONAL SYNC: SEARCH CONSOLE API + AI OVERVIEWS PROBE
  const gscResult: GoogleTestResult["gsc"] = {
    tested: false,
    ok: false,
    siteUrl: siteConfig.gscSiteUrl,
    message: "Propriedade Search Console não preenchida para este site.",
  };

  const probeResult: GoogleTestResult["searchAppearanceProbe"] = {
    tested: false,
    ok: false,
    message: "Probe de searchAppearance não executado.",
    appearances: [],
    hasAiOverviews: false,
  };

  if (siteConfig.gscSiteUrl && !skip.includes("gsc")) {
    gscResult.tested = true;
    const gscEndpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(
      siteConfig.gscSiteUrl
    )}/searchAnalytics/query`;

    const endDate = isoDateDaysAgo(2);
    const startDate = isoDateDaysAgo(29);
    const prevEndDate = isoDateDaysAgo(30);
    const prevStartDate = isoDateDaysAgo(57);
    // ~16 meses (o máximo que o Search Console guarda), para os marcos terem "antes e depois".
    const dailyStartDate = isoDateDaysAgo(486);

    const runGscQuery = async (body: Record<string, unknown>) => {
      const res = await fetch(gscEndpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
      });
      const json = (await res.json().catch(() => ({}))) as GscQueryResponse;
      return { res, json };
    };

    try {
      const dailyCall = await runGscQuery({
        startDate: dailyStartDate,
        endDate,
        dimensions: ["date"],
        rowLimit: 1000,
      });
      gscResult.httpStatus = dailyCall.res.status;

      if (!dailyCall.res.ok) {
        const rawErr =
          dailyCall.json.error?.message || `HTTP ${dailyCall.res.status}`;
        gscResult.ok = false;
        gscResult.message = translateGoogleApiError(
          "GSC",
          dailyCall.res.status,
          rawErr,
          googleEmail
        );
        gscResult.details = rawErr;
        probeResult.tested = false;
        probeResult.ok = false;
        probeResult.message =
          "Probe de searchAppearance aguarda liberação do Search Console.";
      } else {
        const [pagesCurrCall, queriesCall, probeCall] = await Promise.all([
          runGscQuery({
            startDate,
            endDate,
            dimensions: ["page"],
            rowLimit: 500,
          }),
          runGscQuery({
            startDate,
            endDate,
            dimensions: ["query"],
            rowLimit: 500,
          }),
          runGscQuery({
            startDate,
            endDate,
            dimensions: ["searchAppearance"],
            rowLimit: 50,
          }),
        ]);

        const pagesPrevCall = syncData
          ? await runGscQuery({
              startDate: prevStartDate,
              endDate: prevEndDate,
              dimensions: ["page"],
              rowLimit: 500,
            })
          : null;

        const dailyRows = dailyCall.json.rows ?? [];
        const pageRows = pagesCurrCall.res.ok ? pagesCurrCall.json.rows ?? [] : [];
        const prevPageRows =
          pagesPrevCall && pagesPrevCall.res.ok ? pagesPrevCall.json.rows ?? [] : [];
        const queryRows = queriesCall.res.ok ? queriesCall.json.rows ?? [] : [];

        const last28Daily = dailyRows.slice(-28);
        const totalClicks28d = last28Daily.reduce(
          (acc, r) => acc + Math.round(r.clicks ?? 0),
          0
        );
        const totalImpressions28d = last28Daily.reduce(
          (acc, r) => acc + Math.round(r.impressions ?? 0),
          0
        );

        gscResult.ok = true;
        gscResult.totalClicks28d = totalClicks28d;
        gscResult.totalImpressions28d = totalImpressions28d;
        gscResult.datesCount = dailyRows.length;
        gscResult.pagesCount = pageRows.length;
        gscResult.queriesCount = queryRows.length;
        gscResult.message = `Search Console conectado (${siteConfig.gscSiteUrl}): ${totalClicks28d.toLocaleString("pt-BR")} cliques e ${totalImpressions28d.toLocaleString("pt-BR")} impressões (28d) · ${pageRows.length} páginas e ${queryRows.length} consultas.`;

        probeResult.tested = true;
        probeResult.httpStatus = probeCall.res.status;
        if (!probeCall.res.ok) {
          probeResult.ok = false;
          probeResult.message = `Probe searchAppearance retornou HTTP ${probeCall.res.status}: ${
            probeCall.json.error?.message || "sem suporte para este filtro."
          }`;
        } else {
          const appearances = (probeCall.json.rows ?? []).map((r) => ({
            type: r.keys?.[0] || "DESCONHECIDO",
            clicks: Math.round(r.clicks ?? 0),
            impressions: Math.round(r.impressions ?? 0),
          }));
          const hasAiOverviews = appearances.some((a) =>
            /AI_OVERVIEW|AI_MODE|AI_/i.test(a.type)
          );
          probeResult.appearances = appearances;
          probeResult.hasAiOverviews = hasAiOverviews;
          // ok = a API respondeu. Zero aparições é um resultado válido ("sem aparições ainda").
          probeResult.ok = true;
          if (hasAiOverviews) {
            probeResult.message = `AI Overviews / AI Mode detectado via API! (${appearances
              .map((a) => `${a.type}: ${a.impressions} imp.`)
              .join(", ")})`;
          } else if (appearances.length > 0) {
            probeResult.message = `Probe respondeu ${appearances.length} aspectos (${appearances
              .map((a) => a.type)
              .join(", ")}), mas ainda sem entrada específica de AI_OVERVIEW nesta janela.`;
          } else {
            probeResult.message =
              "Sem aparições ainda: a API respondeu, mas o site não teve AI Overviews nem outros aspectos especiais nos últimos 28 dias. Isso é normal e a tarefa conta como verificada.";
          }
        }

        if (syncData) {
          let synced = 0;

          await writeClient
            .from("gsc_daily_metrics")
            .delete()
            .eq("site_id", siteId)
            .eq("is_demo", false);

          const dailyInserts = dailyRows
            .filter((row) => Boolean(row.keys?.[0]))
            .map((row) => ({
              site_id: siteId,
              metric_date: row.keys![0],
              clicks: Math.round(row.clicks ?? 0),
              impressions: Math.round(row.impressions ?? 0),
              position: typeof row.position === "number" ? Number(row.position.toFixed(2)) : null,
              is_demo: false,
            }));
          if (dailyInserts.length > 0) {
            const { error } = await insertGscDaily(writeClient, dailyInserts);
            if (error) throw new Error(error.message);
            synced += dailyInserts.length;
          }

          // Prepare previous-period normalized paths first so we accurately flag is_first_impression (Metric #7)
          const prevPageInserts = prevPageRows
            .filter((row) => Boolean(row.keys?.[0]))
            .map((row) => {
              const norm = normalizeSitePath(row.keys![0], aliases, knownBlogSlugs);
              return {
                site_id: siteId,
                period_label: "previous",
                period_start: prevStartDate,
                period_end: prevEndDate,
                page_path: norm.normalizedPath,
                clicks: Math.round(row.clicks ?? 0),
                impressions: Math.round(row.impressions ?? 0),
                ctr: Number(row.ctr ?? 0),
                position: Number(row.position ?? 0),
                is_first_impression: false,
                is_demo: false,
              };
            });
          const prevPageSet = new Set(
            prevPageInserts.filter((p) => p.impressions > 0).map((p) => p.page_path)
          );

          await writeClient
            .from("gsc_page_metrics")
            .delete()
            .eq("site_id", siteId)
            .eq("period_label", "current")
            .eq("is_demo", false);

          const currPageInserts = pageRows
            .filter((row) => Boolean(row.keys?.[0]))
            .map((row) => {
              const norm = normalizeSitePath(row.keys![0], aliases, knownBlogSlugs);
              const impressions = Math.round(row.impressions ?? 0);
              return {
                site_id: siteId,
                period_label: "current",
                period_start: startDate,
                period_end: endDate,
                page_path: norm.normalizedPath,
                clicks: Math.round(row.clicks ?? 0),
                impressions,
                ctr: Number(row.ctr ?? 0),
                position: Number(row.position ?? 0),
                is_first_impression:
                  prevPageSet.size > 0 && impressions > 0 && !prevPageSet.has(norm.normalizedPath),
                is_demo: false,
              };
            });
          if (currPageInserts.length > 0) {
            const { error } = await writeClient
              .from("gsc_page_metrics")
              .insert(currPageInserts);
            if (error) throw new Error(error.message);
            synced += currPageInserts.length;
          }

          await writeClient
            .from("gsc_page_metrics")
            .delete()
            .eq("site_id", siteId)
            .eq("period_label", "previous")
            .eq("is_demo", false);

          if (prevPageInserts.length > 0) {
            const { error } = await writeClient
              .from("gsc_page_metrics")
              .insert(prevPageInserts);
            if (error) throw new Error(error.message);
            synced += prevPageInserts.length;
          }

          await writeClient
            .from("gsc_query_metrics")
            .delete()
            .eq("site_id", siteId)
            .eq("period_label", "current")
            .eq("is_demo", false);

          const queryInserts = queryRows
            .filter((row) => Boolean(row.keys?.[0]))
            .map((row) => ({
              site_id: siteId,
              period_label: "current",
              query: row.keys![0],
              clicks: Math.round(row.clicks ?? 0),
              impressions: Math.round(row.impressions ?? 0),
              ctr: Number(row.ctr ?? 0),
              position: Number(row.position ?? 0),
              is_brand: isBrandQuery(row.keys![0], site.brand_regex || ""),
              is_demo: false,
            }));
          if (queryInserts.length > 0) {
            const { error } = await writeClient
              .from("gsc_query_metrics")
              .insert(queryInserts);
            if (error) throw new Error(error.message);
            synced += queryInserts.length;
          }

          if (probeResult.appearances.length > 0) {
            await writeClient
              .from("gsc_search_appearance")
              .delete()
              .eq("site_id", siteId)
              .eq("period_label", "current")
              .eq("is_demo", false);

            const appInserts = probeResult.appearances.map((app) => ({
              site_id: siteId,
              period_label: "current",
              appearance_type: app.type,
              clicks: app.clicks,
              impressions: app.impressions,
              is_demo: false,
            }));
            const { error } = await writeClient
              .from("gsc_search_appearance")
              .insert(appInserts);
            if (error) throw new Error(error.message);
            synced += appInserts.length;
          }

          await writeClient.from("import_logs").insert({
            site_id: siteId,
            source_type: "gsc_api_sync",
            filename: `GSC API (${siteConfig.gscSiteUrl})`,
            rows_imported: synced,
            period_label: "current",
            is_demo: false,
          });
          gscResult.rowsSynced = synced;
        }
      }
    } catch (err) {
      gscResult.ok = false;
      gscResult.message = `Erro de rede/execução ao consultar Search Console: ${
        err instanceof Error ? err.message : "falha inesperada"
      }`;
    }
  }

  // Update last_synced_at on OAuth connection if sync succeeded
  if (syncData && (ga4Result.ok || gscResult.ok) && getSupabaseServiceRoleKey()) {
    try {
      const admin = createSupabaseAdminClient();
      await admin
        .from("google_oauth_connections")
        .update({ last_synced_at: testedAt, last_error: null, updated_at: testedAt })
        .eq("site_id", siteId);
    } catch {
      // non-fatal
    }
  }

  // Saúde por conector (migração 0004): grava sucesso e falha de GA4 e GSC separadamente.
  if (getSupabaseServiceRoleKey()) {
    const healthPatch: Record<string, string | null> = {};
    const stamp = (prefix: "ga4" | "gsc", r: GoogleApiCheckStatus) => {
      if (!r.tested) return; // conector não configurado: nada a registrar
      if (r.ok && syncData) {
        healthPatch[`${prefix}_last_ok_at`] = testedAt;
        healthPatch[`${prefix}_last_error`] = null;
      } else if (!r.ok) {
        healthPatch[`${prefix}_last_error`] = r.message.slice(0, 300);
      }
    };
    stamp("ga4", ga4Result);
    stamp("gsc", gscResult);
    if (Object.keys(healthPatch).length > 0) {
      try {
        await createSupabaseAdminClient()
          .from("google_oauth_connections")
          .update(healthPatch)
          .eq("site_id", siteId);
      } catch {
        // non-fatal (ex.: migração 0004 ainda não aplicada)
      }
    }
  }

  // 3. Auto-update integration tasks based on live test results
  const markTask = async (taskKey: string, passed: boolean) => {
    const updatePayload = passed
      ? {
          status: "resolvida",
          auto_verified: true,
          last_checked_at: testedAt,
          updated_at: testedAt,
        }
      : {
          last_checked_at: testedAt,
          updated_at: testedAt,
        };
    await writeClient
      .from("integration_tasks")
      .update(updatePayload)
      .eq("site_id", siteId)
      .eq("task_key", taskKey);
  };

  await markTask("gcp_service_account", googleOAuth.connected);
  if (ga4Result.tested) await markTask("ga4_access", ga4Result.ok);
  if (gscResult.tested) await markTask("gsc_access", gscResult.ok);
  if (ga4Result.ok && gscResult.ok) await markTask("gcp_apis", true);
  if (probeResult.tested && probeResult.ok) await markTask("gsc_ai_overviews", true);

  return {
    testedAt,
    syncData,
    googleOAuth,
    ga4: ga4Result,
    gsc: gscResult,
    searchAppearanceProbe: probeResult,
  };
}

/**
 * Páginas e contatos de um mês fechado, ao vivo (nada é gravado): o banco só guarda
 * os últimos 28 dias desses dois. `null` = não deu para consultar (não é "zero").
 */
export async function consultarMesNoGoogle(
  supabase: SupabaseClient,
  siteId: string,
  periodos: { atual: Periodo; anterior: Periodo; antes: Periodo }
): Promise<Pick<EntradaRelatorio, "paginas" | "contatos">> {
  const [config, token, site] = await Promise.all([
    getSiteConnectionConfig(supabase, siteId),
    getOAuthAccessTokenForSite(siteId),
    supabase.from("sites").select("vertical_config").eq("id", siteId).single(),
  ]);
  if (!token) return { paginas: null, contatos: null };

  const chamar = async <T>(url: string, body: Record<string, unknown>): Promise<T> => {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`Google respondeu ${res.status}`);
    return (await res.json()) as T;
  };

  const paginasDe = async ({ inicio, fim }: Periodo) => {
    const json = await chamar<GscQueryResponse>(
      `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(config.gscSiteUrl!)}/searchAnalytics/query`,
      { startDate: inicio, endDate: fim, dimensions: ["page"], rowLimit: 5000 }
    );
    return (json.rows ?? [])
      .filter((r) => r.keys?.[0])
      .map((r) => ({ url: r.keys![0], cliques: Math.round(r.clicks ?? 0) }));
  };

  const extras = (site.data?.vertical_config as Record<string, unknown> | undefined)?.contact_events;
  const eventos = [
    ...new Set([
      ...DEFAULT_CONTACT_EVENTS,
      ...(Array.isArray(extras) ? extras.filter((e): e is string => typeof e === "string" && !!e.trim()) : []),
    ]),
  ];
  const contatosDe = async ({ inicio, fim }: Periodo) => {
    const endpoint = `https://analyticsdata.googleapis.com/v1beta/properties/${config.ga4PropertyId}:runReport`;
    const dateRanges = [{ startDate: inicio, endDate: fim }];
    const [porEvento, visitas] = await Promise.all([
      chamar<Ga4ReportResponse>(endpoint, {
        dateRanges,
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "eventCount" }],
        dimensionFilter: filtroContatos(eventos),
      }),
      chamar<Ga4ReportResponse>(endpoint, { dateRanges, metrics: [{ name: "sessions" }] }),
    ]);
    return {
      eventos: ajustarContatos(porEvento.rows ?? [], 0, eventos).map((r) => ({
        nome: r.dimensionValues?.[0]?.value ?? "",
        total: Math.round(Number(r.metricValues?.[0]?.value ?? 0)),
      })),
      sessoes: Math.round(Number(visitas.rows?.[0]?.metricValues?.[0]?.value ?? 0)),
    };
  };

  const semDados = (err: unknown) => {
    console.error(`[relatorio] ${siteId}: ${err instanceof Error ? err.message : "falha"}`);
    return null;
  };
  const [paginas, contatos] = await Promise.all([
    config.gscSiteUrl
      ? Promise.all([paginasDe(periodos.atual), paginasDe(periodos.anterior), paginasDe(periodos.antes)])
          .then(([atual, anterior, antes]) => ({ atual, anterior, antes }))
          .catch(semDados)
      : null,
    config.ga4PropertyId && /^\d{6,12}$/.test(config.ga4PropertyId)
      ? Promise.all([contatosDe(periodos.atual), contatosDe(periodos.anterior)])
          .then(([atual, anterior]) => ({ atual, anterior }))
          .catch(semDados)
      : null,
  ]);
  return { paginas, contatos };
}

/** Sinais do GA4 para o checklist (nada é gravado). null = não deu para consultar. */
export async function consultarSinaisGa4(supabase: SupabaseClient, siteId: string): Promise<SinaisGa4 | null> {
  try {
    const [config, token, site] = await Promise.all([
      getSiteConnectionConfig(supabase, siteId),
      getOAuthAccessTokenForSite(siteId),
      supabase.from("sites").select("vertical_config").eq("id", siteId).single(),
    ]);
    if (!token || !/^\d{6,12}$/.test(config.ga4PropertyId ?? "")) return null;

    const chamar = async (body: Record<string, unknown>) => {
      const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${config.ga4PropertyId}:runReport`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token.accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) throw new Error(`Google respondeu ${res.status}`);
      return (await res.json()) as Ga4ReportResponse;
    };

    const extras = (site.data?.vertical_config as Record<string, unknown> | undefined)?.contact_events;
    const eventos = [
      ...new Set([
        ...DEFAULT_CONTACT_EVENTS,
        ...(Array.isArray(extras) ? extras.filter((e): e is string => typeof e === "string" && !!e.trim()) : []),
      ]),
    ];
    const mes = [{ startDate: "30daysAgo", endDate: "today" }];
    const visitas = (inicio: string) => chamar({ dateRanges: [{ startDate: inicio, endDate: "today" }], metrics: [{ name: "sessions" }] });
    const [semana, trinta, porEvento] = await Promise.all([
      visitas("7daysAgo"),
      visitas("30daysAgo"),
      chamar({
        dateRanges: mes,
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "eventCount" }],
        dimensionFilter: filtroContatos(eventos),
      }),
    ]);
    const total = (r: Ga4ReportResponse) => Math.round(Number(r.rows?.[0]?.metricValues?.[0]?.value ?? 0));
    const doTipo = (tipo: ContactKind) =>
      ajustarContatos(porEvento.rows ?? [], 0, eventos)
        .filter((r) => contactKind(r.dimensionValues?.[0]?.value ?? "") === tipo)
        .reduce((soma, r) => soma + Math.round(Number(r.metricValues?.[0]?.value ?? 0)), 0);

    return {
      visitas7d: total(semana),
      visitas30d: total(trinta),
      whatsapp30d: doTipo("whatsapp"),
      formulario30d: doTipo("formulario"),
    };
  } catch (err) {
    console.error(`[checklist] ${siteId}: ${err instanceof Error ? err.message : "falha"}`);
    return null;
  }
}

export interface PaginaNoGoogle {
  url: string;
  impressoes: number;
  cliques: number;
}

/**
 * URLs cruas que o Google mostrou nos últimos 90 dias, ao vivo (nada é gravado).
 * O sync não serve aqui: ele reescreve o caminho (url_aliases, /blog/) e a URL velha some.
 */
export async function listarPaginasNoGoogle(
  supabase: SupabaseClient,
  siteId: string
): Promise<{ conectado: false } | { conectado: true; paginas: PaginaNoGoogle[] } | { conectado: true; erro: string }> {
  const [config, token] = await Promise.all([
    getSiteConnectionConfig(supabase, siteId),
    getOAuthAccessTokenForSite(siteId),
  ]);
  if (!token || !config.gscSiteUrl) return { conectado: false };

  const res = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(config.gscSiteUrl)}/searchAnalytics/query`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        startDate: isoDateDaysAgo(92),
        endDate: isoDateDaysAgo(2),
        dimensions: ["page"],
        rowLimit: 5000,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    }
  );
  const json = (await res.json().catch(() => ({}))) as GscQueryResponse;
  if (!res.ok) {
    return { conectado: true, erro: translateGoogleApiError("GSC", res.status, json.error?.message ?? "", token.googleEmail) };
  }
  return {
    conectado: true,
    paginas: (json.rows ?? [])
      .filter((r) => r.keys?.[0])
      .map((r) => ({ url: r.keys![0], impressoes: Math.round(r.impressions ?? 0), cliques: Math.round(r.clicks ?? 0) })),
  };
}

/**
 * Buscas dos últimos 90 dias e a página que mais apareceu em cada uma, ao vivo (nada é gravado).
 * São duas consultas: com `page` junto, a mesma busca conta uma vez por página e o total incha.
 * Por isso os números da busca vêm só de `query`; `query` + `page` (`porPagina`) serve para achar o
 * endereço e para ver quando duas páginas aparecem na mesma busca.
 */
export async function listarConsultasNoGoogle(
  supabase: SupabaseClient,
  siteId: string
): Promise<
  | { conectado: false }
  | { conectado: true; consultas: ConsultaNoGoogle[]; paginaDe: Map<string, string>; porPagina: LinhaPorPagina[] }
  | { conectado: true; erro: string }
> {
  const [config, token] = await Promise.all([
    getSiteConnectionConfig(supabase, siteId),
    getOAuthAccessTokenForSite(siteId),
  ]);
  if (!token || !config.gscSiteUrl) return { conectado: false };

  const consultar = async (dimensions: string[]) => {
    const res = await fetch(
      `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(config.gscSiteUrl!)}/searchAnalytics/query`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token.accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ startDate: isoDateDaysAgo(92), endDate: isoDateDaysAgo(2), dimensions, rowLimit: 25_000 }),
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      }
    );
    return { res, json: (await res.json().catch(() => ({}))) as GscQueryResponse };
  };

  const [porConsulta, porPagina] = await Promise.all([consultar(["query"]), consultar(["query", "page"])]);
  const falha = [porConsulta, porPagina].find((c) => !c.res.ok);
  if (falha) {
    return { conectado: true, erro: translateGoogleApiError("GSC", falha.res.status, falha.json.error?.message ?? "", token.googleEmail) };
  }

  const paginaDe = new Map<string, string>();
  for (const r of [...(porPagina.json.rows ?? [])].sort((a, b) => (b.impressions ?? 0) - (a.impressions ?? 0))) {
    const [consulta, pagina] = r.keys ?? [];
    if (consulta && pagina && !paginaDe.has(consulta)) paginaDe.set(consulta, pagina);
  }
  return {
    conectado: true,
    consultas: (porConsulta.json.rows ?? [])
      .filter((r) => r.keys?.[0])
      .map((r) => ({
        consulta: r.keys![0],
        impressoes: Math.round(r.impressions ?? 0),
        cliques: Math.round(r.clicks ?? 0),
        posicao: Number(r.position ?? 0),
      })),
    paginaDe,
    porPagina: (porPagina.json.rows ?? [])
      .filter((r) => r.keys?.[0] && r.keys[1])
      .map((r) => ({
        consulta: r.keys![0],
        url: r.keys![1],
        impressoes: Math.round(r.impressions ?? 0),
        cliques: Math.round(r.clicks ?? 0),
        posicao: Number(r.position ?? 0),
      })),
  };
}

/**
 * Dia a dia de cada página nos ~16 meses que o Google guarda, ao vivo (nada é gravado).
 * `caminhos`: página → endereços que contam como ela (o atual e os antigos).
 * `cobertura` é o período que o SITE tem no Google: página sem linha num dia coberto teve zero.
 */
export async function lerSeriesPorPagina(
  supabase: SupabaseClient,
  siteId: string,
  caminhos: Map<string, string[]>
): Promise<{ erro: string } | { series: Map<string, DiaGsc[]>; cobertura: Cobertura | null }> {
  const [config, token] = await Promise.all([
    getSiteConnectionConfig(supabase, siteId),
    getOAuthAccessTokenForSite(siteId),
  ]);
  if (!token || !config.gscSiteUrl) return { erro: "Search Console não conectado neste site." };

  const consultar = async (expressao: string | null): Promise<DiaGsc[]> => {
    const res = await fetch(
      `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(config.gscSiteUrl!)}/searchAnalytics/query`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token.accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: isoDateDaysAgo(486),
          endDate: isoDateDaysAgo(2),
          dimensions: ["date"],
          rowLimit: 1000,
          ...(expressao && {
            dimensionFilterGroups: [
              { filters: [{ dimension: "page", operator: "includingRegex", expression: expressao }] },
            ],
          }),
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      }
    );
    const json = (await res.json().catch(() => ({}))) as GscQueryResponse;
    if (!res.ok) throw new Error(translateGoogleApiError("GSC", res.status, json.error?.message ?? "", token.googleEmail));
    return (json.rows ?? [])
      .filter((r) => r.keys?.[0])
      .map((r) => ({
        metric_date: r.keys![0],
        clicks: Math.round(r.clicks ?? 0),
        impressions: Math.round(r.impressions ?? 0),
        position: r.position ?? null,
      }));
  };

  try {
    const paginas = [...caminhos.keys()];
    const [site, ...porPagina] = await Promise.all([
      consultar(null),
      ...paginas.map((p) => consultar(regexDaPagina(caminhos.get(p)!))),
    ]);
    const dias = site.map((d) => d.metric_date).sort();
    return {
      series: new Map(paginas.map((p, i) => [p, porPagina[i]])),
      cobertura: dias.length > 0 ? { primeiro: dias[0], ultimo: dias[dias.length - 1] } : null,
    };
  } catch (err) {
    const demorou = err instanceof Error && err.name === "TimeoutError";
    return { erro: demorou || !(err instanceof Error) ? "O Google demorou para responder. Tente de novo." : err.message };
  }
}

/** Casa só com a página exata (com ou sem www, barra final, ?parâmetros ou #trecho). */
function regexDaPagina(caminhos: string[]): string {
  const opcoes = caminhos.map((c) => c.replace(/\/$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return `(?i)^https?://[^/]+(${opcoes.join("|")})/?([?#].*)?$`;
}
