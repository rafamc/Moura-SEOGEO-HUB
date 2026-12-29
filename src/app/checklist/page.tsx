"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, CircleDashed, HelpCircle, Minus } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import { aceitaNaoSeAplica, CHAVE_MEDICAO_DESDE, CHAVE_SEM_LOCAL, GRUPOS, ITENS_AUTO, ITENS_MANUAIS, VALIDADE_DIAS, type Estado, type Grupo } from "@/lib/checklist";
import type { Checklist } from "@/lib/checklist-run";
import type { HelpKey } from "@/lib/help-content";

const ESTADOS: Record<Estado, { rotulo: string; cor: string; Icone: typeof Check }> = {
  ok: { rotulo: "Certo", cor: "text-positive", Icone: Check },
  pendente: { rotulo: "Pendente", cor: "text-accent", Icone: CircleDashed },
  sem_dado: { rotulo: "Não deu para conferir", cor: "text-on-surface-variant", Icone: HelpCircle },
  na: { rotulo: "Não se aplica", cor: "text-on-surface-variant", Icone: Minus },
};

const BOTAO = "glass-tile rounded-lg px-2.5 py-1 text-[12px] cursor-pointer disabled:opacity-40 disabled:cursor-default";

function Linha({ estado, rotulo, detalhe, helpKey, children }: {
  estado: Estado;
  rotulo: string;
  detalhe: string;
  helpKey: HelpKey;
  children?: React.ReactNode;
}) {
  const { Icone, cor, rotulo: nome } = ESTADOS[estado];
  return (
    <li className="flex items-center gap-3 py-1.5">
      <span title={nome} className={cor}>
        <Icone className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">{nome}</span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-on-surface flex items-center gap-1.5">
          {rotulo} <HelpTooltip helpKey={helpKey} />
        </p>
        <p className="text-[12px] text-on-surface-variant">{detalhe}</p>
      </div>
      {children}
    </li>
  );
}

