"use client";

import React, { useEffect, useState } from "react";
import { HelpTooltip } from "@/components/HelpTooltip";
import type { Leitura, Regra } from "@/lib/alerts";
import type { HelpKey } from "@/lib/help-content";

interface SiteLinha {
  id: string;
  name: string;
  domain: string;
  leituras: Record<Regra, Leitura>;
}

const COLUNAS: Array<{ regra: Regra; titulo: string; helpKey: HelpKey }> = [
  { regra: "conexao", titulo: "Conexão Google", helpKey: "alertas.conexao" },
  { regra: "queda", titulo: "Cliques do Google", helpKey: "alertas.queda" },
  { regra: "contato", titulo: "Contatos", helpKey: "alertas.contato" },
];

const SELOS = {
  alerta: { rotulo: "Alerta", classe: "border-accent/50 text-accent bg-accent/10" },
  ok: { rotulo: "Tudo certo", classe: "border-white/15 text-on-surface" },
  sem_base: { rotulo: "Sem base ainda", classe: "border-white/10 text-on-surface-variant" },
} as const;

const temAlerta = (s: SiteLinha) => COLUNAS.filter((c) => s.leituras[c.regra].estado === "alerta").length;

export default function AlertasPage() {
  const [dados, setDados] = useState<{ sites: SiteLinha[]; emailPronto: boolean } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/alertas", { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || "Não consegui ler os alertas.");
        setDados(json);
      } catch (err) {
        setErro(err instanceof Error ? err.message : "Erro inesperado.");
      }
    })();
  }, []);

  const sites = dados ? [...dados.sites].sort((a, b) => temAlerta(b) - temAlerta(a)) : [];
  const total = sites.reduce((s, x) => s + temAlerta(x), 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <p className="rf-label text-on-surface-variant mb-1">Todos os sites</p>
          <h1 className="rf-display text-on-surface">
            O que pede <em className="accent-word">atenção</em>
          </h1>
        </div>
        {dados && (
          <p className="text-[13px] text-sec flex items-center gap-1.5">
            {total === 0 ? "Nenhum alerta agora" : `${total} ${total === 1 ? "alerta" : "alertas"} agora`}
            <HelpTooltip helpKey="alertas.email" align="right" />
          </p>
        )}
      </div>

      {erro && <div className="solid-panel p-8 text-center text-[14px] text-on-surface">{erro}</div>}
      {!erro && !dados && <div className="solid-panel p-8 text-center text-[14px] text-on-surface">Conferindo os sites…</div>}
      {dados && !dados.emailPronto && (
        <p className="glass-tile rounded-[14px] px-4 py-2 text-[13px] text-on-surface">
          O aviso por e-mail está parado: falta rodar a migration 0013 no Supabase.
        </p>
      )}

      {dados && (
        <section className="solid-panel px-4 py-2 overflow-x-auto">
          <table className="w-full min-w-[720px] table-fixed text-left">
            <thead>
              <tr className="border-b border-white/[.08] text-[12px] text-sec">
                <th scope="col" className="py-2 w-[25%] font-medium">Site</th>
                {COLUNAS.map((c) => (
                  <th key={c.regra} scope="col" className="py-2 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      {c.titulo} <HelpTooltip helpKey={c.helpKey} />
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[.06]">
              {sites.map((s) => (
                <tr key={s.id}>
                  <td className="py-1.5 pr-3 leading-tight">
                    <span className="block truncate text-[13px] text-on-surface" title={s.name}>{s.name}</span>
                    <span className="block truncate text-[11px] text-on-surface-variant">{s.domain}</span>
                  </td>
                  {COLUNAS.map((c) => {
                    const leitura = s.leituras[c.regra];
                    const selo = SELOS[leitura.estado];
                    return (
                      <td key={c.regra} className="py-1.5 pr-3 text-[12px] leading-tight text-on-surface-variant">
                        <span className={`mr-1.5 inline-block rounded-full border px-2 text-[11px] leading-4 ${selo.classe}`}>{selo.rotulo}</span>
                        {leitura.texto}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
