"use client";

import { ArrowRight, CircleAlert, CircleCheck, Clock, Info, Loader2, RotateCw, Unplug } from "lucide-react";
import { HelpTooltip } from "@/components/HelpTooltip";
import { SetupShell } from "@/components/setup/SetupShell";
import { GOOGLE_TEST_TOKEN_DAYS } from "@/lib/connector-health";
import type { GoogleStepProblem, GoogleStepView } from "@/lib/setup";

const STEPS_AT_GOOGLE = [
  ["Escolha a conta", "Use o e-mail indicado."],
  ["Aviso de app não verificado", "Se aparecer, clique em Continuar. O Moura Hub ainda está em fase de teste."],
  ["Marque as duas permissões", "Analytics e Search Console. Sem as duas, os números não aparecem."],
  ["Você volta para cá", "Depois é só escolher os dados do seu site."],
];

const PRIMARY =
  "flex-1 sm:flex-none min-h-12 inline-flex items-center justify-center gap-2 rounded-full bg-accent text-on-accent px-7 text-[14px] font-medium whitespace-nowrap hover:brightness-105 transition cursor-pointer";

const LINK =
  "min-h-11 inline-flex items-center text-[14px] text-on-surface-variant hover:text-on-surface underline underline-offset-4 decoration-white/25 whitespace-nowrap cursor-pointer";

interface SetupGoogleProps {
  view: GoogleStepView;
  /** Rota que leva ao Google; null enquanto não se sabe qual é o site. */
  connectHref: string | null;
  /** Só para o admin: a mensagem técnica do erro. */
  technicalDetail?: string | null;
  onBack: () => void;
  onContinue: (dataChosen: boolean) => void;
  onLeave: () => void;
}

function Problem({ problem, detail }: { problem: GoogleStepProblem; detail?: string | null }) {
  return (
    <div role="alert" className="px-5 sm:px-7 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 bg-warning/10 border-b border-warning/35">
      <span className="h-8 w-8 shrink-0 rounded-full border border-warning/35 bg-warning/10 inline-flex items-center justify-center">
        <Unplug className="h-4 w-4 text-warning" aria-hidden="true" />
      </span>
      <div className="flex-1 min-w-[200px]">
        <p className="flex items-center gap-2 text-[14px] font-medium text-on-surface">
          {problem.title}
          <HelpTooltip helpKey="setup.erro" />
        </p>
        <p className="text-[12px] leading-relaxed text-on-surface-variant">{problem.text}</p>
        {detail && (
          <details className="text-[11px] text-on-surface-variant">
            <summary className="cursor-pointer">Detalhe técnico (só o admin vê)</summary>
            {detail}
          </details>
        )}
      </div>
      {problem.badge && (
        <span className="rounded-full border border-warning/35 bg-warning/10 px-3 py-1 text-[12px] font-medium text-warning whitespace-nowrap">
          {problem.badge}
        </span>
      )}
    </div>
  );
}

