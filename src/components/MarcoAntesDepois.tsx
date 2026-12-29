import React from "react";
import { JANELA_DIAS, type MarcoImpacto, type PeriodoMetricas } from "@/lib/marco-impact";

const num = (n: number) => n.toLocaleString("pt-BR");
const pos = (n: number | null) =>
  n === null ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function variacao(antes: number, depois: number): string {
  if (antes === 0) return depois === 0 ? "igual" : "partiu do zero";
  const pct = Math.round(((depois - antes) / antes) * 100);
  return pct === 0 ? "igual" : `${pct > 0 ? "+" : ""}${num(pct)}%`;
}

/** Na posição, número MENOR é melhor: "subiu" = chegou mais perto do topo. */
function variacaoPosicao(antes: number | null, depois: number | null): string {
  if (antes === null || depois === null) return "sem posição";
  const diff = antes - depois;
  if (Math.abs(diff) < 0.05) return "igual";
  return `${diff > 0 ? "subiu" : "caiu"} ${pos(Math.abs(diff))}`;
}

const SELOS = {
  melhorou: { texto: "Melhorou", cor: "text-positive" },
  piorou: { texto: "Piorou", cor: "text-accent-text" },
  estavel: { texto: "Estável", cor: "text-sec" },
} as const;

function resumo(p: PeriodoMetricas): string {
  return `${num(p.clicks)} cliques · ${num(p.impressions)} impressões · posição ${pos(p.position)}`;
}

/** Versão curta para os cartões pequenos do Painel. */
export function MarcoResumo({ impacto }: { impacto: MarcoImpacto }) {
  if (impacto.status === "sem-dados") {
    return <p className="text-[11px] text-on-surface-variant mt-1">Sem dados para comparar</p>;
  }
  if (impacto.status === "medindo") {
    return (
      <p className="text-[11px] text-on-surface-variant mt-1">
        Ainda medindo: {impacto.diasDepois} de {JANELA_DIAS} dias
      </p>
    );
  }
  const { antes, depois, veredito } = impacto;
  return (
    <div className="text-[11px] text-sec mt-1">
      <p>Cliques: {variacao(antes.clicks, depois.clicks)}</p>
      <p>Posição: {variacaoPosicao(antes.position, depois.position)}</p>
      {veredito && <p className={`font-medium ${SELOS[veredito].cor}`}>{SELOS[veredito].texto}</p>}
    </div>
  );
}

export function MarcoAntesDepois({ impacto }: { impacto: MarcoImpacto }) {
  if (impacto.status === "sem-dados") {
    return (
      <p className="text-[12px] text-on-surface-variant mt-2">
        Sem dados para comparar: o histórico não cobre os {JANELA_DIAS} dias antes deste marco.
      </p>
    );
  }

  if (impacto.status === "medindo") {
    return (
      <div className="mt-2 text-[12px] text-on-surface-variant">
        <p>
          <span className="text-on-surface">Ainda medindo:</span> {impacto.diasDepois} de {JANELA_DIAS}{" "}
          dias depois do marco.
        </p>
        {impacto.antes && <p>Antes: {resumo(impacto.antes)}</p>}
      </div>
    );
  }

  const { antes, depois, veredito } = impacto;
  const colunas = [
    { rotulo: "Cliques", de: num(antes.clicks), para: num(depois.clicks), delta: variacao(antes.clicks, depois.clicks) },
    {
      rotulo: "Impressões",
      de: num(antes.impressions),
      para: num(depois.impressions),
      delta: variacao(antes.impressions, depois.impressions),
    },
    {
      rotulo: "Posição média",
      de: pos(antes.position),
      para: pos(depois.position),
      delta: variacaoPosicao(antes.position, depois.position),
    },
  ];

  return (
    <div className="mt-2 rounded-lg glass-tile px-3 py-2">
      <div className="flex items-center justify-between gap-2 text-[11px] text-on-surface-variant">
        <span>Mudou depois do marco</span>
        {veredito && <span className={`font-medium ${SELOS[veredito].cor}`}>{SELOS[veredito].texto}</span>}
      </div>
      <dl className="grid grid-cols-3 gap-2 mt-1">
        {colunas.map((c) => (
          <div key={c.rotulo}>
            <dt className="text-[11px] text-sec">{c.rotulo}</dt>
            <dd className="text-[13px] text-on-surface whitespace-nowrap">
              {c.de} → {c.para}
            </dd>
            <dd className="text-[11px] text-sec">{c.delta}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
