"use client";

import { Check } from "lucide-react";
import { HelpTooltip } from "@/components/HelpTooltip";
import { HubLogo } from "@/components/HubLogo";

const STEPS = ["Começo", "Conta Google", "Seus dados", "Pronto"];

interface SetupShellProps {
  /** Passo ativo, contando do zero. */
  step: number;
  onLeave: () => void;
  /** "narrow" = cartão único central. */
  width?: "wide" | "narrow";
  children: React.ReactNode;
}

/** Moldura das telas do setup: topo com "Sair do setup" e barra de progresso. */
export function SetupShell({ step, onLeave, width = "wide", children }: SetupShellProps) {
  return (
    <div className="min-h-screen flex flex-col text-on-surface">
      <header className="w-full h-16 sm:h-20 lg:h-16 px-4 sm:px-12 flex items-center justify-between gap-3 border-b border-white/[.08]">
        <HubLogo />
        <span className="inline-flex items-center gap-2">
          <HelpTooltip helpKey="setup.sair" align="right" />
          <button
            type="button"
            onClick={onLeave}
            className="min-h-11 rounded-full border border-white/15 px-5 text-[13px] sm:text-[14px] font-medium text-on-surface-variant hover:text-on-surface hover:border-white/30 whitespace-nowrap transition-colors cursor-pointer"
          >
            Sair do setup
          </button>
        </span>
      </header>

      <main
        className={`flex-1 w-full max-w-[640px] ${width === "wide" ? "lg:max-w-[1104px] lg:px-8" : ""} mx-auto px-4 sm:px-0 py-5 sm:py-14 lg:py-6 flex flex-col lg:justify-center gap-5 sm:gap-8 lg:gap-5`}
      >
        <nav aria-label="Progresso da configuração">
          <ol className="grid grid-cols-4 gap-2 sm:gap-3">
            {STEPS.map((label, index) => (
              <li key={label} aria-current={index === step ? "step" : undefined} className="flex flex-col gap-2">
                <span
                  className={`h-1.5 rounded-full ${index === step ? "bg-accent" : index < step ? "bg-accent/50" : "bg-white/10"}`}
                />
                <span
                  className={`hidden sm:flex items-center gap-1.5 text-[12px] ${index === step ? "font-medium text-on-surface" : "text-on-surface-variant"}`}
                >
                  {index < step && <Check className="h-3.5 w-3.5 text-accent" aria-label="Concluído:" />}
                  {index + 1}. {label}
                </span>
              </li>
            ))}
          </ol>
          <p className="sm:hidden mt-2 text-[12px] text-on-surface-variant">
            Passo {step + 1} de 4: <span className="font-medium text-on-surface">{STEPS[step]}</span>
          </p>
        </nav>

        {children}
      </main>
    </div>
  );
}
