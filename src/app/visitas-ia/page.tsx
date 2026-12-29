"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import type { HelpKey } from "@/lib/help-content";
import { SEM_PAGINA, type OrigemIa, type VisitasIa } from "@/lib/ai-pages";

interface Payload {
  visitas: VisitasIa;
  ga4Conectado: boolean;
}

// Quantas páginas cabem sem rolagem em 1366×650.
const POR_VEZ = 5;

const numero = (n: number) => n.toLocaleString("pt-BR");

function Numero({ rotulo, valor, helpKey }: { rotulo: string; valor: number | null; helpKey: HelpKey }) {
  return (
    <div className="glass-tile rounded-[14px] px-5 py-3">
      <p className="rf-label text-on-surface-variant flex items-center gap-1.5">
        {rotulo} <HelpTooltip helpKey={helpKey} align="left" />
      </p>
      <p className="rf-kpi text-on-surface mt-1">{valor === null ? "–" : numero(valor)}</p>
    </div>
  );
}

function Aviso({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="solid-panel p-8 text-center space-y-2">
      <p className="text-[14px] text-on-surface">{titulo}</p>
      <div className="text-[13px] text-on-surface-variant">{children}</div>
    </div>
  );
}

function Paginas({ origem }: { origem: OrigemIa }) {
  const [inicio, setInicio] = useState(0);
  const visiveis = origem.paginas.slice(inicio, inicio + POR_VEZ);

  if (origem.paginas.length === 0) {
    return (
      <p className="text-[13px] text-sec py-6">
        Ainda não sabemos em quais páginas essas visitas entraram. Sincronize o site de novo para trazer essa informação.
      </p>
    );
  }

  return (
    <>
      <table className="w-full table-fixed text-left">
        <thead>
          <tr className="border-b border-white/[.08] text-[12px] text-sec">
            <th scope="col" className="py-2 font-medium">Página de entrada</th>
            <th scope="col" className="py-2 w-20 text-right font-medium">Sessões</th>
            <th scope="col" className="py-2 w-20 text-right font-medium">Contatos</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[.06] tabular-nums text-[13px]">
          {visiveis.map((p) => {
            const nome = p.pagina === SEM_PAGINA ? "Página não identificada" : p.titulo ?? (p.pagina === "/" ? "Página inicial" : p.pagina);
            return (
              <tr key={p.pagina} className="h-11">
                <td className="pr-3" title={p.pagina}>
                  <span className="block truncate text-on-surface">{nome}</span>
                  {p.pagina !== SEM_PAGINA && nome !== p.pagina && (
                    <span className="block truncate font-mono-code text-[11px] text-on-surface-variant">{p.pagina}</span>
                  )}
                </td>
                <td className="text-right text-on-surface">{numero(p.sessoes)}</td>
                <td className="text-right font-medium text-accent-text">{numero(p.contatos)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {origem.paginas.length > POR_VEZ && (
        <div className="flex items-center justify-end gap-2 pt-2 text-[12px] text-on-surface-variant tabular-nums">
          {inicio + 1}–{inicio + visiveis.length} de {origem.paginas.length}
          <button type="button" aria-label="Páginas anteriores" disabled={inicio === 0} onClick={() => setInicio(inicio - POR_VEZ)} className="glass-tile rounded-lg p-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Próximas páginas" disabled={inicio + POR_VEZ >= origem.paginas.length} onClick={() => setInicio(inicio + POR_VEZ)} className="glass-tile rounded-lg p-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
}

export default function VisitasIaPage() {
  const { activeSiteId, activeSite, authLoading } = useAppContext();
  const [data, setData] = useState<(Payload & { siteId: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [escolhida, setEscolhida] = useState<string | null>(null);

  const load = useCallback(async (siteId: string, signal?: AbortSignal) => {
    setError(null);
    try {
      const res = await fetch(`/api/visitas-ia?siteId=${siteId}`, { cache: "no-store", signal });
      if (!res.ok) throw new Error("Falha ao carregar as visitas de IA.");
      setData({ ...((await res.json()) as Payload), siteId });
    } catch (err) {
      if (signal?.aborted) return;
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    }
  }, []);

  useEffect(() => {
    if (authLoading || !activeSiteId) return;
    // Trocar de site cancela o pedido anterior, para não mostrar o número de um cliente a outro.
    const controller = new AbortController();
    void load(activeSiteId, controller.signal);
    return () => controller.abort();
  }, [authLoading, activeSiteId, load]);

  if (error) {
    return (
      <div className="solid-panel p-8 text-center space-y-4">
        <AlertTriangle className="h-8 w-8 text-accent mx-auto" aria-hidden="true" />
        <p className="text-[14px] font-medium text-on-surface">{error}</p>
        <button type="button" onClick={() => void load(activeSiteId)} className="btn-amber h-10 px-5 text-[13px] cursor-pointer">
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!data || data.siteId !== activeSiteId) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-16 w-80 glass-tile rounded-xl" />
        <div className="h-24 glass-tile rounded-[14px]" />
        <div className="h-80 solid-panel" />
      </div>
    );
  }

  const { total, origens } = data.visitas;
  const atual = origens.find((o) => o.nome === escolhida) ?? total;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <p className="rf-label text-on-surface-variant mb-1">{activeSite?.slug} · Google Analytics</p>
          <h1 className="rf-display text-on-surface">
            Visitas de <em className="accent-word">IA</em>
          </h1>
        </div>
        <p className="text-[13px] text-sec flex items-center gap-1.5">
          Últimos 28 dias <HelpTooltip helpKey="ia.periodo" align="right" />
        </p>
      </div>

      {origens.length === 0 ? (
        data.ga4Conectado ? (
          <Aviso titulo="Nenhuma visita vinda de IA nos últimos 28 dias.">
            Isso é comum em sites que as IAs ainda citam pouco. Se o site nunca foi sincronizado, sincronize primeiro.
          </Aviso>
        ) : (
          <Aviso titulo="Este site ainda não está ligado ao Google Analytics.">
            <Link href="/onboarding" className="btn-amber inline-flex items-center h-10 px-5 text-[13px] mt-2">
              Conectar Google
            </Link>
          </Aviso>
        )
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Numero rotulo="Sessões" valor={total.sessoes} helpKey="ia.sessoes" />
            <Numero rotulo="Contatos" valor={total.contatos} helpKey="ia.contatos" />
            <Numero rotulo="Páginas" valor={total.paginas.length ? total.paginas.filter((p) => p.pagina !== SEM_PAGINA).length : null} helpKey="ia.paginas" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <section className="solid-panel px-4 py-3 lg:col-span-4">
              <h2 className="rf-label text-on-surface-variant flex items-center gap-1.5 mb-2">
                De qual IA <HelpTooltip helpKey="ia.origens" align="left" />
              </h2>
              <ul className="flex flex-col gap-1">
                {[total, ...origens].map((o) => (
                  <li key={o.nome}>
                    <button
                      type="button"
                      aria-pressed={o === atual}
                      onClick={() => setEscolhida(o.nome)}
                      className={`w-full flex items-center justify-between gap-3 rounded-lg border px-3 py-1.5 text-[13px] cursor-pointer ${
                        o === atual ? "border-accent bg-white/[.07] text-on-surface" : "border-transparent text-sec hover:bg-white/[.04]"
                      }`}
                    >
                      <span className="truncate">{o.nome}</span>
                      <span className="tabular-nums">{numero(o.sessoes)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section className="solid-panel px-4 py-3 lg:col-span-8">
              {/* key: trocar de IA ou de site volta para a primeira página da tabela. */}
              <Paginas key={`${activeSiteId}-${atual.nome}`} origem={atual} />
            </section>
          </div>
        </>
      )}
    </div>
  );
}
