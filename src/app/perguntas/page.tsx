"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import type { PerguntaAvaliada, ResultadoPerguntas, Situacao } from "@/lib/perguntas";

type Estado =
  | { siteId: string; fase: "buscando" }
  | { siteId: string; fase: "erro"; mensagem: string }
  | { siteId: string; fase: "desconectado" }
  | { siteId: string; fase: "pronto"; resultado: ResultadoPerguntas };

type Filtro = Situacao | "todas";

// Quantas linhas cabem sem rolagem em 1366×650.
const POR_VEZ = 5;

const FILTROS: [Filtro, string][] = [
  ["sem_resposta", "Sem resposta clara"],
  ["com_resposta", "Com resposta"],
  ["nao_conferido", "Não deu para conferir"],
  ["todas", "Todas"],
];
const ROTULOS = Object.fromEntries(FILTROS) as Record<Filtro, string>;
const CORES: Record<Situacao, string> = {
  sem_resposta: "text-accent-text",
  com_resposta: "text-on-surface",
  nao_conferido: "text-on-surface-variant",
};

const numero = (n: number) => n.toLocaleString("pt-BR");

/** "quanto custa um site" → "Quanto custa um site?" */
const comoTitulo = (pergunta: string) => {
  const texto = pergunta.trim().replace(/\?+$/, "");
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}?`;
};

function Aviso({ titulo, children }: { titulo: string; children?: React.ReactNode }) {
  return (
    <div className="solid-panel p-8 text-center space-y-2">
      <p className="text-[14px] text-on-surface">{titulo}</p>
      {children && <div className="text-[13px] text-on-surface-variant">{children}</div>}
    </div>
  );
}

export default function PerguntasPage() {
  const { activeSiteId, activeSite, authLoading } = useAppContext();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("sem_resposta");
  const [inicio, setInicio] = useState(0);
  const [salvando, setSalvando] = useState<string | null>(null);
  const [erroPauta, setErroPauta] = useState<string | null>(null);

  // O resultado de um cliente nunca aparece com outro selecionado.
  const atual = estado?.siteId === activeSiteId ? estado : null;

  function filtrar(novo: Filtro) {
    setFiltro(novo);
    setInicio(0);
  }

  async function buscar() {
    const siteId = activeSiteId;
    setErroPauta(null);
    setInicio(0);
    setEstado({ siteId, fase: "buscando" });
    // Se trocaram de site e pediram outra busca, a resposta antiga é descartada.
    const guardar = (novo: Estado) => setEstado((e) => (e?.siteId === siteId ? novo : e));
    try {
      const res = await fetch("/api/perguntas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId }),
      });
      const json = (await res.json().catch(() => ({}))) as { conectado?: boolean; resultado?: ResultadoPerguntas; error?: string };
      if (!res.ok) throw new Error(json.error || "Não consegui buscar agora.");
      if (json.conectado === false) return guardar({ siteId, fase: "desconectado" });
      const resultado = json.resultado;
      if (!resultado) throw new Error("Não consegui buscar agora.");
      filtrar(resultado.perguntas.some((p) => p.situacao === "sem_resposta") ? "sem_resposta" : "todas");
      guardar({ siteId, fase: "pronto", resultado });
    } catch (err) {
      guardar({ siteId, fase: "erro", mensagem: err instanceof Error ? err.message : "Erro inesperado." });
    }
  }

  async function virarPauta(p: PerguntaAvaliada) {
    const siteId = activeSiteId;
    setSalvando(p.pergunta);
    setErroPauta(null);
    const outros = p.variacoes.slice(1, 6);
    try {
      const res = await fetch("/api/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          title: comoTitulo(p.pergunta),
          target_query: p.pergunta,
          notes: [
            `Pergunta do Google: ${numero(p.impressoes)} impressões em 90 dias, posição média ${p.posicao.toFixed(1).replace(".", ",")}.`,
            p.pagina && `Página que aparece hoje: ${p.pagina}`,
            outros.length > 0 && `Outros jeitos de perguntar: ${outros.join("; ")}.`,
          ]
            .filter(Boolean)
            .join("\n"),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Não consegui salvar a pauta.");
      setEstado((e) =>
        e?.siteId === siteId && e.fase === "pronto"
          ? {
              ...e,
              resultado: {
                ...e.resultado,
                perguntas: e.resultado.perguntas.map((q) => (q.pergunta === p.pergunta ? { ...q, jaEhPauta: true } : q)),
              },
            }
          : e
      );
    } catch (err) {
      setErroPauta(err instanceof Error ? err.message : "Não consegui salvar a pauta.");
    } finally {
      setSalvando(null);
    }
  }

  const pronto = atual?.fase === "pronto" ? atual.resultado : null;
  const doFiltro = (f: Filtro) => (pronto?.perguntas ?? []).filter((p) => f === "todas" || p.situacao === f);
  const lista = doFiltro(filtro);
  const visiveis = lista.slice(inicio, inicio + POR_VEZ);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <p className="rf-label text-on-surface-variant mb-1">{activeSite?.slug} · Search Console</p>
          <h1 className="rf-display text-on-surface">
            Perguntas do <em className="accent-word">Google</em>
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <p className="text-[13px] text-sec">Últimos 90 dias</p>
          <button
            type="button"
            onClick={() => void buscar()}
            disabled={authLoading || !activeSiteId || atual?.fase === "buscando"}
            className="btn-amber inline-flex items-center gap-2 h-10 px-5 text-[13px] cursor-pointer disabled:opacity-50 disabled:cursor-default"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            {atual?.fase === "buscando" ? "Buscando…" : pronto ? "Buscar de novo" : "Buscar perguntas"}
          </button>
          <HelpTooltip helpKey="perguntas.buscar" align="right" />
        </div>
      </div>

      {!atual && (
        <Aviso titulo="Clique em Buscar perguntas para ver as dúvidas que levam ao site.">
          Leva até um minuto. Nada é alterado no site.
        </Aviso>
      )}
      {atual?.fase === "buscando" && <Aviso titulo="Lendo as buscas do Google e abrindo as páginas do site…" />}
      {atual?.fase === "erro" && <Aviso titulo={atual.mensagem} />}
      {atual?.fase === "desconectado" && (
        <Aviso titulo="Este site ainda não está ligado ao Search Console.">
          <Link href="/onboarding" className="btn-amber inline-flex items-center h-10 px-5 text-[13px] mt-2">
            Conectar Google
          </Link>
        </Aviso>
      )}
      {pronto && pronto.perguntas.length === 0 && (
        <Aviso titulo="O Google não mostrou nenhuma pergunta para este site nos últimos 90 dias.">
          {pronto.consultas === 0
            ? "Ainda não há buscas registradas. É comum em site novo: volte daqui a algumas semanas."
            : `Foram ${numero(pronto.consultas)} buscas, nenhuma em forma de dúvida. É comum em site pequeno: artigos que respondem dúvidas dos clientes ajudam a aparecer aqui.`}
        </Aviso>
      )}

      {pronto && pronto.perguntas.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {FILTROS.map(([f, rotulo]) => (
              <button
                key={f}
                type="button"
                aria-pressed={filtro === f}
                onClick={() => filtrar(f)}
                className={`rounded-lg px-3 py-1.5 text-[13px] cursor-pointer ${filtro === f ? "btn-amber" : "glass-tile text-on-surface-variant"}`}
              >
                {rotulo} <span className="tabular-nums">({doFiltro(f).length})</span>
              </button>
            ))}
            <HelpTooltip helpKey="perguntas.situacao" align="left" />
          </div>
          {erroPauta && <p role="alert" className="solid-panel px-4 py-2 text-[13px] text-accent-text">{erroPauta}</p>}

          {lista.length === 0 ? (
            <Aviso titulo="Nenhuma pergunta nesta situação." />
          ) : (
            <section className="solid-panel px-4 py-3">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] table-fixed text-left">
                  <thead>
                    <tr className="border-b border-white/[.08] text-[12px] text-sec">
                      <th scope="col" className="py-2 font-medium">
                        <span className="inline-flex items-center gap-1.5">Pergunta <HelpTooltip helpKey="perguntas.pergunta" align="left" /></span>
                      </th>
                      <th scope="col" className="py-2 w-28 pr-4 text-right font-medium">
                        <span className="inline-flex items-center gap-1.5">Impressões <HelpTooltip helpKey="perguntas.impressoes" align="right" /></span>
                      </th>
                      <th scope="col" className="py-2 w-24 pr-4 text-right font-medium">
                        <span className="inline-flex items-center gap-1.5">Posição <HelpTooltip helpKey="perguntas.posicao" align="right" /></span>
                      </th>
                      <th scope="col" className="py-2 w-[27%] font-medium">Situação</th>
                      <th scope="col" className="py-2 w-32 font-medium">
                        <span className="inline-flex items-center gap-1.5">Pauta <HelpTooltip helpKey="perguntas.pauta" align="right" /></span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[.06] text-[13px]">
                    {visiveis.map((p) => (
                      <tr key={p.pergunta} className="h-[52px]">
                        <td className="pr-4">
                          <span className="block truncate text-on-surface" title={p.variacoes.join("\n")}>{p.pergunta}</span>
                          <span className="block truncate text-[11px] text-on-surface-variant" title={p.pagina ?? undefined}>
                            {p.variacoes.length > 1 && `${p.variacoes.length} jeitos de perguntar · `}
                            <span className="font-mono-code">{p.pagina ?? "página não informada"}</span>
                          </span>
                        </td>
                        <td className="pr-4 text-right tabular-nums text-on-surface">{numero(p.impressoes)}</td>
                        <td className="pr-4 text-right tabular-nums text-on-surface">{p.posicao.toFixed(1).replace(".", ",")}</td>
                        <td className="pr-4">
                          <span className={`block ${CORES[p.situacao]}`}>{ROTULOS[p.situacao]}</span>
                          <span className="block truncate text-[11px] text-on-surface-variant" title={p.detalhe}>{p.detalhe}</span>
                        </td>
                        <td>
                          {p.jaEhPauta ? (
                            <Link href="/conteudo" className="text-[12px] text-on-surface-variant underline">Já é pauta</Link>
                          ) : p.situacao !== "com_resposta" ? (
                            <button
                              type="button"
                              onClick={() => void virarPauta(p)}
                              disabled={salvando !== null}
                              aria-label={`Virar pauta: ${p.pergunta}`}
                              className="glass-tile inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] text-on-surface cursor-pointer disabled:opacity-40 disabled:cursor-default"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              {salvando === p.pergunta ? "Salvando…" : "Virar pauta"}
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 text-[12px] text-on-surface-variant">
                <p>A comparação é por palavras: confira a página antes de escrever.</p>
                {lista.length > POR_VEZ && (
                  <div className="flex shrink-0 items-center gap-2 tabular-nums">
                    {inicio + 1}–{inicio + visiveis.length} de {lista.length}
                    <button type="button" aria-label="Perguntas anteriores" disabled={inicio === 0} onClick={() => setInicio(inicio - POR_VEZ)} className="glass-tile rounded-lg p-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default">
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" aria-label="Próximas perguntas" disabled={inicio + POR_VEZ >= lista.length} onClick={() => setInicio(inicio + POR_VEZ)} className="glass-tile rounded-lg p-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default">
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
