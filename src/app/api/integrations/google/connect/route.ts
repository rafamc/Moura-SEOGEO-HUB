import { NextRequest, NextResponse } from "next/server";
import { isTokenEncryptionConfigured, signOAuthState } from "@/lib/crypto";
import {
  buildGoogleConsentUrl,
  getGoogleOAuthRedirectUri,
  isGoogleOAuthConfigured,
} from "@/lib/google-apis";
import { resolvePublicOrigin } from "@/lib/request-origin";
import {
  authErrorResponse,
  requireAuth,
  resolveAuthorizedSiteId,
} from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

function sanitizeReturnTo(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/onboarding";
  }
  return raw;
}

function buildRedirectWithError(
  origin: string,
  returnTo: string,
  siteId: string | null,
  code: string
): NextResponse {
  const url = new URL(returnTo, origin);
  if (siteId) url.searchParams.set("siteId", siteId);
  url.searchParams.set("google_error", code);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const origin = resolvePublicOrigin(request);
  const returnTo = sanitizeReturnTo(request.nextUrl.searchParams.get("returnTo"));
  const requestedSiteId = request.nextUrl.searchParams.get("siteId");

  try {
    // Both admin and authorized client (via has_site_access) may connect Google for their site
    const ctx = await requireAuth();
    const siteId = await resolveAuthorizedSiteId(ctx, requestedSiteId);

    if (!isGoogleOAuthConfigured()) {
      return buildRedirectWithError(origin, returnTo, siteId, "oauth_not_configured");
    }
    if (!isTokenEncryptionConfigured()) {
      return buildRedirectWithError(origin, returnTo, siteId, "encryption_key_missing");
    }

    const state = signOAuthState({
      siteId,
      userId: ctx.userId,
      returnTo,
      ts: Date.now(),
    });

    const redirectUri = getGoogleOAuthRedirectUri(origin);
    const consentUrl = buildGoogleConsentUrl({ state, redirectUri });

    return NextResponse.redirect(consentUrl);
  } catch (err) {
    if (request.headers.get("accept")?.includes("application/json")) {
      return authErrorResponse(err);
    }
    return buildRedirectWithError(origin, returnTo, requestedSiteId, "auth_required");
  }
}
