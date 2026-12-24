"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAppContext } from "@/components/AppProvider";
import { ApiOnboardingWizard } from "@/components/ApiOnboardingWizard";
import { SiteMembersPanel } from "@/components/SiteMembersPanel";

function translateOAuthError(code: string, detail?: string | null): string {
  switch (code) {
    case "oauth_not_configured":
      return "Credenciais Google OAuth 2.0 (GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET) ainda não foram configuradas no servidor (.env.local / Vercel).";
    case "encryption_key_missing":
      return "Chave OAUTH_ENCRYPTION_KEY (ou TOKEN_ENCRYPTION_KEY) não configurada no servidor.";
    case "access_denied":
      return "Autorização Google cancelada. Você pode clicar em 'Conectar Conta Google' novamente quando quiser.";
    case "invalid_state":
      return detail || "Sessão de autorização expirada ou inválida. Clique em 'Conectar Conta Google' novamente.";
    case "session_mismatch":
      return "A sessão de login mudou durante a autorização Google. Faça login novamente e repita o vínculo.";
    case "exchange_failed":
      return detail || "Falha ao concluir a troca de tokens com o Google. Confira se a URI de redirecionamento está cadastrada no Google Cloud Console.";
    default:
      return detail || `Não foi possível concluir a conexão com o Google (${code}).`;
  }
}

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
