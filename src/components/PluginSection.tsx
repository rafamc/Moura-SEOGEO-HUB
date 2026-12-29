"use client";

import React, { useState } from "react";
import { HelpTooltip } from "@/components/HelpTooltip";
import type { PluginSummary } from "@/lib/connector-status";
import { SECURITY_HELP_BY_RULE } from "@/lib/security-areas";
import type { AuditFindingRecord } from "@/lib/types";
import { friendly } from "@/lib/watch-status";

/** O título é gravado como "Nome 1.0 tem falha conhecida: o que fazer". */
const SPLIT = " tem falha conhecida: ";

/** Linhas compactas da seção "Plugins e temas" da /seguranca. */
export function PluginAlerts({
  items,
  severity,
}: {
  items: AuditFindingRecord[];
  severity: (f: AuditFindingRecord) => React.ReactNode;
}) {
  return (
    <ul className="divide-y divide-white/[.08] border-y border-white/[.08]">
      {items.map((f) => {
        const at = f.title.lastIndexOf(SPLIT);
        const name = at < 0 ? f.title : f.title.slice(0, at + SPLIT.length - 2);
        const target = at < 0 ? "" : f.title.slice(at + SPLIT.length);
        const help = f.vertical_rule_key ? SECURITY_HELP_BY_RULE[f.vertical_rule_key] : undefined;
        return (
          <li key={f.id} className="py-3 flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              {severity(f)}
              <h3 className="text-[15px] text-on-surface">{name}</h3>
              {help && <HelpTooltip helpKey={help} align="left" />}
              {f.status !== "aberta" && (
                <span className="px-2.5 py-0.5 rounded-full glass-tile text-sec text-[11px] font-medium">
                  {f.status === "resolvida" ? "Resolvido" : "Em correção"}
                </span>
              )}
              {target && <span className="md:ml-auto text-[13px] font-medium text-on-surface">{target}</span>}
            </div>
            <p className="text-[13px] text-sec leading-relaxed">
              {f.details} {f.status !== "resolvida" && f.recommendation}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Rodapé da seção: o que foi comparado e o que não dá para avaliar. */
export function PluginCounts({ summary }: { summary: PluginSummary }) {
  const [open, setOpen] = useState(false);
  if (!summary.checkedAt) {
    return (
      <p className="text-[13px] text-sec">
        A lista chegou, mas ainda não foi comparada com a base. Use o botão Atualizar verificação.
      </p>
    );
  }
  const { clean, unknown, notCompared } = summary;
  return (
    <div className="flex flex-col gap-3 text-[13px] text-sec">
      {summary.outdated && (
        <p className="text-warning">O site enviou uma lista mais nova que esta comparação. Use o botão Atualizar verificação.</p>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1.5">
          {plural(clean, "item sem falha conhecida na base", "itens sem falha conhecida na base")}
          <HelpTooltip helpKey="seguranca.sem-falha-conhecida" align="left" />
        </span>
        {unknown.length > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="text-positive underline underline-offset-2 cursor-pointer hover:text-on-surface"
            >
              {unknown.length} sem dados para avaliar
            </button>
            <HelpTooltip helpKey="seguranca.fora-da-base" align="left" />
          </span>
        )}
        {notCompared > 0 && (
          <span className="text-warning">{plural(notCompared, "ainda não comparado", "ainda não comparados")}</span>
        )}
        <span className="text-on-surface-variant">Base consultada {friendly(new Date(summary.checkedAt), new Date())}</span>
      </div>
      {open && unknown.length > 0 && (
        <div className="rounded-xl border border-white/[.08] bg-surface-deep p-3 flex flex-wrap items-center gap-2">
          {unknown.map((u, i) => (
            <span key={i} className="px-2.5 py-0.5 rounded-full glass-tile text-on-surface text-[12px]">
              {u.name} {u.version ?? "(sem versão)"}
            </span>
          ))}
          <span className="text-[12px]">A base não tem dados deles, ou o item não informa a versão. Confira com o fabricante.</span>
        </div>
      )}
    </div>
  );
}
