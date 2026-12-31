"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, CircleCheck, Clock, Copy, Download, Minus, TriangleAlert } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import { connectorLine, connectorStage, type ConnectorState } from "@/lib/connector-status";

const POLL_MS = 5_000;
const SENDS = ["Nome e versão dos plugins e temas", "Se cada um está ativo", "Versão do WordPress", "Visitas de robôs de IA", "Formulários enviados, ao GA4 (só se você ligar)", "Rolagem e cliques somados por página (só se você ligar)"];
const NEVER = ["Não recebe comandos do Hub", "Não pede senha de administrador", "Não altera o conteúdo nem as configurações do site"];

const SMALL_BUTTON =
  "btn-secondary rounded-full h-8 px-4 text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60";
const TEXT_BUTTON =
  "text-[12px] text-sec underline underline-offset-2 hover:text-on-surface cursor-pointer disabled:opacity-60";

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
      <span className="w-6 h-6 rounded-full bg-accent/15 border border-accent/35 text-accent-text text-[12px] font-medium flex items-center justify-center shrink-0">
        {n}
      </span>
      <div className="flex-1 min-w-0">{children}</div>
    </li>
  );
}

type Pending = "gerar" | "revogar";
const CONFIRM: Record<Pending, { text: string; button: string }> = {
  gerar: { text: "A chave atual para de funcionar na hora.", button: "Gerar outra" },
  revogar: { text: "O Hub deixa de aceitar listas deste site.", button: "Revogar" },
};

