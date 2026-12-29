"use client";

import { ArrowRight, Check, Loader2, RotateCw, TriangleAlert, Unplug } from "lucide-react";
import { HelpTooltip } from "@/components/HelpTooltip";
import { SetupShell } from "@/components/setup/SetupShell";
import type { HelpKey } from "@/lib/help-content";
import { saveLabel, type Picker, type ResultRow } from "@/lib/setup-data";

const PRIMARY =
  "flex-1 sm:flex-none min-h-12 inline-flex items-center justify-center gap-2 rounded-full bg-accent text-on-accent px-6 text-[14px] font-medium hover:brightness-105 transition cursor-pointer disabled:opacity-50 disabled:cursor-default";

const SECONDARY =
  "min-h-11 inline-flex items-center gap-2 rounded-full border border-white/15 px-4 text-[13px] text-on-surface hover:border-white/30 whitespace-nowrap cursor-pointer";

const LINK =
  "min-h-11 inline-flex items-center text-[14px] text-on-surface-variant hover:text-on-surface underline underline-offset-4 decoration-white/25 whitespace-nowrap cursor-pointer disabled:opacity-50";

interface ColumnProps {
  name: "ga4" | "gsc";
  title: string;
  source: string;
  helpKey: HelpKey;
  /** Texto da lista vazia: onde a conta não achou o site. */
  where: string;
  picker: Picker;
  selected: string | null;
  disabled: boolean;
  compact: boolean;
  connectHref: string | null;
  onSelect: (id: string) => void;
  onRetry: () => void;
}

