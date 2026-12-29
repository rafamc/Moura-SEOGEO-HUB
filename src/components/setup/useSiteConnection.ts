"use client";

import { useEffect, useState } from "react";
import { getConnectorHealth, getGoogleExpiry } from "@/lib/connector-health";
import type { SetupConnection } from "@/lib/setup";
import type { GoogleOAuthConnectionStatus, SiteConnectionConfig } from "@/lib/types";

const LOADING: SetupConnection = { state: "loading" };

/**
 * Status de conexão do site ativo (mesma rota do Onboarding).
 * `stale` = o que está na tela é de antes da última navegação.
 */
export function useSiteConnection(siteId: string, refreshKey = "") {
  const [result, setResult] = useState<{
    siteId: string;
    refreshKey: string;
    value: SetupConnection;
  } | null>(null);

  useEffect(() => {
    if (!siteId) return;
    let alive = true;
    async function load() {
      let value: SetupConnection;
      try {
        const res = await fetch(`/api/integrations/credentials?siteId=${encodeURIComponent(siteId)}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("status indisponível");
        const json = (await res.json()) as {
          googleOAuth: GoogleOAuthConnectionStatus;
          siteConfig: SiteConnectionConfig;
        };
        value = {
          state: "ready",
          googleStatus: json.googleOAuth.status,
          connectors: getConnectorHealth(json.googleOAuth, json.siteConfig),
          googleEmail: json.googleOAuth.googleEmail,
          expiry: getGoogleExpiry(json.googleOAuth),
        };
      } catch {
        value = { state: "error" };
      }
      if (alive) setResult({ siteId, refreshKey, value });
    }
    void load();
    return () => {
      alive = false;
    };
  }, [siteId, refreshKey]);

  const sameSite = result?.siteId === siteId;
  return {
    connection: sameSite ? result.value : LOADING,
    stale: !sameSite || result.refreshKey !== refreshKey,
  };
}
