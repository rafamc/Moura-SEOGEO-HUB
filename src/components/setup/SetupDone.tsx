"use client";

import { useEffect } from "react";
import { ArrowRight, Check, CircleAlert, CircleCheck, RotateCw } from "lucide-react";
import { HelpTooltip } from "@/components/HelpTooltip";
import { isGoogleExpiringSoon } from "@/lib/connector-health";
import { SETUP_LINK, SETUP_PRIMARY, SetupShell } from "@/components/setup/SetupShell";
import { doneKind, doneText, type DoneKind, type ResultRow } from "@/lib/setup-data";

interface SetupDoneProps {
  domain: string;
  rows: ResultRow[];
  /** Dias até a conexão vencer; null = não mostra o rodapé. */
  daysLeft: number | null;
  /** Volta para a escolha dos dados (tela 3). */
  onChooseAgain: () => void;
  onFinish: () => void;
  onLeave: () => void;
}

const TITLES: Record<DoneKind, [before: string, accent: string, after: string]> = {
  tudo: ["Pronto, está tudo ", "ligado", ""],
  parte: ["Ligamos ", "uma", " parte"],
  nada: ["Ainda ", "falta", " confirmar"],
};

const DESCRIPTIONS: Record<ResultRow["id"], string> = {
  ga4: "Quantas pessoas visitam e entram em contato",
  gsc: "Como o seu site aparece no Google",
};

const STATUS: Record<ResultRow["status"], { label: string; badge: string; card: string }> = {
  funcionando: {
    label: "Funcionando",
    badge: "border-emerald-400/40 bg-emerald-400/15 text-emerald-300",
    card: "border-emerald-400/35",
  },
  sem_resposta: { label: "Não respondeu", badge: "border-warning/40 bg-warning/15 text-warning", card: "border-warning/45" },
  nao_escolhido: { label: "Não conectado", badge: "border-warning/40 bg-warning/15 text-warning", card: "border-warning/45" },
};

const CARD_LINK =
  "min-h-11 lg:min-h-8 inline-flex items-center text-[12px] font-medium text-positive underline underline-offset-4 cursor-pointer";

/** Tela 4 do setup inicial: Pronto (só visual: o estado chega por props). */
export function SetupDone({ domain, rows, daysLeft, onChooseAgain, onFinish, onLeave }: SetupDoneProps) {
  const kind = doneKind(rows);
  const [before, accent, after] = TITLES[kind];

  // O botão de salvar fica no fim da tela 3: no celular, a tela 4 abriria rolada.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <SetupShell step={3} tone={kind === "nada" ? "warning" : undefined} onLeave={onLeave}>
      <section className="rounded-[20px] bg-surface-panel border border-white/[.08] p-5 sm:p-8 flex flex-col gap-5 lg:gap-6">
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:grid-rows-[1fr_1fr] lg:gap-x-8">
          <div className="lg:col-start-1 lg:row-start-1 lg:self-end">
            {kind !== "parte" && (
              <p
                className={`mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[12px] font-medium ${STATUS[kind === "tudo" ? "funcionando" : "sem_resposta"].badge}`}
              >
                {kind === "tudo" ? (
                  <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {kind === "tudo" ? "Tudo certo" : "Aguardando confirmação"}
              </p>
            )}
            <h1 className="text-[26px] sm:text-[32px] leading-[1.15]">
              {before}
              <span className={`accent-word ${kind === "nada" ? "!text-warning" : ""}`}>{accent}</span>
              {after} <HelpTooltip helpKey="setup.resultado" />
            </h1>
            <p className="mt-3 text-[14px] leading-relaxed text-on-surface-variant">{doneText(rows, domain)}</p>
          </div>

          <ul className="flex flex-col gap-3 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:justify-center">
            {rows.map((row) => {
              const status = STATUS[row.status];
              // Na tela "nada", o botão principal já leva de volta: sem link repetido no cartão.
              const retry = row.status === "sem_resposta" && kind === "parte";
              return (
                <li key={row.id} className={`rounded-2xl border ${status.card} p-4 sm:px-5`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-[12px] font-medium uppercase tracking-wider text-on-surface-variant">{row.name}</p>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium whitespace-nowrap ${status.badge}`}
                    >
                      {row.status === "funcionando" && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                      {status.label}
                    </span>
                  </div>
                  {row.choice && <p className="mt-1 text-[16px] font-medium break-words">{row.choice}</p>}
                  <p className="mt-1 text-[12px] text-on-surface-variant">{DESCRIPTIONS[row.id]}</p>
                  {(row.status === "nao_escolhido" || retry) && (
                    <span className="inline-flex items-center gap-2">
                      <button type="button" onClick={onChooseAgain} className={CARD_LINK}>
                        {retry ? "Voltar e tentar de novo" : "Escolher agora"}
                      </button>
                      <HelpTooltip helpKey={retry ? "setup.tentar-conferir" : "setup.escolher-falta"} />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="lg:col-start-1 lg:row-start-2 lg:self-start flex flex-col sm:flex-row sm:flex-wrap items-center gap-3 sm:gap-5">
            {kind === "nada" ? (
              <>
                <span className="w-full sm:w-auto inline-flex items-center gap-2">
                  <button type="button" onClick={onChooseAgain} className={SETUP_PRIMARY}>
                    <RotateCw className="h-4 w-4" aria-hidden="true" />
                    Voltar e tentar de novo
                  </button>
                  <HelpTooltip helpKey="setup.tentar-conferir" />
                </span>
                <span className="inline-flex items-center gap-2">
                  <button type="button" onClick={onFinish} className={SETUP_LINK}>
                    Ir para o painel assim mesmo
                  </button>
                  <HelpTooltip helpKey="setup.painel-sem-dados" />
                </span>
              </>
            ) : (
              <span className="w-full sm:w-auto inline-flex items-center gap-2">
                <button type="button" onClick={onFinish} className={SETUP_PRIMARY}>
                  Ir para o painel
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <HelpTooltip helpKey="setup.ir-painel" />
              </span>
            )}
          </div>
        </div>

        {kind !== "nada" && isGoogleExpiringSoon(daysLeft) && (
          <p className="border-t border-white/[.08] pt-4 text-center text-[12px] text-on-surface-variant">
            A conexão vale por {daysLeft} {daysLeft === 1 ? "dia" : "dias"}. O Hub avisa antes de vencer.{" "}
            <HelpTooltip helpKey="setup.validade" />
          </p>
        )}
      </section>
    </SetupShell>
  );
}
