import { NextRequest, NextResponse } from "next/server";
import { verifyOAuthState } from "@/lib/crypto";
import {
  exchangeGoogleCodeForTokens,
  getGoogleOAuthRedirectUri,
  hasRequiredGoogleScopes,
  saveGoogleOAuthConnection,
} from "@/lib/google-apis";
import { resolvePublicOrigin } from "@/lib/request-origin";
import { requireAuth, resolveAuthorizedSiteId } from "@/lib/supabase/auth";

export const dynamic = "force-dynamic";

function buildReturnUrl(
  origin: string,
  returnTo: string,
  params: Record<string, string>
): URL {
  const safePath =
    returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//")
      ? returnTo
      : "/onboarding";
  const url = new URL(safePath, origin);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return url;
}

export async function GET(request: NextRequest) {
  const origin = resolvePublicOrigin(request);

  const errorParam = request.nextUrl.searchParams.get("error");
  const code = request.nextUrl.searchParams.get("code");
  const stateParam = request.nextUrl.searchParams.get("state");

  let statePayload: ReturnType<typeof verifyOAuthState> | null = null;
  if (stateParam) {
    try {
      statePayload = verifyOAuthState(stateParam);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "state_invalid";
      return NextResponse.redirect(
        buildReturnUrl(origin, "/onboarding", {
          google_error: "invalid_state",
          google_detail: msg.slice(0, 180),
        })
      );
    }
  }

  const returnTo = statePayload?.returnTo || "/onboarding";
  const targetSiteId = statePayload?.siteId || "";

  if (errorParam) {
    return NextResponse.redirect(
      buildReturnUrl(origin, returnTo, {
        ...(targetSiteId ? { siteId: targetSiteId } : {}),
        google_error: errorParam,
      })
    );
  }

  if (!code || !statePayload) {
    return NextResponse.redirect(
      buildReturnUrl(origin, returnTo, {
        ...(targetSiteId ? { siteId: targetSiteId } : {}),
        google_error: "missing_code",
      })
    );
  }

  try {
    const ctx = await requireAuth();
    // Ensure the returning session matches the user who started the flow and has access to siteId
    if (ctx.userId !== statePayload.userId) {
      return NextResponse.redirect(
        buildReturnUrl(origin, returnTo, {
          siteId: statePayload.siteId,
          google_error: "session_mismatch",
        })
      );
    }
    const authorizedSiteId = await resolveAuthorizedSiteId(ctx, statePayload.siteId);

    const redirectUri = getGoogleOAuthRedirectUri(origin);
    const exchanged = await exchangeGoogleCodeForTokens({ code, redirectUri });

    // O Google deixa desmarcar permissões: sem as duas, nada é gravado (nem parece conectado).
    if (!hasRequiredGoogleScopes(exchanged.scopes)) {
      return NextResponse.redirect(
        buildReturnUrl(origin, returnTo, { siteId: authorizedSiteId, google_error: "missing_scopes" })
      );
    }

    await saveGoogleOAuthConnection({
      siteId: authorizedSiteId,
      userId: ctx.userId,
      googleEmail: exchanged.googleEmail,
      refreshToken: exchanged.refreshToken,
      scopes: exchanged.scopes,
    });

    return NextResponse.redirect(
      buildReturnUrl(origin, returnTo, {
        siteId: authorizedSiteId,
        google: "connected",
      })
    );
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Erro inesperado ao concluir OAuth.";
    return NextResponse.redirect(
      buildReturnUrl(origin, returnTo, {
        ...(targetSiteId ? { siteId: targetSiteId } : {}),
        google_error: "exchange_failed",
        google_detail: detail.slice(0, 220),
      })
    );
  }
}