/** Passo a passo do Moura Conector (só admin; o cliente é redirecionado no middleware). */
export default function ConectorPage() {
  const { activeSite, activeSiteId, role } = useAppContext();
  const [state, setState] = useState<ConnectorState | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A chave só existe aqui, na memória da tela: ao sair ou trocar de site, some.
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const siteRef = useRef(activeSiteId);
  siteRef.current = activeSiteId;

  const load = useCallback(async () => {
    const siteId = siteRef.current;
    if (!siteId) return;
    try {
      const res = await fetch(`/api/conector/chave?siteId=${siteId}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const json = (await res.json()) as ConnectorState;
      if (siteRef.current !== siteId) return;
      setState(json);
      setError(null);
    } catch {
      if (siteRef.current === siteId) setError("Não foi possível ler a situação do conector. Recarregue a página.");
    }
  }, []);

  useEffect(() => {
    setState(null);
    setError(null);
    setNewKey(null);
    setCopied(false);
    setConfirming(null);
    void load();
  }, [activeSiteId, load]);

  // Esperando a primeira lista: confere sozinho, só com a aba visível.
  const stage = state ? connectorStage(state) : null;
  useEffect(() => {
    if (stage !== "aguardando") return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [stage, load]);

  async function run(action: Pending) {
    const siteId = activeSiteId;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/conector/chave", {
        method: action === "gerar" ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId }),
      });
      const json = (await res.json().catch(() => ({}))) as { key?: string; error?: string };
      if (!res.ok) throw new Error(json.error || "Não deu certo. Tente de novo.");
      // Trocou de site no meio: a chave não pode aparecer na tela do outro.
      if (siteRef.current !== siteId) return;
      setNewKey(json.key ?? null);
      setCopied(false);
      await load();
    } catch (err) {
      if (siteRef.current === siteId) setError(err instanceof Error ? err.message : "Não deu certo. Tente de novo.");
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  }

  async function copy() {
    if (!newKey) return;
    try {
      await navigator.clipboard.writeText(newKey);
      setCopied(true);
    } catch {
      setError("O navegador não deixou copiar. Selecione a chave e copie com Ctrl+C.");
    }
  }

  if (role !== "admin") return null;

  const active = stage !== null && stage !== "sem_chave" && stage !== "revogada";
  const StatusIcon = stage === "em_dia" ? CircleCheck : stage === "desatualizada" || stage === "revogada" ? TriangleAlert : Clock;
  const statusColor =
    stage === "em_dia" ? "text-positive" : stage === "desatualizada" || stage === "revogada" ? "text-warning" : "text-sec";

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-2">
        <Link href="/seguranca" className="inline-flex items-center gap-2 text-[12px] text-sec hover:text-on-surface w-fit">
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>Voltar para Segurança</span>
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[28px] leading-tight heading-tight text-on-surface flex items-center gap-2">
            <span>
              Instalar o Moura <em className="accent-word">Conector</em>
            </span>
            <HelpTooltip helpKey="seguranca.conector" align="left" />
          </h1>
          {activeSite && (
            <span className="glass-tile rounded-full px-3.5 py-1 text-[12px] font-medium text-positive">{activeSite.name}</span>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">
        <section aria-label="Passos de instalação" className="lg:col-span-3 flex flex-col gap-3">
          <ol className="glass-tile rounded-2xl p-5 divide-y divide-white/[.08]">
            <Step n={1}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[14px] font-medium text-on-surface">Baixe o plugin</h2>
                <a
                  href="/downloads/moura-conector.zip"
                  download
                  className="btn-amber h-8 px-4 text-[12px] font-medium inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Baixar moura-conector.zip</span>
                </a>
              </div>
            </Step>
            <Step n={2}>
              <h2 className="text-[14px] font-medium text-on-surface">Envie ao WordPress</h2>
              <p className="text-[12px] text-sec mt-0.5">Plugins &gt; Adicionar plugin &gt; Enviar plugin. Depois, ative.</p>
            </Step>
            <Step n={3}>
              <div className="flex flex-wrap items-center gap-x-2">
                <h2 className="text-[14px] font-medium text-on-surface">Cole a chave</h2>
                <span className="text-[12px] text-sec">Configurações &gt; Moura Conector.</span>
                <HelpTooltip helpKey="seguranca.conector-chave" align="left" />
              </div>
              <div className="mt-2 min-h-8 flex flex-wrap items-center gap-x-4 gap-y-2">
                {confirming ? (
                  <>
                    <span className="text-[12px] text-warning">{CONFIRM[confirming].text}</span>
                    <button type="button" disabled={busy} onClick={() => void run(confirming)} className={SMALL_BUTTON}>
                      {CONFIRM[confirming].button}
                    </button>
                    <button type="button" disabled={busy} onClick={() => setConfirming(null)} className={TEXT_BUTTON}>
                      Cancelar
                    </button>
                  </>
                ) : newKey ? (
                  <div className="w-full">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={newKey}
                        aria-label="Chave do Moura Conector"
                        onFocus={(e) => e.currentTarget.select()}
                        className="flex-1 min-w-0 h-8 rounded-full bg-surface-deep border border-white/[.12] px-4 font-mono-code text-[12px] text-on-surface"
                      />
                      <button type="button" onClick={() => void copy()} className={SMALL_BUTTON}>
                        {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                        <span>{copied ? "Copiada" : "Copiar"}</span>
                      </button>
                    </div>
                    <p className="text-[12px] text-warning mt-1.5">Copie agora: ela aparece só uma vez.</p>
                  </div>
                ) : active ? (
                  <>
                    <span className="text-[12px] text-sec">Chave já criada. Por segurança, ela não aparece de novo.</span>
                    <button type="button" onClick={() => setConfirming("gerar")} className={TEXT_BUTTON}>
                      Gerar outra chave
                    </button>
                    <button type="button" onClick={() => setConfirming("revogar")} className={TEXT_BUTTON}>
                      Revogar
                    </button>
                  </>
                ) : (
                  <button type="button" disabled={busy || !state} onClick={() => void run("gerar")} className={SMALL_BUTTON}>
                    {busy ? "Gerando..." : stage === "revogada" ? "Gerar nova chave" : "Gerar chave"}
                  </button>
                )}
              </div>
            </Step>
            <Step n={4}>
              <h2 className="text-[14px] font-medium text-on-surface">Clique em Enviar agora</h2>
              <p className="text-[12px] text-sec mt-0.5">A lista chega ao Hub em alguns segundos e a situação abaixo muda sozinha.</p>
            </Step>
          </ol>

          <p role="status" className={`flex items-center gap-2.5 px-2 text-[13px] ${error ? "text-warning" : statusColor}`}>
            {error ? (
              <TriangleAlert className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <StatusIcon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
            )}
            <span>{error ?? (state ? connectorLine(state) : "Lendo a situação...")}</span>
          </p>
        </section>

        <aside aria-label="O que ele faz" className="lg:col-span-2 glass-tile rounded-2xl p-5 flex flex-col gap-3.5">
          <h2 className="text-[18px] heading-tight text-on-surface">
            O que ele <em className="accent-word">faz</em>
          </h2>
          <div>
            <h3 className="rf-label text-positive mb-2">Envia</h3>
            <ul className="flex flex-col gap-1.5 text-[13px] text-on-surface">
              {SENDS.map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-positive shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="pt-3.5 border-t border-white/[.08]">
            <h3 className="rf-label text-on-surface-variant mb-2">Não faz</h3>
            <ul className="flex flex-col gap-1.5 text-[13px] text-sec">
              {NEVER.map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Minus className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <p className="pt-3.5 border-t border-white/[.08] text-[12px] text-sec leading-relaxed">
            A chave só permite enviar esta lista e pode ser revogada quando você quiser.
          </p>
        </aside>
      </div>
    </div>
  );
}
