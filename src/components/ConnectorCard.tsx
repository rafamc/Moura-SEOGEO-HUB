"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plug } from "lucide-react";
import { HelpTooltip } from "@/components/HelpTooltip";
import { connectorCardView, type ConnectorCardView, type ConnectorState } from "@/lib/connector-status";

const BADGE: Record<ConnectorCardView["tone"], string> = {
  info: "bg-positive/15 border-positive/35 text-positive",
  warning: "bg-warning/15 border-warning/35 text-warning",
  neutral: "bg-white/[.06] border-white/[.14] text-on-surface-variant",
};

const LOADING: ConnectorCardView = { tone: "neutral", badge: "Lendo...", line: "Consultando o conector", note: "", action: "Gerenciar" };
const UNAVAILABLE: ConnectorCardView = {
  tone: "neutral",
  badge: "Indisponível",
  line: "Não foi possível ler a situação do conector",
  note: "Recarregue a página para tentar de novo.",
  action: "Gerenciar",
};

/** Cartão "Moura Conector" da /seguranca (só admin, sites WordPress). */
export function ConnectorCard({ siteId }: { siteId: string }) {
  const [view, setView] = useState<ConnectorCardView>(LOADING);

  useEffect(() => {
    let cancelled = false;
    setView(LOADING);
    fetch(`/api/conector/chave?siteId=${siteId}`, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const state = (await r.json()) as ConnectorState;
        if (!cancelled) setView(connectorCardView(state));
      })
      .catch(() => {
        if (!cancelled) setView(UNAVAILABLE);
      });
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  return (
    <div className="glass-tile rounded-xl p-4 col-span-2 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Plug className="h-4 w-4 text-on-surface-variant shrink-0" strokeWidth={1.5} />
          <h2 className="text-[16px] heading-tight text-on-surface">
            Moura <em className="accent-word">Conector</em>
          </h2>
          <HelpTooltip helpKey="seguranca.conector" align="left" />
        </div>
        <span className={`px-3 py-0.5 rounded-full border text-[12px] font-medium whitespace-nowrap ${BADGE[view.tone]}`}>
          {view.badge}
        </span>
      </div>
      <div>
        <p className="text-[14px] font-medium text-on-surface">{view.line}</p>
        <p className="text-[12px] text-sec mt-0.5">
          {view.note}{" "}
          <Link href="/seguranca/conector" className="text-positive underline underline-offset-2 whitespace-nowrap hover:text-on-surface">
            {view.action}
          </Link>
        </p>
      </div>
    </div>
  );
}
