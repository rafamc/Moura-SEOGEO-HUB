import type { NextRequest } from "next/server";

/**
 * Resolves the canonical public origin (https://hub.rafaelmoura.net) cleanly
 * behind managed reverse proxies such as Hostinger LiteSpeed/Nginx/Passenger
 * or Vercel.
 *
 * Priority:
 * 1. `process.env.NEXT_PUBLIC_APP_URL` (explicit production origin)
 * 2. `x-forwarded-host` + `x-forwarded-proto` headers
 * 3. `host` header
 * 4. `request.nextUrl.origin`
 */
export function resolvePublicOrigin(request: NextRequest): string {
  const envUrl = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/$/, "");
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl;
  }

  const forwardedHost = (request.headers.get("x-forwarded-host") || "")
    .split(",")[0]
    .trim();
  const hostHeader = (request.headers.get("host") || "").split(",")[0].trim();
  const resolvedHost = forwardedHost || hostHeader;

  if (resolvedHost) {
    const forwardedProto = (request.headers.get("x-forwarded-proto") || "")
      .split(",")[0]
      .trim()
      .toLowerCase();
    const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(resolvedHost);
    const proto =
      forwardedProto === "http" || forwardedProto === "https"
        ? forwardedProto
        : isLocal
          ? "http"
          : "https";
    return `${proto}://${resolvedHost}`;
  }

  return request.nextUrl.origin.replace(/\/$/, "");
}
