"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronLeft, ChevronRight, Eye, Monitor, Smartphone } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import { APARELHOS, MINIMO_FRASES, type Aparelho, type PaginaLeitura } from "@/lib/leitura";

interface Payload {
  paginas: PaginaLeitura[];
  ultimo: string | null;
  versaoConector: string | null;
}

// Quantas linhas cabem sem rolagem em 1366×650.
const PAGINAS_POR_VEZ = 9;

const NOMES: Record<Aparelho, string> = { celular: "Celular", computador: "Computador" };
const ICONES = { celular: Smartphone, computador: Monitor };

const numero = (n: number) => n.toLocaleString("pt-BR");
const dia = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");
const nomeDaPagina = (path: string) => (path === "/" ? "Página inicial" : path);

function Visitas({ n }: { n: number }) {
  return <span className={n >= MINIMO_FRASES ? "text-on-surface" : "text-sec"}>{numero(n)}</span>;
}

function BlocoAparelho({ aparelho, pagina }: { aparelho: Aparelho; pagina: PaginaLeitura }) {
  const Icone = ICONES[aparelho];
  const visitas = pagina.visitas[aparelho];
  const frases = pagina.frases[aparelho];
  return (
    <div className="glass-tile rounded-[14px] px-4 py-3">
      <h3 className="flex items-center gap-2 text-[13px] font-medium text-on-surface">
        <Icone className="h-4 w-4 text-sec" strokeWidth={1.5} aria-hidden="true" />
        {NOMES[aparelho]}
        <span className="ml-auto text-[12px] font-normal text-sec tabular-nums">
          {numero(visitas)} {visitas === 1 ? "visita" : "visitas"}
        </span>
      </h3>
      {visitas < MINIMO_FRASES ? (
        <p className="mt-2 text-[13px] text-on-surface-variant">
          Ainda juntando visitas: {visitas} de {MINIMO_FRASES}.
        </p>
      ) : (
        <ul className="mt-2 flex flex-col gap-1.5 text-[13px] leading-snug">
          {frases.map((f) => (
            <li key={f.texto} className="flex items-start gap-2 text-on-surface">
              {f.atencao ? (
                <Eye className="h-3.5 w-3.5 mt-0.5 shrink-0 text-warning" strokeWidth={1.75} role="img" aria-label="Vale olhar:" />
              ) : (
                <span className="mt-[7px] mx-[5px] h-1 w-1 shrink-0 rounded-full bg-current text-sec" aria-hidden="true" />
              )}
              <span>{f.texto}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function RolagemCliquesPage() {
  const { activeSiteId, activeSite, authLoading } = useAppContext();
  const [data, setData] = useState<(Payload & { siteId: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [inicio, setInicio] = useState(0);
  const siteRef = useRef(activeSiteId);
  siteRef.current = activeSiteId;

  const load = useCallback(async (siteId: string, signal?: AbortSignal) => {
    setError(null);
    try {
      const res = await fetch(`/api/leitura?siteId=${siteId}`, { cache: "no-store", signal });
      const json = (await res.json().catch(() => ({}))) as Payload & { error?: string };
      if (!res.ok) throw new Error(json.error || "Falha ao carregar a rolagem e os cliques.");
      // Trocaram de site enquanto carregava: descarta.
      if (siteRef.current === siteId) setData({ ...json, siteId });
    } catch (err) {
      if (signal?.aborted || siteRef.current !== siteId) return;
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    }
  }, []);

  useEffect(() => {
    setInicio(0);
    setEscolhida(null);
    if (authLoading || !activeSiteId) return;
    const controller = new AbortController();
    void load(activeSiteId, controller.signal);
    return () => controller.abort();
  }, [authLoading, activeSiteId, load]);

  const cabecalho = (
    <div>
      <p className="rf-label text-on-surface-variant mb-1">{activeSite?.slug} · Últimos 28 dias</p>
      <h1 className="rf-display text-on-surface flex items-center gap-2">
        <span>
          Rolagem e <em className="accent-word">cliques</em>
        </span>
        <HelpTooltip helpKey="leitura.tela" align="left" />
      </h1>
    </div>
  );

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        {cabecalho}
        <div className="solid-panel p-8 text-center space-y-4">
          <AlertTriangle className="h-8 w-8 text-accent mx-auto" aria-hidden="true" />
          <p className="text-[14px] font-medium text-on-surface">{error}</p>
          <button type="button" onClick={() => void load(activeSiteId)} className="btn-amber h-10 px-5 text-[13px] cursor-pointer">
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  if (!data || data.siteId !== activeSiteId) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-16 w-80 glass-tile rounded-xl" />
        <div className="h-96 solid-panel" />
      </div>
    );
  }

  const { paginas, ultimo, versaoConector } = data;
  const atual = paginas.find((p) => p.path === escolhida) ?? paginas[0];
  // A medição começou na versão 1.3 do plugin.
  const conectorMede = versaoConector !== null && !/^(0|1\.[0-2])(\.|$)/.test(versaoConector);
  const botao = "glass-tile rounded-lg p-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default";

  if (!atual) {
    return (
      <div className="flex flex-col gap-3">
        {cabecalho}
        <div className="solid-panel p-8 text-center space-y-2">
          <p className="text-[14px] text-on-surface">Nenhuma visita medida ainda.</p>
          <p className="text-[13px] text-on-surface-variant">
            {conectorMede
              ? "No WordPress, confira se a medição está ligada em Configurações > Moura Conector. Os números de cada dia chegam no dia seguinte."
              : "Instale o Moura Conector 1.3 ou mais novo e ligue a medição em Configurações > Moura Conector."}
          </p>
          {!conectorMede && (
            <Link href="/seguranca/conector" className="inline-block text-[13px] text-accent-text hover:underline">
              Abrir o Moura Conector
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {cabecalho}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 items-start">
        <section aria-label="Páginas" className="lg:col-span-2 solid-panel px-4 py-3">
          <table className="w-full table-fixed text-left">
            <thead>
              <tr className="border-b border-white/[.08] text-[12px] text-sec">
                <th scope="col" className="py-1.5 font-medium">
                  <span className="inline-flex items-center gap-1">Visitas por página <HelpTooltip helpKey="leitura.visitas" align="left" /></span>
                </th>
                <th scope="col" className="py-1.5 w-16 text-right font-medium">Celular</th>
                <th scope="col" className="py-1.5 w-[92px] text-right font-medium">Computador</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[.06] tabular-nums text-[12px]">
              {paginas.slice(inicio, inicio + PAGINAS_POR_VEZ).map((p) => (
                <tr key={p.path} className={`h-9 ${p === atual ? "bg-white/[.07]" : "hover:bg-white/[.04]"}`}>
                  <td className="pr-2">
                    <button
                      type="button"
                      aria-pressed={p === atual}
                      title={p.path}
                      onClick={() => setEscolhida(p.path)}
                      className={`block w-full truncate text-left cursor-pointer hover:underline ${p === atual ? "text-accent-text" : "text-on-surface"}`}
                    >
                      {nomeDaPagina(p.path)}
                    </button>
                  </td>
                  <td className="text-right"><Visitas n={p.visitas.celular} /></td>
                  <td className="text-right"><Visitas n={p.visitas.computador} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {paginas.length > PAGINAS_POR_VEZ && (
            <div className="flex items-center justify-end gap-2 pt-2 text-[12px] text-on-surface-variant tabular-nums">
              {inicio + 1}–{Math.min(inicio + PAGINAS_POR_VEZ, paginas.length)} de {paginas.length}
              <button type="button" aria-label="Páginas anteriores" disabled={inicio === 0} onClick={() => setInicio(inicio - PAGINAS_POR_VEZ)} className={botao}>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" aria-label="Próximas páginas" disabled={inicio + PAGINAS_POR_VEZ >= paginas.length} onClick={() => setInicio(inicio + PAGINAS_POR_VEZ)} className={botao}>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>

        <section aria-label="O que as visitas fazem" className="lg:col-span-3 solid-panel px-4 py-3 flex flex-col gap-3">
          <h2 className="text-[14px] font-medium text-on-surface flex items-center gap-1.5 min-w-0">
            <span className="truncate" title={atual.path}>{nomeDaPagina(atual.path)}</span>
            <HelpTooltip helpKey="leitura.frases" align="right" />
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
            {APARELHOS.map((a) => <BlocoAparelho key={a} aparelho={a} pagina={atual} />)}
          </div>
          {atual.comparacoes.length > 0 && (
            <div className="flex flex-col gap-1 text-[13px] text-on-surface">
              {atual.comparacoes.map((c) => <p key={c}>{c}</p>)}
            </div>
          )}
          {atual.diasFora.length > 0 && (
            <p className="text-[12px] text-warning flex items-center gap-1.5">
              <span>
                Fora da conta, por números estranhos:{" "}
                {atual.diasFora.slice(0, 5).map((f) => `${dia(f.day)} (${NOMES[f.device].toLowerCase()})`).join(", ")}
                {atual.diasFora.length > 5 && ` e mais ${atual.diasFora.length - 5}`}.
              </span>
              <HelpTooltip helpKey="leitura.fora" align="right" side="top" />
            </p>
          )}
        </section>
      </div>
      {ultimo && (
        <p className="text-[12px] text-on-surface-variant flex items-center gap-1.5">
          Só somas, sem identificar ninguém. Último dia recebido: {dia(ultimo)}.
          <HelpTooltip helpKey="leitura.privacidade" side="top" />
        </p>
      )}
    </div>
  );
}
