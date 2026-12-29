"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, TrendingUp, Trophy } from "lucide-react";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import type { HelpKey } from "@/lib/help-content";
import { ANO, NOMES_MESES, type Crescimento, type Retrospectiva } from "@/lib/retrospectiva";

interface Marco {
  id: string;
  event_date: string;
  title: string;
}

interface Payload {
  retrospectiva: Retrospectiva | null;
  marcos: Marco[];
}

const MARCOS_VISIVEIS = 5;

const numero = (n: number) => n.toLocaleString("pt-BR");
const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const posicao = (p: number | null) =>
  p === null ? "–" : p.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const faixa = (meses: number[]) => `${NOMES_MESES[meses[0]]} a ${NOMES_MESES[meses[meses.length - 1]]}`;

function variacao({ de, para }: Crescimento): string {
  if (de === 0) return "do zero";
  const vezes = para / de;
  // Acima de 3 vezes, porcentagem vira número difícil de ler ("+6.503%").
  return vezes >= 3 ? `${numero(Math.round(vezes))}× mais` : `+${numero(Math.round((vezes - 1) * 100))}%`;
}

function Numero({ rotulo, valor, nota, helpKey }: { rotulo: string; valor: string; nota: string; helpKey: HelpKey }) {
  return (
    <div className="glass-tile rounded-[14px] px-5 py-3">
      <p className="rf-label text-on-surface-variant flex items-center gap-1.5">
        {rotulo} <HelpTooltip helpKey={helpKey} align="left" />
      </p>
      <p className="rf-kpi text-on-surface mt-1">{valor}</p>
      <p className="text-[12px] text-on-surface-variant">{nota}</p>
    </div>
  );
}

