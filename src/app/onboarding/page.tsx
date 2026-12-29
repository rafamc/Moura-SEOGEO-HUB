"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAppContext } from "@/components/AppProvider";
import { ApiOnboardingWizard } from "@/components/ApiOnboardingWizard";
import { SiteMembersPanel } from "@/components/SiteMembersPanel";
import { translateOAuthError } from "@/lib/google-oauth-errors";

function OnboardingContent() {
  const { activeSite, sites, setActiveSiteId, role } = useAppContext();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [oauthNotice, setOauthNotice] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const paramSiteId = searchParams.get("siteId");
    const googleStatus = searchParams.get("google");
    const googleError = searchParams.get("google_error");
    const googleDetail = searchParams.get("google_detail");

    if (paramSiteId && sites.some((s) => s.id === paramSiteId)) {
      setActiveSiteId(paramSiteId);
    }

    if (googleStatus === "connected") {
      setOauthNotice({
        type: "ok",
        text: "Conta Google conectada via OAuth 2.0! Agora selecione suas propriedades GA4 e Search Console nos seletores abaixo e clique em 'Salvar Vínculo'.",
      });
      router.replace("/onboarding", { scroll: false });
    } else if (googleError) {
      setOauthNotice({
        type: "error",
        text: translateOAuthError(googleError, googleDetail),
      });
      router.replace("/onboarding", { scroll: false });
    }
  }, [searchParams, sites, setActiveSiteId, router]);

  if (!activeSite) {
    return (
      <div className="solid-panel p-8 text-center text-[13px] text-sec">
        Carregando projeto ativo...
      </div>
    );
  }

  const isClient = role === "client";

  return (
    <div className="flex flex-col gap-8">
      {/* CABEÇALHO — rótulo + display (Stitch) */}
      <section className="flex flex-col gap-2">
        <p className="rf-label text-on-surface-variant">Integrações · {activeSite.slug}</p>
        <h1 className="rf-display text-on-surface">{isClient ? <>Conectar Conta <em className="accent-word">Google</em></> : <><em className="accent-word">Onboarding</em> &amp; APIs</>}</h1>
        <p className="text-[14px] text-sec max-w-[680px]">
          {isClient
            ? "Conecte sua conta do Google Analytics 4 e do Search Console com acesso somente-leitura, selecione suas propriedades e sincronize os dados reais."
            : "Conexão Google OAuth 2.0 (GA4 + Search Console), descoberta automática de propriedades, as 10 métricas reais e WordPress REST para o site ativo."}
        </p>
      </section>

      <ApiOnboardingWizard site={activeSite} initialNotice={oauthNotice} />

      {!isClient && <SiteMembersPanel site={activeSite} />}
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="solid-panel p-8 text-center text-[13px] text-sec">
          Carregando assistente de onboarding...
        </div>
      }
    >
      <OnboardingContent />
    </Suspense>
  );
}
