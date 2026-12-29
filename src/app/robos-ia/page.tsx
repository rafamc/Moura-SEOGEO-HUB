"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Papa from "papaparse";
import { AlertTriangle, ChevronLeft, ChevronRight, Upload } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import type { HelpKey } from "@/lib/help-content";
import { normalizeDomain } from "@/lib/bridge-ids";
import { LIMITE_CSV_HOSTINGER, lerLogHostinger, type ResumoRobo, type ResumoRobos, type TipoRobo } from "@/lib/robos-ia";

interface Payload {
  resumo: ResumoRobos;
  versaoConector: string | null;
}

// Quantas linhas cabem sem rolagem em 1366×650.
const ROBOS_POR_VEZ = 6;
const PAGINAS_POR_VEZ = 6;

const TIPOS: Record<TipoRobo, string> = { treino: "Treino", busca: "Busca", usuario: "A pedido" };

const numero = (n: number) => n.toLocaleString("pt-BR");
const quando = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");

/** "Confirmado" só quando todas as visitas batem com a lista oficial. */
function selo({ conferidas: c }: ResumoRobo): { texto: string; cor: string } {
  if (c.nao > 0 && c.sim > 0) return { texto: `${numero(c.nao)} não confirmadas`, cor: "text-warning" };
  if (c.nao > 0) return { texto: "Não confirmado", cor: "text-warning" };
  if (c.sim > 0 && c.sem_lista === 0) return { texto: "Confirmado", cor: "text-positive" };
  if (c.sim > 0) return { texto: "Parte confirmada", cor: "text-sec" };
  return { texto: "Sem lista", cor: "text-sec" };
}

function Numero({ rotulo, valor, helpKey }: { rotulo: string; valor: React.ReactNode; helpKey: HelpKey }) {
  return (
    <div className="glass-tile rounded-[14px] px-5 py-2">
      <p className="rf-label text-on-surface-variant flex items-center gap-1.5">
        {rotulo} <HelpTooltip helpKey={helpKey} align="left" />
      </p>
      <p className="rf-kpi text-on-surface mt-1 whitespace-nowrap">{valor}</p>
    </div>
  );
}

