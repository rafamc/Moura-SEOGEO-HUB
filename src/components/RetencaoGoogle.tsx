"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { HelpTooltip } from "@/components/HelpTooltip";
import { normalizeDomain } from "@/lib/bridge-ids";
import { RETENTION_DAYS, type RetentionSite, type RetentionState } from "@/lib/google-retention";

const URGENT: RetentionState[] = ["vencido", "vencendo"];
/** Quem tem prazo correndo aparece primeiro. */
const ORDER: RetentionState[] = ["vencido", "vencendo", "no_prazo", "sem_conexao", "apagado", "conectado"];

function date(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString("pt-BR") : "—";
}

function status(s: RetentionSite): string {
  if (s.state === "conectado") return "Conectado: nada a apagar.";
  if (s.state === "apagado") return `Dados apagados em ${date(s.purgedAt)}.`;
  if (s.state === "sem_conexao") return "Sem conexão Google e sem prazo correndo.";
  const since = `Desconectado em ${date(s.disconnectedAt)}.`;
  if (s.state === "vencido") return `${since} Prazo vencido em ${date(s.deadline)}: apague agora.`;
  return `${since} Apagar até ${date(s.deadline)} (${s.daysLeft} ${s.daysLeft === 1 ? "dia" : "dias"}).`;
}

async function fetchSites(): Promise<RetentionSite[]> {
  const res = await fetch("/api/retencao", { cache: "no-store" });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Erro ao consultar os prazos.");
  return json.sites as RetentionSite[];
}

/** Aviso no Painel (só admin): aparece quando algum prazo está perto ou venceu. */
export function RetencaoAviso() {
  const [urgent, setUrgent] = useState<RetentionSite[]>([]);

  useEffect(() => {
    fetchSites()
      .then((sites) => setUrgent(sites.filter((s) => URGENT.includes(s.state))))
      .catch(() => {}); // o erro aparece no quadro, em Dados
  }, []);

  if (urgent.length === 0) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl border border-warning/60 bg-warning/12 px-4 py-3 text-[13px] text-warning">
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>
        Prazo de exclusão de dados do Google {urgent.some((s) => s.state === "vencido") ? "vencido" : "perto"}:{" "}
        {urgent.map((s) => s.domain).join(", ")}.
      </span>
      <HelpTooltip helpKey="retencao.aviso" align="left" />
      <Link href="/dados#retencao" className="ml-auto underline text-on-surface">
        Ver em Dados
      </Link>
    </div>
  );
}

export function RetencaoPanel() {
  const [sites, setSites] = useState<RetentionSite[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    return fetchSites()
      .then(setSites)
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function open(siteId: string | null) {
    setConfirming(siteId);
    setTyped("");
    setError(null);
    setDone(null);
  }

  async function purge(site: RetentionSite) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/retencao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: site.id, confirmDomain: typed }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Não foi possível apagar.");
      open(null);
      setDone(`${site.domain}: ${json.deleted} linhas apagadas.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível apagar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="retencao" className="solid-panel p-6 flex flex-col gap-4">
      <div>
        <h2 className="text-[22px] font-normal text-on-surface flex items-center gap-2">
          Exclusão de dados do Google
          <HelpTooltip helpKey="retencao.quadro" align="left" />
        </h2>
        <div className="h-px w-12 bg-accent mt-2" />
        <p className="mt-3 text-[13px] text-sec max-w-[720px]">
          Vale para todos os sites. A política promete apagar em até {RETENTION_DAYS} dias depois do{" "}
          <strong>Desconectar</strong>, ou em até 15 dias quando o cliente pede por e-mail. Nada é apagado sozinho.
        </p>
      </div>

      {error && <p role="alert" className="text-[13px] text-warning">{error}</p>}
      {done && <p role="status" className="text-[13px] text-positive">{done}</p>}
      {!sites && !error && <p className="text-[13px] text-sec">Carregando...</p>}

      <ul className="divide-y divide-white/10">
        {sites &&
          [...sites]
            .sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state))
            .map((s) => (
              <li key={s.id} className="py-3 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[14px] text-on-surface">{s.domain}</p>
                    <p className={`text-[12px] ${URGENT.includes(s.state) ? "text-warning" : "text-on-surface-variant"}`}>
                      {status(s)}
                    </p>
                  </div>
                  {s.state !== "conectado" && confirming !== s.id && (
                    <span className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => open(s.id)}
                        className="btn-secondary h-9 px-4 text-[12px] inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Apagar dados
                      </button>
                      <HelpTooltip helpKey="retencao.apagar" align="right" />
                    </span>
                  )}
                </div>
                {confirming === s.id && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void purge(s);
                    }}
                    className="rounded-xl border border-warning/35 bg-warning/10 p-4 flex flex-col gap-3"
                  >
                    <label htmlFor={`confirm-${s.id}`} className="text-[13px] text-on-surface">
                      Isto apaga para sempre os números do Search Console e do Analytics de {s.domain}, inclusive os
                      enviados por planilha. O Google só guarda cerca de 16 meses: o que for mais antigo não volta.
                      Digite <strong>{s.domain}</strong> para confirmar.
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        id={`confirm-${s.id}`}
                        value={typed}
                        onChange={(e) => setTyped(e.target.value)}
                        autoComplete="off"
                        className="input-dark px-3 py-2 text-[13px] min-w-[240px]"
                      />
                      <button
                        type="submit"
                        disabled={busy || !typed.trim() || normalizeDomain(typed) !== s.domain}
                        className="btn-amber h-9 px-4 text-[12px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-default"
                      >
                        {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Apagar para sempre
                      </button>
                      <button type="button" onClick={() => open(null)} className="h-9 px-3 text-[12px] text-sec underline cursor-pointer">
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
              </li>
            ))}
      </ul>
    </section>
  );
}
