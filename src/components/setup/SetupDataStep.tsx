"use client";

import { useEffect, useRef, useState } from "react";
import { SetupData } from "@/components/setup/SetupData";
import { SetupDone } from "@/components/setup/SetupDone";
import { getGoogleExpiry } from "@/lib/connector-health";
import {
  buildGa4Picker,
  buildGscPicker,
  buildResultRows,
  initialChoice,
  siteHost,
  type Picker,
  type ResultRow,
} from "@/lib/setup-data";
import type {
  GoogleOAuthConnectionStatus,
  GooglePropertiesDiscoveryResult,
  GoogleTestResult,
  SiteConnectionConfig,
} from "@/lib/types";

interface SetupDataStepProps {
  /** Vazio = ainda não se sabe qual é o site. */
  siteId: string;
  domain: string;
  connectHref: string | null;
  /** A conta Google caiu ou nunca conectou: volta para a tela 2. */
  onNotConnected: () => void;
  onBack: () => void;
  onFinish: () => void;
  onLeave: () => void;
}

interface Lists {
  ga4: Picker;
  gsc: Picker;
  email: string | null;
  /** Dias até a conexão Google vencer; null = sem data. */
  daysLeft: number | null;
}

const LOADING: Lists = { ga4: { state: "carregando" }, gsc: { state: "carregando" }, email: null, daysLeft: null };

async function readJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store", ...init });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

function post(body: unknown): RequestInit {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

/** Telas 3 e 4: busca as listas, grava a escolha, confere com o Google e mostra o resultado. */
export function SetupDataStep({ siteId, domain, onNotConnected, onFinish, ...screen }: SetupDataStepProps) {
  const [lists, setLists] = useState<Lists>(LOADING);
  const [attempt, setAttempt] = useState(0);
  const [ga4Id, setGa4Id] = useState<string | null>(null);
  const [gscId, setGscId] = useState<string | null>(null);
  // "Não conectar agora" é diferente de não ter marcado nada: apaga o que estava salvo.
  const [skipped, setSkipped] = useState({ ga4: false, gsc: false });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [result, setResult] = useState<ResultRow[] | null>(null);

  const notConnectedRef = useRef(onNotConnected);
  notConnectedRef.current = onNotConnected;

  useEffect(() => {
    if (!siteId) return;
    let alive = true;
    setLists(LOADING);

    async function load() {
      const query = `?siteId=${encodeURIComponent(siteId)}`;
      const [saved, found] = await Promise.all([
        readJson<{ googleOAuth: GoogleOAuthConnectionStatus; siteConfig: SiteConnectionConfig }>(
          `/api/integrations/credentials${query}`
        ),
        readJson<GooglePropertiesDiscoveryResult>(`/api/integrations/google/properties${query}`),
      ]);
      if (!alive) return;

      const lost =
        saved && (saved.googleOAuth.status !== "connected" || getGoogleExpiry(saved.googleOAuth)?.state === "expirada");
      if (lost) {
        notConnectedRef.current();
        return;
      }

      const host = siteHost(domain);
      const ga4 = buildGa4Picker(found?.ga4Properties ?? [], found ? found.ga4Error : "falha", host);
      const gsc = buildGscPicker(found?.gscProperties ?? [], found ? found.gscError : "falha", host);
      const config = saved?.siteConfig;
      setLists({
        ga4,
        gsc,
        email: saved?.googleOAuth.googleEmail ?? found?.googleEmail ?? null,
        daysLeft: saved ? (getGoogleExpiry(saved.googleOAuth)?.daysLeft ?? null) : null,
      });
      setSkipped({ ga4: false, gsc: false });
      setGa4Id(initialChoice(ga4, config?.ga4PropertyId ?? null));
      setGscId(initialChoice(gsc, config?.gscSiteUrlSaved ? config.gscSiteUrl : null));
    }

    void load();
    return () => {
      alive = false;
    };
  }, [siteId, domain, attempt]);

  async function save() {
    setSaving(true);
    setSaveError(false);

    // 1. Gravar. Chave ausente no JSON = a rota não mexe naquele campo; null = apaga.
    const stored = await readJson(
      "/api/integrations/credentials",
      post({
        siteId,
        ga4PropertyId: skipped.ga4 ? null : (ga4Id ?? undefined),
        gscSiteUrl: skipped.gsc ? null : (gscId ?? undefined),
      })
    );
    if (!stored) {
      setSaveError(true);
      setSaving(false);
      return;
    }

    // 2. Conferir. syncData grava o "funcionou" e já traz os primeiros números.
    const test = await readJson<{ result: GoogleTestResult }>(
      "/api/integrations/test-google",
      // O que ficou sem escolha não é lido (a busca tem um endereço padrão pelo domínio).
      post({ siteId, syncData: true, skip: [...(ga4Id ? [] : ["ga4"]), ...(gscId ? [] : ["gsc"])] })
    );

    const title = (picker: Picker, id: string | null) =>
      picker.state === "lista" ? (picker.options.find((o) => o.id === id)?.title ?? null) : null;
    setResult(
      buildResultRows({ choice: title(lists.ga4, ga4Id) }, { choice: title(lists.gsc, gscId) }, test?.result ?? null)
    );
    setSaving(false);
  }

  if (result) {
    return (
      <SetupDone
        domain={siteHost(domain)}
        rows={result}
        daysLeft={lists.daysLeft}
        onChooseAgain={() => setResult(null)}
        onFinish={onFinish}
        onLeave={screen.onLeave}
      />
    );
  }

  return (
    <SetupData
      {...screen}
      domain={siteHost(domain)}
      email={lists.email}
      ga4={lists.ga4}
      gsc={lists.gsc}
      ga4Id={ga4Id}
      gscId={gscId}
      saving={saving}
      saveError={saveError}
      ga4Skipped={skipped.ga4}
      gscSkipped={skipped.gsc}
      onSelectGa4={(id) => {
        setGa4Id(id);
        setSkipped((s) => ({ ...s, ga4: false }));
      }}
      onSelectGsc={(id) => {
        setGscId(id);
        setSkipped((s) => ({ ...s, gsc: false }));
      }}
      onSkipGa4={() => {
        setGa4Id(null);
        setSkipped((s) => ({ ...s, ga4: true }));
      }}
      onSkipGsc={() => {
        setGscId(null);
        setSkipped((s) => ({ ...s, gsc: true }));
      }}
      onRetry={() => setAttempt((n) => n + 1)}
      onSave={() => void save()}
    />
  );
}