/** Tela 2 do setup inicial: Conta Google (só visual: o estado chega por props). */
export function SetupGoogle({ view, connectHref, technicalDetail, onBack, onContinue, onLeave }: SetupGoogleProps) {
  if (view.view === "verificando") {
    return (
      <SetupShell step={1} width="narrow" onLeave={onLeave}>
        <section role="status" className="rounded-[20px] bg-surface-panel border border-white/[.08] p-8 flex items-center justify-center gap-3 text-[14px] text-on-surface-variant">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          Verificando a conexão com o Google…
        </section>
      </SetupShell>
    );
  }

  if (view.view === "conectado") {
    const days = view.daysLeft ?? GOOGLE_TEST_TOKEN_DAYS;
    return (
      <SetupShell step={1} width="narrow" onLeave={onLeave}>
        <section className="rounded-[20px] bg-surface-panel border border-white/[.08] overflow-hidden">
          {view.problem && <Problem problem={view.problem} detail={technicalDetail} />}
          <div className="p-5 sm:p-8 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span role="status" className="inline-flex items-center gap-2 rounded-full border border-positive/35 bg-positive/10 px-3.5 py-1 text-[12px] font-medium text-positive">
                <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Conta Google conectada
              </span>
              {view.email && <span className="text-[12px] font-medium text-positive break-all">{view.email}</span>}
            </div>
            <h1 className="text-[26px] sm:text-[32px] leading-[1.15]">
              {view.dataChosen ? "Seus dados já estão " : "Falta escolher os seus "}
              <span className="accent-word">{view.dataChosen ? "escolhidos" : "dados"}</span>
            </h1>
            <p className="text-[14px] leading-relaxed text-on-surface-variant">
              {view.dataChosen
                ? "Não precisa fazer mais nada aqui."
                : "O painel ainda não mostra visitas nem contatos. No próximo passo você escolhe qual site acompanhar."}
            </p>
            <p className="rounded-2xl border border-white/[.08] bg-white/[.04] px-4 py-3 flex items-center gap-3 text-[12px] text-on-surface-variant">
              <Clock className="h-4 w-4 shrink-0 text-positive" aria-hidden="true" />
              <span>
                Esta conexão vale por mais {days} {days === 1 ? "dia" : "dias"}.
              </span>
              <HelpTooltip helpKey="setup.validade" />
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="w-full sm:w-auto inline-flex items-center gap-2">
                <button type="button" onClick={() => onContinue(view.dataChosen)} className={PRIMARY}>
                  {view.dataChosen ? "Ir para o painel" : "Escolher meus dados"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                {!view.dataChosen && <HelpTooltip helpKey="setup.escolher" />}
              </span>
              {connectHref && (
                <span className="inline-flex items-center gap-2">
                  <a href={connectHref} className={LINK}>
                    Conectar com outro e-mail
                  </a>
                  <HelpTooltip helpKey="setup.outro-email" align="right" />
                </span>
              )}
            </div>
          </div>
        </section>
      </SetupShell>
    );
  }

  const buttonLabel = view.retry ? "Tentar de novo" : "Conectar com o Google";
  const ButtonIcon = view.retry ? RotateCw : ArrowRight;

  return (
    <SetupShell step={1} onLeave={onLeave}>
      <section className="rounded-[20px] bg-surface-panel border border-white/[.08] overflow-hidden">
        {view.problem && <Problem problem={view.problem} detail={technicalDetail} />}

        {/* Celular: texto > passos > botões. Desktop: texto e botões | passos (sem rolagem). */}
        <div className="p-5 sm:p-10 lg:p-7 flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-5">
          <div className="lg:col-start-1 lg:row-start-1">
            <h1 className="text-[26px] sm:text-[32px] leading-[1.15]">
              Conecte a sua conta <span className="accent-word">Google</span>
            </h1>
            <p className="mt-3.5 text-[14px] leading-relaxed text-on-surface-variant">
              O Google vai perguntar se você autoriza o Moura Hub a ver os números do seu site. O Hub só lê. Ele não
              apaga, não muda e não publica nada.
            </p>
            <div className="mt-5 lg:mt-4 rounded-2xl border border-positive/25 bg-positive/10 p-4 flex items-start gap-3">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-positive" aria-hidden="true" />
              <div>
                <p className="text-[14px] font-medium text-positive">Qual e-mail usar?</p>
                <p className="mt-1 text-[12px] leading-relaxed">
                  O que já tem acesso ao Google Analytics e ao Search Console do seu site. Na dúvida, pergunte à Moura
                  Digital antes de continuar.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:border-l lg:border-white/[.08] lg:pl-8">
            <h2 className="text-[16px] sm:text-[18px]">O que vai acontecer no Google</h2>
            <ol className="mt-3 flex flex-col gap-2.5">
              {STEPS_AT_GOOGLE.map(([title, text], index) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="h-5 w-5 shrink-0 rounded-full border border-white/15 bg-white/[.04] inline-flex items-center justify-center text-[11px]">
                    {index + 1}
                  </span>
                  <p className="text-[12px] sm:text-[13px] leading-relaxed text-on-surface-variant">
                    <span className="font-medium text-on-surface">{title}:</span> {text}
                  </p>
                </li>
              ))}
            </ol>
            <div className="mt-4 rounded-2xl border border-warning/35 bg-warning/10 p-4 flex items-start gap-3">
              <CircleAlert className="h-4 w-4 shrink-0 mt-0.5 text-warning" aria-hidden="true" />
              <p className="text-[12px] leading-relaxed">
                Por enquanto, a conexão vale {GOOGLE_TEST_TOKEN_DAYS} dias. Depois o Hub avisa e você conecta de novo.
                Se o Google mostrar “Acesso bloqueado”, o seu e-mail ainda não foi liberado: fale com a Moura Digital.
              </p>
              <HelpTooltip helpKey="setup.validade" align="right" />
            </div>
          </div>

          <div className="lg:col-start-1 lg:row-start-2 lg:self-start flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="w-full sm:w-auto inline-flex items-center gap-2">
              {connectHref ? (
                <a href={connectHref} className={PRIMARY}>
                  {buttonLabel}
                  <ButtonIcon className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : (
                <button type="button" disabled className={`${PRIMARY} opacity-50 cursor-default`}>
                  {buttonLabel}
                </button>
              )}
              <HelpTooltip helpKey={view.retry ? "setup.tentar" : "setup.conectar"} />
            </span>
            <span className="inline-flex items-center gap-2">
              <button type="button" onClick={onBack} className={LINK}>
                Voltar
              </button>
              <HelpTooltip helpKey="setup.voltar" align="right" />
            </span>
          </div>
        </div>
      </section>
    </SetupShell>
  );
}
