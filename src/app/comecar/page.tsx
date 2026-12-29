"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAppContext } from "@/components/AppProvider";
import { SetupGoogle } from "@/components/setup/SetupGoogle";
import { SetupWelcome } from "@/components/setup/SetupWelcome";
import { useSiteConnection } from "@/components/setup/useSiteConnection";
import { translateOAuthError } from "@/lib/google-oauth-errors";
import { resolveGoogleStep, SETUP_LEFT_SESSION_KEY, type SetupConnection } from "@/lib/setup";

function ComecarContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { activeSite, activeSiteId, sites, setActiveSiteId, authLoading, role } = useAppContext();
  const { connection: siteConnection } = useSiteConnection(activeSiteId);

  const returnedConnected = params.get("google") === "connected";
  const errorCode = params.get("google_error");
  const isGoogleStep = params.get("passo") === "google" || returnedConnected || errorCode !== null;

  // Na volta do Google, a URL diz de qual site é a conexão.
  const paramSiteId = params.get("siteId");
  const switchingSite = !!paramSiteId && paramSiteId !== activeSiteId && sites.some((s) => s.id === paramSiteId);
  useEffect(() => {
    if (switchingSite && paramSiteId) setActiveSiteId(paramSiteId);
  }, [switchingSite, paramSiteId, setActiveSiteId]);

  let connection: SetupConnection = siteConnection;
  if (switchingSite) connection = { state: "loading" };
  else if (!authLoading && !activeSiteId) connection = { state: "error" };

  /** Saiu (por qualquer botão): o setup não reabre sozinho para este site. */
  function leaveTo(path: string) {
    if (activeSiteId) {
      window.sessionStorage.setItem(SETUP_LEFT_SESSION_KEY + activeSiteId, "1");
      void fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: activeSiteId }),
        keepalive: true,
      }).catch(() => {});
    }
    router.push(path);
  }

  if (isGoogleStep) {
    return (
      <SetupGoogle
        view={resolveGoogleStep(connection, errorCode, returnedConnected)}
        connectHref={
          activeSiteId && !switchingSite
            ? `/api/integrations/google/connect?siteId=${encodeURIComponent(activeSiteId)}&returnTo=/comecar`
            : null
        }
        technicalDetail={
          role === "admin" && errorCode ? translateOAuthError(errorCode, params.get("google_detail")) : null
        }
        onBack={() => router.push("/comecar")}
        // A tela 3 ainda não existe: a escolha das propriedades é no Onboarding.
        onContinue={(dataChosen) => leaveTo(dataChosen ? "/" : "/onboarding")}
        onLeave={() => leaveTo("/")}
      />
    );
  }

  return (
    <SetupWelcome
      domain={activeSite ? activeSite.domain.replace(/^https?:\/\//, "").replace(/\/$/, "") : "…"}
      connection={connection}
      onStart={() => router.push("/comecar?passo=google")}
      onLeave={() => leaveTo("/")}
    />
  );
}

export default function ComecarPage() {
  // useSearchParams exige Suspense no build do Next.
  return (
    <Suspense fallback={null}>
      <ComecarContent />
    </Suspense>
  );
}
