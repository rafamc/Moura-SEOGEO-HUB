"use client";

import Link from "next/link";
import type React from "react";
import { AlertTriangle, PlugZap } from "lucide-react";
import {
  STALE_AFTER_HOURS,
  formatDayMonth,
  type ConnectorHealth,
  type ConnectorHealthStatus,
  type GoogleExpiry,
} from "@/lib/connector-health";
import { HelpTooltip } from "@/components/HelpTooltip";

const STYLE: Record<ConnectorHealthStatus, { dot: string; chip: string; text: string }> = {
  ok: {
    dot: "bg-positive",
    chip: "border-outline bg-outline/25 text-on-surface",
    text: "OK",
  },
  atencao: {
    dot: "bg-warning",
    chip: "border-warning/60 bg-warning/12 text-warning",
    text: "Atenção",
  },
  caido: {
    dot: "bg-[#FF8A65] animate-pulse",
    chip: "border-[#FF8A65]/70 bg-[#FF8A65]/15 text-[#FFB094]",
    text: "Caído",
  },
  nao_conectado: {
    dot: "bg-[#77708F]",
    chip: "border-[rgba(255,255,255,0.14)] bg-surface/60 text-on-surface-variant",
    text: "Não conectado",
  },
};

function detail(h: ConnectorHealth): string {
  if (h.status === "ok") return `Sync ${formatDayMonth(h.lastOkAt)}`;
  if (h.status === "atencao") return `Sem sync há +${STALE_AFTER_HOURS}h (último ${formatDayMonth(h.lastOkAt)})`;
  if (h.status === "caido") return `Desatualizado desde ${formatDayMonth(h.lastOkAt)}`;
  return "Configure no onboarding";
}

/** Aviso de expiração da conexão Google (modo Teste: vence em 7 dias). Some quando está tudo certo. */
export function GoogleExpiryNotice({
  expiry,
  showReconnect = true,
}: {
  expiry: GoogleExpiry | null | undefined;
  showReconnect?: boolean;
}) {
  if (!expiry || expiry.state === "ok") return null;
  // Conexão antiga sem data: só o admin precisa saber.
  if (expiry.state === "desconhecida" && !showReconnect) return null;

  const expired = expiry.state === "expirada";
  const text =
    expiry.state === "desconhecida"
      ? "Data da conexão Google desconhecida: reconecte uma vez para ativar o aviso de expiração."
      : expired
        ? "Verificação básica: a conexão com o Google parece expirada e os números não atualizam até reconectar. Se o Google bloquear o login, o e-mail precisa estar em Usuários de teste."
        : `Verificação básica: a conexão com o Google deve expirar em ${expiry.daysLeft} ${expiry.daysLeft === 1 ? "dia" : "dias"} (${formatDayMonth(expiry.expiresAt)}).`;

  return (
    <div
      role="status"
      className={`w-full flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-[12px] ${
        expired
          ? "border-[#FF8A65]/70 bg-[#FF8A65]/15 text-[#FFB094]"
          : "border-accent-text/60 bg-accent-text/12 text-accent-text-hover"
      }`}
    >
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
      <span>{text}</span>
      <HelpTooltip helpKey="conectores.expiracao" align="left" />
      {showReconnect ? (
        <Link
          href="/onboarding"
          className="ml-auto h-7 px-3 rounded-full border border-accent/60 text-[12px] text-accent-text-hover hover:bg-accent/15 inline-flex items-center gap-1.5"
        >
          <PlugZap className="h-3.5 w-3.5" />
          Reconectar Google
          <HelpTooltip helpKey="conectores.reconectar" align="right" />
        </Link>
      ) : (
        <span className="ml-auto text-[11px] opacity-80">Fale com a Moura Digital para renovar.</span>
      )}
    </div>
  );
}

/** Selos de saúde por conector (Dark Glass). `compact` = só os chips, para o Painel. */
/** Substitui um número de KPI quando o conector caiu: nunca mostrar zero/velho como real. */
export function StaleKpi({
  health,
  children,
  className = "",
}: {
  health: ConnectorHealth | undefined;
  children: React.ReactNode;
  className?: string;
}) {
  if (health?.status !== "caido") return <>{children}</>;
  return (
    <span
      title={health.lastError ?? undefined}
      className={`inline-flex items-center gap-2 rounded-xl border border-[#FF8A65]/60 bg-[#FF8A65]/12 px-3 py-2 text-[14px] font-medium text-[#FFB094] backdrop-blur-md ${className}`}
    >
      <AlertTriangle className="h-4 w-4 shrink-0" />
      {health.lastOkAt
        ? `Dado desatualizado desde ${formatDayMonth(health.lastOkAt)}`
        : `${health.label} fora do ar: sem dado confiável`}
    </span>
  );
}

export default function ConnectorHealthBadges({
  health,
  compact = false,
  showReconnect = true,
}: {
  health: ConnectorHealth[];
  compact?: boolean;
  showReconnect?: boolean;
}) {
  const needsReconnect =
    showReconnect && health.some((h) => h.status === "caido" || h.status === "nao_conectado");

  return (
    <div className="flex flex-wrap items-center gap-2">
      {health.map((h) => {
        const s = STYLE[h.status];
        return (
          <span
            key={h.connector}
            title={h.lastError ?? undefined}
            className={`px-3 py-1 rounded-full border text-[12px] font-medium inline-flex items-center gap-1.5 backdrop-blur-md ${s.chip}`}
          >
            <span className={`h-2 w-2 rounded-full ${s.dot}`} />
            <span>
              {h.label}: {s.text}
            </span>
            {!compact && <span className="text-[11px] opacity-75">· {detail(h)}</span>}
          </span>
        );
      })}
      {needsReconnect && (
        <Link
          href="/onboarding"
          className="h-7 px-3 rounded-full border border-accent/60 text-[12px] text-accent-text-hover hover:bg-accent/15 inline-flex items-center gap-1.5"
        >
          <PlugZap className="h-3.5 w-3.5" />
          Reconectar
        </Link>
      )}
    </div>
  );
}
