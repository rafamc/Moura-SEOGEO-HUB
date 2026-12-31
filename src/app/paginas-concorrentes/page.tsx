"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ExternalLink, Search } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import { sugestaoPara, type Disputa, type ResultadoConcorrentes, type TipoDeDisputa } from "@/lib/paginas-concorrentes";

type Estado =
  | { siteId: string; fase: "buscando" }
  | { siteId: string; fase: "erro"; mensagem: string }
  | { siteId: string; fase: "desconectado" }
  | { siteId: string; fase: "pronto"; resultado: ResultadoConcorrentes };

// Quantas linhas cabem sem rolagem em 1366×650.
const POR_VEZ = 5;
const BUSCAS_NO_DETALHE = 3;

const ROTULOS: Record<TipoDeDisputa, string> = { revezam: "Se revezam", juntas: "Aparecem juntas" };

const numero = (n: number) => n.toLocaleString("pt-BR");
const posicao = (n: number) => n.toFixed(1).replace(".", ",");
const plural = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`;
const nomeDe = (caminho: string) => (caminho === "/" ? "/ (página inicial)" : caminho);

function Aviso({ titulo, children }: { titulo: string; children?: React.ReactNode }) {
  return (
    <div className="solid-panel p-8 text-center space-y-2">
      <p className="text-[14px] text-on-surface">{titulo}</p>
      {children && <div className="text-[13px] text-on-surface-variant">{children}</div>}
    </div>
  );
}

function Detalhe({ disputa, dominio }: { disputa: Disputa; dominio: string }) {
  const base = /^https?:\/\//i.test(dominio) ? dominio.replace(/\/+$/, "") : `https://${dominio}`;
  const sobram = disputa.buscas.length - BUSCAS_NO_DETALHE;
  return (
    <section aria-label="Detalhe da disputa" className="solid-panel px-4 py-3 space-y-3 text-[13px]">
      <div className="grid grid-cols-2 gap-3">
        {disputa.paginas.map((p, i) => (
          <div key={p.caminho} className="min-w-0">
            <p className="flex items-center gap-1.5 text-[12px] text-sec">
              {i === 0 ? "Mais forte hoje" : "A outra"}
              {i === 0 && <HelpTooltip helpKey="concorrentes.maisForte" align="left" />}
            </p>
            <a
              href={`${base}${p.caminho}`}
              target="_blank"
              rel="noopener noreferrer"
              title={p.caminho}
              className="flex items-center gap-1 text-on-surface underline"
            >
              <span className="truncate font-mono-code text-[12px]">{nomeDe(p.caminho)}</span>
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="sr-only">(abre em outra aba)</span>
            </a>
            <p className="text-[12px] text-on-surface-variant tabular-nums">
              Posição {posicao(p.posicao)} · {plural(p.cliques, "clique", "cliques")} aqui
            </p>
            <p className="text-[12px] text-on-surface-variant tabular-nums">
              {plural(p.cliquesNoTotal, "clique", "cliques")} em todas as buscas
            </p>
          </div>
        ))}
      </div>

      <div>
        <p className="mb-1 flex items-center justify-between text-[12px] text-sec">
          Buscas disputadas <span>posição de cada uma</span>
        </p>
        <ul className="divide-y divide-white/[.06]">
          {disputa.buscas.slice(0, BUSCAS_NO_DETALHE).map((b) => (
            <li key={b.consulta} className="flex items-center justify-between gap-3 py-1">
              <span className="truncate text-on-surface" title={b.consulta}>{b.consulta}</span>
              <span className="shrink-0 tabular-nums text-on-surface-variant">
                {posicao(b.paginas[0].posicao)} e {posicao(b.paginas[1].posicao)}
              </span>
            </li>
          ))}
        </ul>
        {sobram > 0 && (
          <p
            className="pt-1 text-[12px] text-on-surface-variant"
            title={disputa.buscas.slice(BUSCAS_NO_DETALHE).map((b) => b.consulta).join("\n")}
          >
            e mais {plural(sobram, "busca", "buscas")}
          </p>
        )}
      </div>

      <div>
        <p className="mb-1 flex items-center gap-1.5 text-[12px] text-sec">
          O que fazer <HelpTooltip helpKey="concorrentes.sugestao" align="left" />
        </p>
        <p className="text-on-surface">{sugestaoPara(disputa)}</p>
      </div>
    </section>
  );
}

