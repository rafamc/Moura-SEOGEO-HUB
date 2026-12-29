"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import type { HelpKey } from "@/lib/help-content";
import { csvRedirection, type PaginaQuebrada, type Resultado404 } from "@/lib/redirecionamentos";

type Estado =
  | { siteId: string; fase: "buscando" }
  | { siteId: string; fase: "erro"; mensagem: string }
  | { siteId: string; fase: "desconectado" }
  | { siteId: string; fase: "pronto"; resultado: Resultado404; destinos: Record<string, string> };

// Quantas linhas cabem sem rolagem em 1366×650.
const POR_VEZ = 5;

const numero = (n: number) => n.toLocaleString("pt-BR");

const MOTIVOS: Record<PaginaQuebrada["motivo"], string> = {
  cadastrado: "de-para já cadastrado",
  parecido: "endereço parecido",
  sem_par: "escolha o destino",
};

function Numero({ rotulo, valor, helpKey }: { rotulo: string; valor: string; helpKey: HelpKey }) {
  return (
    <div className="glass-tile rounded-[14px] px-5 py-2">
      <p className="rf-label text-on-surface-variant flex items-center gap-1.5">
        {rotulo} <HelpTooltip helpKey={helpKey} align="left" />
      </p>
      <p className="rf-kpi text-on-surface mt-1">{valor}</p>
    </div>
  );
}

function Aviso({ titulo, children }: { titulo: string; children?: React.ReactNode }) {
  return (
    <div className="solid-panel p-8 text-center space-y-2">
      <p className="text-[14px] text-on-surface">{titulo}</p>
      {children && <div className="text-[13px] text-on-surface-variant">{children}</div>}
    </div>
  );
}

