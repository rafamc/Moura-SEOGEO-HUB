"use client";

import { ArrowRight, Globe, Unplug } from "lucide-react";
import { HelpTooltip } from "@/components/HelpTooltip";
import { SetupShell } from "@/components/setup/SetupShell";
import { buildSetupItems, isNotConnected, type SetupConnection, type SetupTone } from "@/lib/setup";

const BADGE: Record<SetupTone, string> = {
  ok: "border-positive/35 bg-positive/10 text-positive",
  pendente: "border-warning/35 bg-warning/10 text-warning",
  neutro: "border-white/15 bg-white/[.04] text-on-surface-variant",
};

function noticeText(connection: SetupConnection, allOk: boolean): string {
  if (connection.state === "loading") return "Verificando as conexões do seu site…";
  if (connection.state === "error") return "Não foi possível verificar as conexões agora. Tente recarregar a página.";
  if (allOk) return "Seu site já está conectado. Não precisa fazer nada.";
  if (isNotConnected(connection.connectors)) {
    return "Este site ainda não está conectado a nada. Enquanto isso, o painel não mostra visitas nem contatos.";
  }
  return "Falta terminar a conexão. Veja abaixo o que ainda não está funcionando.";
}

interface SetupWelcomeProps {
  domain: string;
  connection: SetupConnection;
  onStart: () => void;
  /** "Sair do setup" e "Pular por agora". */
  onLeave: () => void;
}

/** Tela 1 do setup inicial (só visual: os dados chegam por props). */
export function SetupWelcome({ domain, connection, onStart, onLeave }: SetupWelcomeProps) {
  const items = buildSetupItems(connection);
  const allOk = items.every((i) => i.tone === "ok");

  return (
    <SetupShell step={0} onLeave={onLeave}>
      {/* No desktop vira 2 colunas (texto | status) para caber sem rolagem */}
      <section className="rounded-[20px] bg-surface-panel border border-white/[.08] p-5 sm:p-10 lg:p-8 flex flex-col gap-7 lg:grid lg:grid-cols-2 lg:gap-x-10 lg:gap-y-5">
        <div className="lg:col-start-1 lg:row-start-1">
          <span className="inline-flex items-center gap-2 rounded-full bg-positive/10 border border-positive/25 px-3.5 py-1 text-[12px] font-medium text-positive">
            <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Seu site: {domain}
          </span>
          <h1 className="mt-5 lg:mt-4 text-[26px] sm:text-[36px] lg:text-[32px] leading-[1.15] text-on-surface">
            Vamos ligar os <span className="accent-word">números</span> do seu site
          </h1>
          <p className="mt-3.5 text-[14px] sm:text-[16px] leading-relaxed text-on-surface-variant">
            São 3 passos, cerca de 3 minutos. O Hub só lê os dados. Ele não muda nada no seu site nem na sua conta Google.
          </p>
        </div>

        <div role="status" className="lg:col-start-1 lg:row-start-2 rounded-2xl bg-warning/10 border border-warning/35 p-4 flex items-start gap-3.5">
          <Unplug className="h-5 w-5 shrink-0 mt-0.5 text-warning" aria-hidden="true" />
          <p className="text-[14px] leading-relaxed text-on-surface">{noticeText(connection, allOk)}</p>
        </div>

        <ul className="lg:col-start-2 lg:row-start-1 lg:row-span-3 lg:self-center flex flex-col divide-y divide-white/[.08] border-y border-white/[.08]">
          {items.map((item, index) => (
            <li key={item.name} className="py-4 grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1">
              <span className="text-[14px] font-medium text-on-surface">
                {index + 1}. {item.name}
              </span>
              <span className={`sm:row-span-2 rounded-full border px-3 py-1 text-[12px] font-medium whitespace-nowrap ${BADGE[item.tone]}`}>
                {item.badge}
              </span>
              <span className="col-span-2 sm:col-span-1 text-[13px] sm:text-[14px] text-on-surface-variant">
                {item.description}
              </span>
            </li>
          ))}
        </ul>

        <div className="lg:col-start-1 lg:row-start-3 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="w-full sm:w-auto inline-flex items-center gap-2">
            <button
              type="button"
              onClick={allOk ? onLeave : onStart}
              className="flex-1 sm:flex-none min-h-12 inline-flex items-center justify-center gap-2 rounded-full bg-accent text-on-accent px-7 text-[14px] font-medium whitespace-nowrap hover:brightness-105 transition cursor-pointer"
            >
              {allOk ? "Ir para o painel" : "Começar"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <HelpTooltip helpKey="setup.comecar" />
          </span>
          {!allOk && (
            <span className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={onLeave}
                className="min-h-11 text-[14px] text-on-surface-variant hover:text-on-surface underline underline-offset-4 decoration-white/25 whitespace-nowrap cursor-pointer"
              >
                Pular por agora
              </button>
              <HelpTooltip helpKey="setup.pular" align="right" />
            </span>
          )}
        </div>

        <p className="lg:col-span-2 pt-4 border-t border-white/[.08] text-[12px] text-on-surface-variant text-center">
          Você pode voltar a este passo a passo quando quiser.
        </p>
      </section>
    </SetupShell>
  );
}