export default function PaginasConcorrentesPage() {
  const { activeSiteId, activeSite, authLoading } = useAppContext();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [inicio, setInicio] = useState(0);
  const [escolhida, setEscolhida] = useState(0);

  // O resultado de um cliente nunca aparece com outro selecionado.
  const atual = estado?.siteId === activeSiteId ? estado : null;

  function irPara(novo: number) {
    setInicio(novo);
    setEscolhida(novo);
  }

  async function buscar() {
    const siteId = activeSiteId;
    setEstado({ siteId, fase: "buscando" });
    // Se trocaram de site e pediram outra busca, a resposta antiga é descartada.
    const guardar = (novo: Estado) => setEstado((e) => (e?.siteId === siteId ? novo : e));
    try {
      const res = await fetch("/api/paginas-concorrentes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId }),
      });
      const json = (await res.json().catch(() => ({}))) as { conectado?: boolean; resultado?: ResultadoConcorrentes; error?: string };
      if (!res.ok) throw new Error(json.error || "Não consegui buscar agora.");
      if (json.conectado === false) return guardar({ siteId, fase: "desconectado" });
      if (!json.resultado) throw new Error("Não consegui buscar agora.");
      irPara(0);
      guardar({ siteId, fase: "pronto", resultado: json.resultado });
    } catch (err) {
      guardar({ siteId, fase: "erro", mensagem: err instanceof Error ? err.message : "Erro inesperado." });
    }
  }

  const pronto = atual?.fase === "pronto" ? atual.resultado : null;
  const disputas = pronto?.disputas ?? [];
  const visiveis = disputas.slice(inicio, inicio + POR_VEZ);
  const aberta = disputas[escolhida];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <p className="rf-label text-on-surface-variant mb-1">{activeSite?.slug} · Search Console</p>
          <h1 className="rf-display text-on-surface">
            Páginas que competem <em className="accent-word">entre si</em>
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
            {atual?.fase === "buscando" ? "Buscando…" : pronto ? "Buscar de novo" : "Buscar disputas"}
          </button>
          <HelpTooltip helpKey="concorrentes.buscar" align="right" />
        </div>
      </div>

      {!atual && (
        <Aviso titulo="Clique em Buscar disputas para ver páginas do site que aparecem no Google para a mesma busca.">
          Leva até um minuto. Nada é alterado no site.
        </Aviso>
      )}
      {atual?.fase === "buscando" && <Aviso titulo="Lendo as buscas do Google e conferindo os endereços…" />}
      {atual?.fase === "erro" && <Aviso titulo={atual.mensagem} />}
      {atual?.fase === "desconectado" && (
        <Aviso titulo="Este site ainda não está ligado ao Search Console.">
          <Link href="/onboarding" className="btn-amber inline-flex items-center h-10 px-5 text-[13px] mt-2">
            Conectar Google
          </Link>
        </Aviso>
      )}
      {pronto && disputas.length === 0 && (
        <Aviso titulo={pronto.consultas === 0 ? "O Google ainda não informou buscas para este site." : "Nenhuma disputa relevante nos últimos 90 dias."}>
          {pronto.consultas === 0
            ? "É comum em site novo: volte daqui a algumas semanas."
            : `O Google informou ${plural(pronto.consultas, "busca", "buscas")}. Em site com poucas buscas, vale olhar de novo daqui a alguns meses.`}
        </Aviso>
      )}

      {pronto && aberta && (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <section className="solid-panel px-4 py-3">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] table-fixed text-left">
                <thead>
                  <tr className="border-b border-white/[.08] text-[12px] text-sec">
                    <th scope="col" className="py-2 font-medium">
                      <span className="inline-flex items-center gap-1.5">Páginas <HelpTooltip helpKey="concorrentes.paginas" align="left" /></span>
                    </th>
                    <th scope="col" className="py-2 w-28 pr-4 text-right font-medium">
                      <span className="inline-flex items-center gap-1.5">Impressões <HelpTooltip helpKey="concorrentes.impressoes" align="right" /></span>
                    </th>
                    <th scope="col" className="py-2 w-32 font-medium">
                      <span className="inline-flex items-center gap-1.5">Situação <HelpTooltip helpKey="concorrentes.situacao" align="right" /></span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[.06] text-[13px]">
                  {visiveis.map((d, i) => {
                    const indice = inicio + i;
                    const ativa = indice === escolhida;
                    return (
                      <tr
                        key={d.paginas.map((p) => p.caminho).join(" ")}
                        onClick={() => setEscolhida(indice)}
                        className={`h-[56px] cursor-pointer ${ativa ? "bg-white/[.06]" : ""}`}
                      >
                        <td className="pr-4 pl-2">
                          <button type="button" aria-pressed={ativa} className="block w-full text-left cursor-pointer">
                            {d.paginas.map((p) => (
                              <span key={p.caminho} title={p.caminho} className="block truncate font-mono-code text-[12px] text-on-surface">
                                {nomeDe(p.caminho)}
                              </span>
                            ))}
                          </button>
                        </td>
                        <td className="pr-4 text-right tabular-nums text-on-surface">
                          {numero(d.impressoes)}
                          <span className="block text-[11px] text-on-surface-variant">{plural(d.buscas.length, "busca", "buscas")}</span>
                        </td>
                        <td className={d.tipo === "revezam" ? "text-accent-text" : "text-on-surface-variant"}>{ROTULOS[d.tipo]}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 text-[12px] text-on-surface-variant">
              <p title={pronto.naoConferidas.join("\n") || undefined}>
                {pronto.naoConferidas.length > 0
                  ? `${plural(pronto.naoConferidas.length, "endereço não abriu", "endereços não abriram")}: confira antes de mexer.`
                  : "Clique numa linha para ver os detalhes."}
              </p>
              {disputas.length > POR_VEZ && (
                <div className="flex shrink-0 items-center gap-2 tabular-nums">
                  {inicio + 1}–{inicio + visiveis.length} de {disputas.length}
                  <button type="button" aria-label="Disputas anteriores" disabled={inicio === 0} onClick={() => irPara(inicio - POR_VEZ)} className="glass-tile rounded-lg p-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default">
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button type="button" aria-label="Próximas disputas" disabled={inicio + POR_VEZ >= disputas.length} onClick={() => irPara(inicio + POR_VEZ)} className="glass-tile rounded-lg p-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default">
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </section>
          <Detalhe disputa={aberta} dominio={activeSite?.domain ?? ""} />
        </div>
      )}
    </div>
  );
}