function Passador({ inicio, porVez, total, nome, ir }: { inicio: number; porVez: number; total: number; nome: string; ir: (n: number) => void }) {
  if (total <= porVez) return null;
  const botao = "glass-tile rounded-lg p-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default";
  return (
    <div className="flex items-center justify-end gap-2 pt-2 text-[12px] text-on-surface-variant tabular-nums">
      {inicio + 1}–{Math.min(inicio + porVez, total)} de {total}
      <button type="button" aria-label={`${nome}: anteriores`} disabled={inicio === 0} onClick={() => ir(inicio - porVez)} className={botao}>
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <button type="button" aria-label={`${nome}: próximos`} disabled={inicio + porVez >= total} onClick={() => ir(inicio + porVez)} className={botao}>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function Paginas({ robo }: { robo: ResumoRobo }) {
  const [inicio, setInicio] = useState(0);
  return (
    <>
      <h2 className="rf-label text-on-surface-variant flex items-center gap-1.5">
        O que o {robo.id} pediu <HelpTooltip helpKey="robos.paginas" align="right" />
      </h2>
      <table className="w-full table-fixed text-left">
        <thead>
          <tr className="border-b border-white/[.08] text-[12px] text-sec">
            <th scope="col" className="py-1.5 font-medium">Página</th>
            <th scope="col" className="py-1.5 w-14 text-right font-medium">Visitas</th>
            <th scope="col" className="py-1.5 w-[68px] text-right font-medium">Barradas</th>
            <th scope="col" className="py-1.5 w-[88px] text-right font-medium">Última</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[.06] tabular-nums text-[12px]">
          {robo.paginas.slice(inicio, inicio + PAGINAS_POR_VEZ).map((p) => (
            <tr key={p.path} className="h-9">
              <td className="pr-2">
                <span className="block truncate font-mono-code text-on-surface" title={p.path}>{p.path}</span>
              </td>
              <td className="text-right text-on-surface">{numero(p.visitas)}</td>
              <td className={`text-right ${p.barradas ? "text-warning" : "text-sec"}`}>{numero(p.barradas)}</td>
              <td className="text-right text-sec whitespace-nowrap">{quando(p.ultima)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Passador inicio={inicio} porVez={PAGINAS_POR_VEZ} total={robo.paginas.length} nome="Páginas" ir={setInicio} />
    </>
  );
}

export default function RobosIaPage() {
  const { activeSiteId, activeSite, authLoading } = useAppContext();
  const [data, setData] = useState<(Payload & { siteId: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ siteId: string; texto: string; ruim: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [inicio, setInicio] = useState(0);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const siteRef = useRef(activeSiteId);
  siteRef.current = activeSiteId;

  const load = useCallback(async (siteId: string, signal?: AbortSignal) => {
    setError(null);
    try {
      const res = await fetch(`/api/robos-ia?siteId=${siteId}`, { cache: "no-store", signal });
      const json = (await res.json().catch(() => ({}))) as Payload & { error?: string };
      if (!res.ok) throw new Error(json.error || "Falha ao carregar os robôs de IA.");
      // Trocaram de site enquanto carregava: descarta.
      if (siteRef.current === siteId) setData({ ...json, siteId });
    } catch (err) {
      if (signal?.aborted || siteRef.current !== siteId) return;
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    }
  }, []);

  useEffect(() => {
    setInicio(0);
    if (authLoading || !activeSiteId) return;
    const controller = new AbortController();
    void load(activeSiteId, controller.signal);
    return () => controller.abort();
  }, [authLoading, activeSiteId, load]);

  async function importar(arquivo: File) {
    const siteId = activeSiteId;
    const dominio = normalizeDomain(activeSite?.domain ?? "");
    const dizer = (texto: string, ruim = false) => setAviso({ siteId, texto, ruim });
    setEnviando(true);
    setAviso(null);
    try {
      const csv = Papa.parse<Record<string, string>>(await arquivo.text(), { header: true, skipEmptyLines: true });
      const lido = lerLogHostinger(csv.data);
      if ("erro" in lido) return dizer(lido.erro, true);
      if (!lido.hosts.includes(dominio)) return dizer(`Este arquivo não é de ${dominio}. Confira o site escolhido no Hub.`, true);
      if (lido.visitas.length === 0) return dizer("Nenhum robô de IA neste arquivo.");
      const res = await fetch("/api/robos-ia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId, hosts: lido.hosts, visitas: lido.visitas }),
      });
      const json = (await res.json().catch(() => ({}))) as { gravadas?: number; error?: string };
      if (!res.ok) throw new Error(json.error || "Não consegui importar o arquivo.");
      const cortado = lido.linhas >= LIMITE_CSV_HOSTINGER;
      dizer(
        `${json.gravadas === 1 ? "1 visita de robô importada" : `${numero(json.gravadas ?? 0)} visitas de robôs importadas`}, de ${quando(lido.de)} a ${quando(lido.ate)}.` +
          (cortado ? " O arquivo chegou ao limite de linhas da Hostinger e pode estar cortado: use 24 horas." : ""),
        cortado
      );
      await load(siteId);
    } catch (err) {
      dizer(err instanceof Error ? err.message : "Erro inesperado.", true);
    } finally {
      setEnviando(false);
    }
  }

  const cabecalho = (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
      <div>
        <p className="rf-label text-on-surface-variant mb-1">{activeSite?.slug} · Últimos 30 dias</p>
        <h1 className="rf-display text-on-surface">
          Robôs de <em className="accent-word">IA</em>
        </h1>
      </div>
      <div className="flex items-center gap-2">
        <input
          ref={arquivoRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          aria-label="Arquivo de log da Hostinger"
          onChange={(e) => {
            const arquivo = e.target.files?.[0];
            // Limpa para poder escolher o mesmo arquivo de novo.
            e.target.value = "";
            if (arquivo) void importar(arquivo);
          }}
        />
        <button
          type="button"
          onClick={() => arquivoRef.current?.click()}
          disabled={authLoading || !activeSiteId || enviando}
          className="btn-amber inline-flex items-center gap-2 h-10 px-5 text-[13px] cursor-pointer disabled:opacity-50 disabled:cursor-default"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
          {enviando ? "Importando…" : "Importar log"}
        </button>
        <HelpTooltip helpKey="robos.importar" align="right" />
      </div>
    </div>
  );

  const recado = aviso?.siteId === activeSiteId && (
    <p role="status" className={`text-[13px] ${aviso.ruim ? "text-warning" : "text-positive"}`}>{aviso.texto}</p>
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
        <div className="h-20 glass-tile rounded-[14px]" />
        <div className="h-80 solid-panel" />
      </div>
    );
  }

  const { resumo, versaoConector } = data;
  const atual = resumo.robos.find((r) => r.id === escolhido) ?? resumo.robos[0];
  // A contagem de robôs começou na versão 1.1 do plugin.
  const conectorConta = versaoConector !== null && !/^(0|1\.0)(\.|$)/.test(versaoConector);

  return (
    <div className="flex flex-col gap-3">
      {cabecalho}
      {recado}

      {!atual ? (
        <div className="solid-panel p-8 text-center space-y-2">
          <p className="text-[14px] text-on-surface">Nenhuma visita de robô de IA registrada ainda.</p>
          <p className="text-[13px] text-on-surface-variant">
            {conectorConta
              ? "O Moura Conector já está contando: as visitas chegam no próximo envio diário."
              : "Site na Hostinger: importe o log. Outra hospedagem: instale o Moura Conector 1.1 ou mais novo."}
          </p>
          {!conectorConta && (
            <Link href="/seguranca/conector" className="inline-block text-[13px] text-accent-text hover:underline">
              Abrir o Moura Conector
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Numero rotulo="Visitas" valor={numero(resumo.visitas)} helpKey="robos.visitas" />
            <Numero rotulo="Robôs" valor={numero(resumo.robos.length)} helpKey="robos.robos" />
            <Numero rotulo="Barradas" valor={numero(resumo.barradas)} helpKey="robos.barradas" />
            <Numero rotulo="Última visita" valor={
                resumo.ultima ? (
                  <>
                    {quando(resumo.ultima).split(" ")[0]}{" "}
                    <span className="text-[16px] text-sec">{quando(resumo.ultima).split(" ")[1]}</span>
                  </>
                ) : "–"
              } helpKey="robos.ultima" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
            <section aria-label="Robôs" className="solid-panel px-4 py-3">
              <table className="w-full table-fixed text-left">
                <thead>
                  <tr className="border-b border-white/[.08] text-[12px] text-sec">
                    <th scope="col" className="py-1.5 font-medium">Robô</th>
                    <th scope="col" className="py-1.5 w-[84px] font-medium">
                      <span className="inline-flex items-center gap-1">Tipo <HelpTooltip helpKey="robos.tipo" /></span>
                    </th>
                    <th scope="col" className="py-1.5 w-14 text-right font-medium">Visitas</th>
                    <th scope="col" className="py-1.5 w-[68px] text-right font-medium">Barradas</th>
                    <th scope="col" className="py-1.5 w-[132px] pl-4 font-medium">
                      <span className="inline-flex items-center gap-1">Verdadeiro <HelpTooltip helpKey="robos.conferido" align="right" /></span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[.06] tabular-nums text-[12px]">
                  {resumo.robos.slice(inicio, inicio + ROBOS_POR_VEZ).map((r) => {
                    const s = selo(r);
                    return (
                      <tr key={r.id} className={`h-9 ${r === atual ? "bg-white/[.07]" : "hover:bg-white/[.04]"}`}>
                        <td className="pr-2">
                          <button
                            type="button"
                            aria-pressed={r === atual}
                            title={`${r.id} (${r.empresa})`}
                            onClick={() => setEscolhido(r.id)}
                            className={`block w-full truncate text-left cursor-pointer hover:underline ${r === atual ? "text-accent-text" : "text-on-surface"}`}
                          >
                            {r.id}
                          </button>
                        </td>
                        <td className="text-sec">{r.tipo ? TIPOS[r.tipo] : "–"}</td>
                        <td className="text-right text-on-surface">{numero(r.visitas)}</td>
                        <td className={`text-right ${r.barradas ? "text-warning" : "text-sec"}`}>{numero(r.barradas)}</td>
                        <td className={`pl-4 truncate ${s.cor}`}>{s.texto}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <Passador inicio={inicio} porVez={ROBOS_POR_VEZ} total={resumo.robos.length} nome="Robôs" ir={setInicio} />
            </section>

            <section aria-label="Páginas" className="solid-panel px-4 py-3">
              {/* key: trocar de robô ou de site volta para o começo da lista. */}
              <Paginas key={`${activeSiteId}-${atual.id}`} robo={atual} />
            </section>
          </div>

          <p className="text-[12px] text-on-surface-variant flex items-center gap-1.5">
            Contagem parcial: não inclui páginas entregues pelo cache. Fonte:{" "}
            {resumo.fontes.map((f) => (f === "log" ? "log da hospedagem" : "Moura Conector")).join(" e ")}.
            <HelpTooltip helpKey="robos.parcial" side="top" />
          </p>
        </>
      )}
    </div>
  );
}