function Column(props: ColumnProps) {
  const { name, picker, selected, disabled, connectHref, onSelect, onRetry } = props;
  // Desktop: lista longa rola por dentro, a página não.
  const height = props.compact
    ? "lg:max-h-[clamp(140px,calc(100vh-510px),360px)]"
    : "lg:max-h-[clamp(140px,calc(100vh-452px),360px)]";

  return (
    <fieldset className="min-w-0 flex flex-col gap-3 lg:rounded-2xl lg:border lg:border-white/[.08] lg:p-4">
      <legend className="sr-only">{props.title}</legend>
      <div>
        <p className="flex items-center gap-2">
          <span className="font-display text-[16px] font-semibold">{props.title}</span>
          <HelpTooltip helpKey={props.helpKey} />
        </p>
        <p className="text-[12px] text-on-surface-variant">{props.source}</p>
      </div>

      {picker.state === "carregando" && (
        <div role="status" className="min-h-40 flex flex-col items-center justify-center gap-3 text-[14px]">
          <Loader2 className="h-6 w-6 animate-spin text-accent" aria-hidden="true" />
          Procurando os seus sites…
        </div>
      )}

      {picker.state === "erro" && (
        <div role="alert" className="min-h-40 rounded-2xl border border-warning/35 p-4 flex flex-col items-center justify-center gap-3 text-center">
          <Unplug className="h-6 w-6 text-warning" aria-hidden="true" />
          <p className="text-[14px] font-medium">Não deu para buscar a lista</p>
          <span className="inline-flex items-center gap-2">
            <button type="button" onClick={onRetry} className={SECONDARY}>
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              Tentar de novo
            </button>
            <HelpTooltip helpKey="setup.procurar" />
          </span>
        </div>
      )}

      {picker.state === "vazio" && (
        <div className="flex flex-col gap-2">
          <div className="rounded-2xl border border-warning/35 bg-warning/10 p-3">
            <p className="text-[14px] font-medium text-warning">Não achamos o seu site aqui</p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-on-surface-variant">
              Esta conta Google não tem acesso a ele {props.where}. Peça acesso à Moura Digital ou troque de conta.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onRetry} className={SECONDARY}>
              Procurar de novo
            </button>
            <HelpTooltip helpKey="setup.procurar" />
            {connectHref && (
              <>
                <a href={connectHref} className={SECONDARY}>
                  Usar outro e-mail
                </a>
                <HelpTooltip helpKey="setup.outro-email" />
              </>
            )}
          </div>
        </div>
      )}

      {picker.state === "lista" && (
        <div className={`flex flex-col gap-2 overflow-y-auto ${height}`}>
          {picker.options.map((option) => {
            const checked = option.id === selected;
            return (
              <label
                key={option.id}
                className={`shrink-0 min-h-11 flex items-start gap-3 rounded-xl border px-3 py-2.5 lg:py-2 cursor-pointer transition-colors ${checked ? "border-accent/60 bg-accent/10" : "border-white/[.08] bg-white/[.02] hover:border-white/20"}`}
              >
                <input
                  type="radio"
                  name={name}
                  value={option.id}
                  checked={checked}
                  disabled={disabled}
                  onChange={() => onSelect(option.id)}
                  className="mt-1 shrink-0 accent-accent"
                />
                <span className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-x-3 gap-y-1.5">
                  <span className="flex-1 min-w-0">
                    <span className="block text-[14px] font-medium break-words">{option.title}</span>
                    <span className="block text-[12px] text-on-surface-variant break-words">{option.subtitle}</span>
                  </span>
                  {option.suggested && (
                    <span className="self-start sm:self-center rounded-full border border-positive/35 bg-positive/10 px-2.5 py-0.5 text-[11px] font-medium text-positive whitespace-nowrap">
                      Parece ser este
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}

interface SetupDataProps {
  domain: string;
  email: string | null;
  ga4: Picker;
  gsc: Picker;
  ga4Id: string | null;
  gscId: string | null;
  saving: boolean;
  saveError: boolean;
  /** Preenchido depois de salvar e conferir: troca a tela pelo resultado. */
  result: ResultRow[] | null;
  connectHref: string | null;
  onSelectGa4: (id: string) => void;
  onSelectGsc: (id: string) => void;
  onRetry: () => void;
  onSave: () => void;
  onBack: () => void;
  onChooseAgain: () => void;
  onFinish: () => void;
  onLeave: () => void;
}

const BADGES: Record<ResultRow["status"], { label: string; className: string }> = {
  funcionando: { label: "Funcionando", className: "border-emerald-400/35 bg-emerald-400/10 text-emerald-300" },
  sem_resposta: { label: "Não respondeu", className: "border-warning/35 bg-warning/10 text-warning" },
  nao_escolhido: { label: "Não conectado", className: "border-warning/35 bg-warning/10 text-warning" },
};

/** Tela 3 do setup inicial: Seus dados (só visual: o estado chega por props). */
export function SetupData(props: SetupDataProps) {
  const { ga4Id, gscId, saving, saveError, result, onLeave } = props;

  if (result) {
    return (
      <SetupShell step={2} width="narrow" onLeave={onLeave}>
        <section className="rounded-[20px] bg-surface-panel border border-white/[.08] p-5 sm:p-10">
          <h1 className="text-[26px] sm:text-[32px] leading-[1.15]">
            Conferimos os seus <span className="accent-word">dados</span>
          </h1>
          <ul className="mt-6 border-t border-white/[.08]">
            {result.map((row) => (
              <li key={row.name} className="py-4 border-b border-white/[.08]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium">{row.name}</p>
                    {row.choice && <p className="text-[14px] text-on-surface-variant break-words">{row.choice}</p>}
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium whitespace-nowrap ${BADGES[row.status].className}`}>
                    {row.status === "funcionando" && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    {BADGES[row.status].label}
                  </span>
                </div>
                {row.status === "sem_resposta" && (
                  <p className="mt-2 text-[12px] text-on-surface-variant">
                    Salvamos a escolha, mas não conseguimos confirmar a leitura no Google.
                  </p>
                )}
                {row.status !== "funcionando" && (
                  <button type="button" onClick={props.onChooseAgain} className="mt-1 min-h-11 text-[12px] font-medium text-positive underline underline-offset-4 cursor-pointer">
                    {row.status === "sem_resposta" ? "Escolher outro" : "Escolher agora"}
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-center gap-2">
            <button type="button" onClick={props.onFinish} className={PRIMARY}>
              Ir para o painel
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <HelpTooltip helpKey="setup.ir-painel" />
            <HelpTooltip helpKey="setup.resultado" />
          </div>
        </section>
      </SetupShell>
    );
  }

  const column = { disabled: saving, compact: saveError, connectHref: props.connectHref, onRetry: props.onRetry };

  return (
    <SetupShell step={2} onLeave={onLeave}>
      <section className="rounded-[20px] bg-surface-panel border border-white/[.08] overflow-hidden">
        {saveError && (
          <div role="alert" className="px-5 sm:px-7 py-2 flex items-center gap-3 bg-warning/10 border-b border-warning/35">
            <TriangleAlert className="h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
            <div>
              <p className="flex items-center gap-2 text-[14px] font-medium">
                Não deu para salvar
                <HelpTooltip helpKey="setup.erro-salvar" />
              </p>
              <p className="text-[12px] text-on-surface-variant">A sua escolha não foi confirmada. Tente de novo.</p>
            </div>
          </div>
        )}

        <div className="p-5 sm:p-10 lg:p-5 flex flex-col gap-5 lg:gap-3">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-2">
            <div>
              <h1 className="text-[26px] sm:text-[32px] leading-[1.15]">
                Qual é o seu <span className="accent-word">site</span>?
              </h1>
              <p className="mt-2 text-[14px] leading-relaxed text-on-surface-variant">
                Sua conta Google pode ter mais de um. Escolha o que é de {props.domain}.
              </p>
            </div>
            {props.email && <p className="text-[12px] font-medium text-positive break-all">Conta usada: {props.email}</p>}
          </div>

          <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-stretch">
            <Column
              {...column}
              name="ga4"
              title="Visitas e contatos"
              source="Vem do Google Analytics"
              helpKey="setup.dados-visitas"
              where="no Analytics"
              picker={props.ga4}
              selected={ga4Id}
              onSelect={props.onSelectGa4}
            />
            <Column
              {...column}
              name="gsc"
              title="Aparição na busca"
              source="Vem do Google Search Console"
              helpKey="setup.dados-busca"
              where="na busca"
              picker={props.gsc}
              selected={gscId}
              onSelect={props.onSelectGsc}
            />
          </div>

          <div className="border-t border-white/[.08] pt-3 flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
            <p role="status" className="hidden sm:block text-[12px] text-on-surface-variant">
              {saving ? "Conferindo no Google. Pode levar até um minuto." : "Nada é conectado antes de salvar."}
            </p>
            <div className="w-full sm:w-auto flex flex-col-reverse sm:flex-row items-center gap-3 sm:gap-5">
              <span className="inline-flex items-center gap-2">
                <button type="button" onClick={props.onBack} disabled={saving} className={LINK}>
                  Voltar
                </button>
                <HelpTooltip helpKey="setup.voltar-google" />
              </span>
              <span className="w-full sm:w-auto inline-flex items-center gap-2">
                <button type="button" onClick={props.onSave} disabled={saving || (!ga4Id && !gscId)} className={PRIMARY}>
                  {saving ? "Conferindo…" : saveLabel(ga4Id, gscId)}
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <HelpTooltip helpKey="setup.salvar-conferir" align="right" />
              </span>
            </div>
            <p className="sm:hidden text-[12px] text-on-surface-variant">
              {saving ? "Conferindo no Google. Pode levar até um minuto." : "Nada é conectado antes de salvar."}
            </p>
          </div>
        </div>
      </section>
    </SetupShell>
  );
}