export default function Erros404Page() {
  const { activeSiteId, activeSite, authLoading } = useAppContext();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [inicio, setInicio] = useState(0);

  useEffect(() => setInicio(0), [activeSiteId]);

  // O resultado de um cliente nunca aparece com outro selecionado.
  const atual = estado?.siteId === activeSiteId ? estado : null;

  async function verificar() {
    const siteId = activeSiteId;
    setInicio(0);
    setEstado({ siteId, fase: "buscando" });
    // Se trocaram de site e pediram outra verificação, a resposta antiga é descartada.
    const guardar = (novo: Estado) => setEstado((e) => (e?.siteId === siteId ? novo : e));
    try {
      const res = await fetch("/api/erros-404", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        conectado?: boolean;
        resultado?: Resultado404;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Não consegui verificar agora.");
      if (json.conectado === false) return guardar({ siteId, fase: "desconectado" });
      if (!json.resultado) throw new Error("Não consegui verificar agora.");
      const destinos = Object.fromEntries(json.resultado.quebradas.map((q) => [q.caminho, q.sugestao ?? ""]));
      guardar({ siteId, fase: "pronto", resultado: json.resultado, destinos });
    } catch (err) {
      guardar({ siteId, fase: "erro", mensagem: err instanceof Error ? err.message : "Erro inesperado." });
    }
  }

  const pronto = atual?.fase === "pronto" ? atual : null;
  const quebradas = pronto?.resultado.quebradas ?? [];
  const visiveis = quebradas.slice(inicio, inicio + POR_VEZ);
  const comDestino = quebradas
    .map((q) => ({ origem: q.caminho, destino: (pronto?.destinos[q.caminho] ?? "").trim() }))
    .filter((l) => l.destino.startsWith("/") || /^https?:\/\//i.test(l.destino));

  function baixar() {
    const url = URL.createObjectURL(new Blob([csvRedirection(comDestino)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `redirecionamentos-${activeSite?.slug ?? "site"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <p className="rf-label text-on-surface-variant mb-1">{activeSite?.slug} · Search Console</p>
          <h1 className="rf-display text-on-surface">
            Erros <em className="accent-word">404</em>
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <p className="text-[13px] text-sec">Últimos 90 dias</p>
          <button
            type="button"
            onClick={() => void verificar()}
            disabled={authLoading || !activeSiteId || atual?.fase === "buscando"}
            className="btn-amber inline-flex items-center gap-2 h-10 px-5 text-[13px] cursor-pointer disabled:opacity-50 disabled:cursor-default"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            {atual?.fase === "buscando" ? "Verificando…" : pronto ? "Verificar de novo" : "Verificar agora"}
          </button>
          <HelpTooltip helpKey="erros404.verificar" align="right" />
        </div>
      </div>

      {!atual && (
        <Aviso titulo="Clique em Verificar agora para abrir as páginas que o Google mostra.">
          Leva até um minuto. Nada é alterado no site.
        </Aviso>
      )}
      {atual?.fase === "buscando" && <Aviso titulo="Abrindo as páginas do site, uma a uma…" />}
      {atual?.fase === "erro" && <Aviso titulo={atual.mensagem} />}
      {atual?.fase === "desconectado" && (
        <Aviso titulo="Este site ainda não está ligado ao Search Console.">
          <Link href="/onboarding" className="btn-amber inline-flex items-center h-10 px-5 text-[13px] mt-2">
            Conectar Google
          </Link>
        </Aviso>
      )}

      {pronto && (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Numero rotulo="Páginas quebradas" valor={numero(quebradas.length)} helpKey="erros404.quebradas" />
            <Numero rotulo="Impressões nelas" valor={numero(quebradas.reduce((s, q) => s + q.impressoes, 0))} helpKey="erros404.impressoes" />
            <Numero
              rotulo="Verificadas"
              valor={`${numero(pronto.resultado.verificadas)} de ${numero(pronto.resultado.encontradas)}`}
              helpKey="erros404.verificadas"
            />
          </div>

          {quebradas.length === 0 ? (
            <Aviso
              titulo={
                pronto.resultado.encontradas === 0
                  ? "O Google não mostrou nenhuma página deste site nos últimos 90 dias."
                  : "Nenhum erro 404 entre as páginas verificadas."
              }
            />
          ) : (
            <section className="solid-panel px-4 py-3">
              <table className="w-full table-fixed text-left">
                <thead>
                  <tr className="border-b border-white/[.08] text-[12px] text-sec">
                    <th scope="col" className="py-2 font-medium">Endereço quebrado</th>
                    <th scope="col" className="py-2 w-24 pr-4 text-right font-medium">Impressões</th>
                    <th scope="col" className="py-2 w-[45%] font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        Mandar para (301) <HelpTooltip helpKey="erros404.destino" align="right" />
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[.06] text-[13px]">
                  {visiveis.map((q) => (
                    <tr key={q.caminho} className="h-10">
                      <td className="pr-3">
                        <span className="block truncate font-mono-code text-on-surface" title={q.caminho}>{q.caminho}</span>
                      </td>
                      <td className="pr-4 text-right tabular-nums text-on-surface">{numero(q.impressoes)}</td>
                      <td>
                        <div className="flex items-center gap-2">
                        <input
                          type="text"
                          list="paginas-vivas"
                          aria-label={`Destino de ${q.caminho}`}
                          placeholder="Escolha ou digite /pagina/"
                          value={pronto.destinos[q.caminho] ?? ""}
                          onChange={(e) =>
                            setEstado({ ...pronto, destinos: { ...pronto.destinos, [q.caminho]: e.target.value } })
                          }
                          className="min-w-0 flex-1 rounded-lg bg-surface-deep border border-white/10 px-2 py-1 font-mono-code text-[12px] text-on-surface focus:border-accent outline-none"
                        />
                        <span className="w-32 shrink-0 text-[11px] leading-tight text-on-surface-variant">
                          {(pronto.destinos[q.caminho] ?? "") === (q.sugestao ?? "") ? MOTIVOS[q.motivo] : "escolhido por você"}
                        </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <datalist id="paginas-vivas">
                {["/", ...pronto.resultado.vivas.filter((v) => v !== "/")].map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>

              <div className="flex items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={baixar}
                    disabled={comDestino.length === 0}
                    className="glass-tile inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-on-surface cursor-pointer disabled:opacity-40 disabled:cursor-default"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Baixar CSV ({comDestino.length})
                  </button>
                  <HelpTooltip helpKey="erros404.csv" align="left" />
                </div>
                {pronto.resultado.semResposta > 0 && (
                  <p className="text-[12px] text-sec">{numero(pronto.resultado.semResposta)} sem resposta (sem conclusão)</p>
                )}
                {quebradas.length > POR_VEZ && (
                  <div className="flex items-center gap-2 text-[12px] text-on-surface-variant tabular-nums">
                    {inicio + 1}–{inicio + visiveis.length} de {quebradas.length}
                    <button type="button" aria-label="Endereços anteriores" disabled={inicio === 0} onClick={() => setInicio(inicio - POR_VEZ)} className="glass-tile rounded-lg p-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default">
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" aria-label="Próximos endereços" disabled={inicio + POR_VEZ >= quebradas.length} onClick={() => setInicio(inicio + POR_VEZ)} className="glass-tile rounded-lg p-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default">
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