export default function ChecklistPage() {
  const { activeSiteId, activeSite, authLoading } = useAppContext();
  const [data, setData] = useState<(Checklist & { siteId: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [aba, setAba] = useState<Grupo>("medicao");

  const load = useCallback(async (siteId: string, signal?: AbortSignal) => {
    setError(null);
    try {
      const res = await fetch(`/api/checklist?siteId=${siteId}`, { cache: "no-store", signal });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Falha ao carregar o checklist.");
      setData({ ...(json as Checklist), siteId });
    } catch (err) {
      if (signal?.aborted) return;
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    }
  }, []);

  useEffect(() => {
    if (authLoading || !activeSiteId) return;
    // Trocar de site cancela o pedido anterior, para não mostrar o checklist de um no outro.
    const controller = new AbortController();
    void load(activeSiteId, controller.signal);
    return () => controller.abort();
  }, [authLoading, activeSiteId, load]);

  const salvar = async (item: string, acao: "ok" | "na" | "limpar", dia?: string) => {
    setSalvando(true);
    setError(null);
    try {
      const res = await fetch("/api/checklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: activeSiteId, item, acao, data: dia }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Não deu para salvar.");
      await load(activeSiteId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setSalvando(false);
    }
  };

  if (!data || data.siteId !== activeSiteId) {
    if (error) {
      return (
        <div className="solid-panel p-8 text-center space-y-4">
          <AlertTriangle className="h-8 w-8 text-accent mx-auto" aria-hidden="true" />
          <p className="text-[14px] text-on-surface">{error}</p>
          <button type="button" onClick={() => void load(activeSiteId)} className="btn-amber h-10 px-5 text-[13px] cursor-pointer">
            Tentar novamente
          </button>
        </div>
      );
    }
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-16 w-80 glass-tile rounded-xl" />
        <div className="h-80 solid-panel" />
      </div>
    );
  }

  const daAba = (grupo: Grupo) => ({
    automaticos: data.automaticos.filter((i) => ITENS_AUTO[i.id].grupo === grupo),
    manuais: data.manuais.filter((i) => ITENS_MANUAIS.find((m) => m.id === i.id)!.grupo === grupo),
  });
  const placar = (grupo: Grupo) => {
    const { automaticos, manuais } = daAba(grupo);
    const cobrados = [...automaticos, ...manuais].filter((i) => i.estado !== "na");
    return { certos: cobrados.filter((i) => i.estado === "ok").length, total: cobrados.length };
  };
  const { automaticos, manuais } = daAba(aba);
  const { certos, total } = placar(aba);
  const bloqueado = salvando || data.faltaMigration;
  const abaDispensada = aba === "local" && data.semLocal;

  const botaoDispensa = (id: string, estado: Estado) => (
    <button
      type="button"
      disabled={bloqueado}
      onClick={() => void salvar(id, estado === "na" ? "limpar" : "na")}
      className={`${BOTAO} ${estado === "na" ? "" : "text-on-surface-variant"}`}
    >
      {estado === "na" ? "Voltar a cobrar" : "Não se aplica"}
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <p className="rf-label text-on-surface-variant mb-1">{activeSite?.slug} · {GRUPOS[aba]}</p>
          <h1 className="rf-display text-on-surface">
            Check<em className="accent-word">list</em>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-sec">
          {aba === "medicao" && <label className="flex items-center gap-2">
            Medição válida a partir de
            <input
              key={`${data.siteId}-${data.medicaoDesde}`}
              type="date"
              defaultValue={data.medicaoDesde ?? ""}
              disabled={bloqueado}
              // Salva ao sair do campo: digitando o ano, o navegador passa por datas pela metade.
              onBlur={(e) => {
                const dia = e.target.value;
                if (dia !== (data.medicaoDesde ?? "")) void salvar(CHAVE_MEDICAO_DESDE, dia ? "ok" : "limpar", dia);
              }}
              className="glass-tile rounded-lg px-2 py-1 text-[13px] text-on-surface"
            />
            <HelpTooltip helpKey="checklist.medicaoDesde" align="right" />
          </label>}
          {aba === "local" && (
            <span className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={bloqueado}
                onClick={() => void salvar(CHAVE_SEM_LOCAL, data.semLocal ? "limpar" : "na")}
                className={BOTAO}
              >
                {data.semLocal ? "Voltar a cobrar esta aba" : "Este site não tem atendimento local"}
              </button>
              <HelpTooltip helpKey="checklist.semLocal" align="right" />
            </span>
          )}
          <p className="flex items-center gap-1.5">
            <strong className="text-on-surface tabular-nums">{total ? `${certos} de ${total}` : "Não se aplica"}</strong> {total > 0 && "certos"}
            <HelpTooltip helpKey="checklist.placar" align="right" />
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(GRUPOS) as Grupo[]).map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={aba === g}
            onClick={() => setAba(g)}
            className={`rounded-lg px-3 py-1.5 text-[13px] cursor-pointer ${aba === g ? "btn-amber" : "glass-tile text-on-surface-variant"}`}
          >
            {GRUPOS[g]} <span className="tabular-nums">({placar(g).total ? `${placar(g).certos}/${placar(g).total}` : "não se aplica"})</span>
          </button>
        ))}
      </div>

      {data.faltaMigration && (
        <p className="solid-panel px-4 py-2 text-[13px] text-accent-text">
          Falta rodar a migration 0017 no Supabase para salvar as confirmações.
        </p>
      )}
      {error && <p role="alert" className="solid-panel px-4 py-2 text-[13px] text-accent-text">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="solid-panel px-4 py-3 lg:col-span-5">
          <h2 className="rf-label text-on-surface-variant">O Hub confere sozinho</h2>
          <ul className="divide-y divide-white/[.06]">
            {automaticos.map((i) => (
              <Linha key={i.id} estado={i.estado} detalhe={i.detalhe} rotulo={ITENS_AUTO[i.id].rotulo} helpKey={ITENS_AUTO[i.id].help}>
                {aceitaNaoSeAplica(i.id) && !abaDispensada && <div className="shrink-0">{botaoDispensa(i.id, i.estado)}</div>}
              </Linha>
            ))}
          </ul>
        </section>

        <section className="solid-panel px-4 py-3 lg:col-span-7">
          <h2 className="rf-label text-on-surface-variant">Você confere (vale {VALIDADE_DIAS} dias)</h2>
          <ul className="divide-y divide-white/[.06]">
            {manuais.map((i) => {
              const meta = ITENS_MANUAIS.find((m) => m.id === i.id)!;
              return (
                <Linha key={i.id} estado={i.estado} detalhe={i.detalhe} rotulo={meta.rotulo} helpKey={meta.help}>
                  {!abaDispensada && (
                    <div className="flex shrink-0 gap-1.5">
                      {i.estado !== "na" && (
                        <button type="button" disabled={bloqueado} onClick={() => void salvar(i.id, "ok")} className={BOTAO}>
                          Conferi hoje
                        </button>
                      )}
                      {botaoDispensa(i.id, i.estado)}
                    </div>
                  )}
                </Linha>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