function GraficoMeses({
  titulo,
  campo,
  retro,
}: {
  titulo: string;
  campo: "clicks" | "impressions";
  retro: Retrospectiva;
}) {
  const maior = Math.max(...retro.meses.map((m) => m[campo]));
  const dados = retro.meses.map((m) => ({
    mes: NOMES_MESES[m.mes].slice(0, 3),
    nome: NOMES_MESES[m.mes],
    valor: m.temDados ? m[campo] : null,
    destaque: maior > 0 && m[campo] === maior,
  }));

  return (
    <div>
      <p className="text-[13px] font-medium text-on-surface">{titulo}</p>
      <div className="h-[114px]" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={dados} margin={{ top: 18, right: 0, bottom: 0, left: 0 }}>
            <XAxis dataKey="mes" tickLine={false} axisLine={{ stroke: "#322B5C" }} tick={{ fill: "#B9B3D1", fontSize: 11 }} interval={0} />
            <YAxis hide domain={[0, "dataMax"]} />
            <Tooltip
              cursor={{ fill: "rgba(255,255,255,0.05)" }}
              formatter={(v) => [numero(Number(v)), titulo]}
              labelFormatter={(_, p) => p?.[0]?.payload?.nome ?? ""}
              contentStyle={{ background: "#14112B", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 12, fontSize: 12 }}
              itemStyle={{ color: "#FBF7F1" }}
              labelStyle={{ color: "#B9B3D1" }}
            />
            <Bar dataKey="valor" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
              {dados.map((d) => (
                <Cell key={d.mes} fill={d.destaque ? "#FF8A65" : "#6B5FA8"} />
              ))}
              {/* Só a maior barra leva o número escrito; as outras aparecem ao passar o mouse. */}
              <LabelList
                dataKey="valor"
                content={({ x, y, width, value, index }) =>
                  index !== undefined && dados[index]?.destaque ? (
                    <text x={Number(x) + Number(width) / 2} y={Number(y) - 5} textAnchor="middle" fill="#FBF7F1" fontSize={12}>
                      {numero(Number(value))}
                    </text>
                  ) : null
                }
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* O mesmo gráfico em tabela, para leitor de tela. A div é que esconde: <table> ignora altura de 1px. */}
      <div className="sr-only">
      <table>
        <caption>{titulo} por mês</caption>
        <tbody>
          {dados.map((d) => (
            <tr key={d.mes}>
              <th scope="row">{d.nome}</th>
              <td>{d.valor === null ? "sem dados" : numero(d.valor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

function Destaques({ retro }: { retro: Retrospectiva }) {
  const [melhor, ...outros] = retro.melhoresMeses;
  const c = retro.crescimento;

  return (
    <section className="solid-panel px-4 py-3 flex flex-col gap-3">
      <h2 className="rf-label text-on-surface-variant flex items-center gap-1.5">
        Destaques do ano <HelpTooltip helpKey="retrospectiva.destaques" align="right" />
      </h2>

      <div className="flex gap-3">
        <Trophy className="h-4 w-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
        {melhor === undefined ? (
          <p className="text-[13px] text-sec">Ainda sem cliques em {ANO}.</p>
        ) : (
          <div>
            <p className="text-[14px] text-on-surface">
              Melhor mês: <span className="font-medium">{NOMES_MESES[melhor]}</span>,{" "}
              {numero(retro.meses[melhor].clicks)} cliques
            </p>
            {outros.length > 0 && (
              <p className="text-[12px] text-on-surface-variant">
                Depois: {outros.map((m) => `${NOMES_MESES[m]} (${numero(retro.meses[m].clicks)})`).join(" e ")}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <TrendingUp className="h-4 w-4 text-positive shrink-0 mt-0.5" aria-hidden="true" />
        {c ? (
          <div>
            <p className="text-[14px] text-on-surface">
              {c.metrica === "cliques" ? "Cliques" : "Impressões"}:{" "}
              <span className="font-medium text-accent-text">{variacao(c)}</span>
            </p>
            <p className="text-[12px] text-on-surface-variant">
              De {numero(c.de)} ({faixa(c.mesesAntes)}) para {numero(c.para)} ({faixa(c.mesesDepois)})
            </p>
          </div>
        ) : (
          <p className="text-[13px] text-sec">
            {retro.motivoSemCrescimento === "poucos-meses"
              ? "Ainda não há 6 meses fechados para medir o crescimento."
              : "Sem alta entre o começo e o fim do período."}
          </p>
        )}
      </div>
    </section>
  );
}

export default function RetrospectivaPage() {
  const { activeSiteId, activeSite, authLoading } = useAppContext();
  const [data, setData] = useState<(Payload & { siteId: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (siteId: string, signal?: AbortSignal) => {
    setError(null);
    try {
      const res = await fetch(`/api/retrospectiva?siteId=${siteId}`, { cache: "no-store", signal });
      if (!res.ok) throw new Error("Falha ao carregar a retrospectiva.");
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

  const retro = data.retrospectiva;
  const { marcos } = data;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <p className="rf-label text-on-surface-variant mb-1">{activeSite?.slug} · Google Search</p>
          <h1 className="rf-display text-on-surface">
            Retrospectiva <em className="accent-word">{ANO}</em>
          </h1>
        </div>
        {retro && (
          <div className="flex flex-col md:items-end gap-1">
            <p className="text-[13px] text-sec tabular-nums flex items-center gap-1.5">
              De {diaMes(retro.inicio)} a {diaMes(retro.fim)} <HelpTooltip helpKey="retrospectiva.periodo" align="right" />
            </p>
            {(retro.avisoInicio || retro.avisoSemSync) && (
              <p className="text-[12px] text-warning flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                {retro.avisoInicio && `Ano incompleto: há dados a partir de ${diaMes(retro.inicio)}. `}
                {retro.avisoSemSync && `Sem atualização desde ${diaMes(retro.fim)}.`}
              </p>
            )}
          </div>
        )}
      </div>

      {!retro ? (
        <div className="solid-panel p-8 text-center">
          <p className="text-[14px] text-on-surface">Ainda não há dados do Google Search de {ANO} para este site.</p>
          <p className="text-[13px] text-on-surface-variant mt-1">
            Conecte o Search Console e sincronize o site para montar a retrospectiva.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Numero rotulo="Cliques" valor={numero(retro.totais.clicks)} nota="visitas vindas do Google" helpKey="retrospectiva.cliques" />
            <Numero rotulo="Impressões" valor={numero(retro.totais.impressions)} nota="vezes que o site apareceu" helpKey="retrospectiva.impressoes" />
            <Numero rotulo="Posição média" valor={posicao(retro.totais.position)} nota="quanto menor, melhor" helpKey="retrospectiva.posicao" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <section className="solid-panel px-4 py-3 lg:col-span-8 flex flex-col gap-2">
              <GraficoMeses titulo="Cliques" campo="clicks" retro={retro} />
              <GraficoMeses titulo="Impressões" campo="impressions" retro={retro} />
            </section>

            <div className="lg:col-span-4 flex flex-col gap-4">
              <Destaques retro={retro} />
              <section className="solid-panel px-4 py-3 flex-1">
                <h2 className="rf-label text-on-surface-variant flex items-center gap-1.5 mb-2">
                  Marcos de {ANO} <HelpTooltip helpKey="retrospectiva.marcos" align="right" />
                </h2>
                {marcos.length === 0 ? (
                  <p className="text-[13px] text-sec">Nenhum marco registrado neste ano.</p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {marcos.slice(-MARCOS_VISIVEIS).map((m) => (
                      <li key={m.id} className="flex gap-2.5 text-[13px] min-w-0">
                        <span className="text-on-surface-variant tabular-nums shrink-0">{diaMes(m.event_date)}</span>
                        <span className="text-on-surface truncate" title={m.title}>{m.title}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {marcos.length > MARCOS_VISIVEIS && (
                  <p className="text-[12px] text-on-surface-variant mt-1">
                    e mais {marcos.length - MARCOS_VISIVEIS} antes destes
                  </p>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
