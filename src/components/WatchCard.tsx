"use client";

import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { HelpTooltip } from "@/components/HelpTooltip";
import { watchStatusView, type WatchState, type WatchStatusView } from "@/lib/watch-status";

const BADGE: Record<WatchStatusView["tone"], string> = {
  info: "bg-positive/15 border-positive/35 text-positive",
  warning: "bg-warning/15 border-warning/35 text-warning",
  neutral: "bg-white/[.06] border-white/[.14] text-on-surface-variant",
};

const LOADING: WatchStatusView = { tone: "neutral", badge: "Lendo...", line: "Consultando o vigia", note: "" };
const UNAVAILABLE: WatchStatusView = {
  tone: "neutral",
  badge: "Indisponível",
  line: "Não foi possível ler a situação do vigia",
  note: "Isso não diz nada sobre o site. Recarregue a página para tentar de novo.",
};

/** Cartão "Vigia diário" da /seguranca (só admin). */
export function WatchCard({ siteId }: { siteId: string }) {
  const [view, setView] = useState<WatchStatusView>(LOADING);

  useEffect(() => {
    let cancelled = false;
    setView(LOADING);
    fetch(`/api/seguranca/vigia?siteId=${siteId}`, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const json = (await r.json()) as { state: WatchState | null };
        if (!cancelled) setView(watchStatusView(json.state));
      })
      .catch(() => {
        if (!cancelled) setView(UNAVAILABLE);
      });
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  return (
    <div className="glass-tile rounded-xl p-4 col-span-2 flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-on-surface-variant shrink-0" strokeWidth={1.5} />
          <h2 className="text-[16px] heading-tight text-on-surface">
            Vigia <em className="accent-word">diário</em>
          </h2>
          <HelpTooltip helpKey="seguranca.vigia" align="left" />
        </div>
        <span className={`px-3 py-0.5 rounded-full border text-[12px] font-medium whitespace-nowrap ${BADGE[view.tone]}`}>
          {view.badge}
        </span>
      </div>
      <div>
        <p className="text-[14px] font-medium text-on-surface">{view.line}</p>
        {view.note && <p className="text-[12px] text-sec mt-0.5">{view.note}</p>}
      </div>
    </div>
  );
}
