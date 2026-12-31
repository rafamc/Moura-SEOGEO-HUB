"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { HelpTooltip } from "@/components/HelpTooltip";
import type { ModoLeads } from "@/lib/leads";

const MODOS: { id: ModoLeads; nome: string; guarda: string }[] = [
  { id: "minimo", nome: "Mínimo", guarda: "Nome, telefone ou e-mail, etapa, origem e datas." },
  { id: "completo", nome: "Completo", guarda: "Tudo do mínimo, mais empresa, mensagem, página e anotação." },
];

/** Janela para ligar o registro no site e escolher o modo. Montada só enquanto está aberta. */
export function AjustesLeads({ siteId, siteNome, saude, ligado: ligadoInicial, modo: modoInicial, onFechar, onSalvo }: {
  siteId: string;
  siteNome: string;
  /** Site de saúde: o modo completo fica bloqueado. */
  saude: boolean;
  ligado: boolean;
  modo: ModoLeads;
  onFechar: () => void;
  onSalvo: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [ligado, setLigado] = useState(ligadoInicial);
  const [modo, setModo] = useState<ModoLeads>(saude ? "minimo" : modoInicial);
  // Quantos contatos perdem dados na troca para o mínimo. Preenchido = esperando a confirmação.
  const [confirmar, setConfirmar] = useState<number | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Mesmo comportamento da janela "Registrar contato".
  useLayoutEffect(() => {
    const janela = ref.current;
    janela?.showModal();
    janela?.querySelector<HTMLInputElement>('input[role="switch"]')?.focus();
    return () => janela?.close();
  }, []);

  async function salvar(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      const res = await fetch("/api/leads", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId, ligado, modo, apagarDe: confirmar }),
      });
      const json = (await res.json().catch(() => ({}))) as { confirmar?: number; error?: string };
      if (res.status === 409 && json.confirmar) {
        setConfirmar(json.confirmar);
        setSalvando(false);
        return;
      }
      if (!res.ok) throw new Error(json.error || "Não foi possível salvar os ajustes.");
      onSalvo();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro inesperado.");
      setSalvando(false);
    }
  }

  const travado = salvando || confirmar !== null;
  return (
    <dialog
      ref={ref}
      aria-labelledby="ajustes-leads-titulo"
      onCancel={(ev) => {
        ev.preventDefault();
        if (!salvando) onFechar();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-[640px] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[20px] border border-white/[.14] bg-surface-panel p-5 text-on-surface backdrop:bg-black/60"
    >
      <div className="flex items-start gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 id="ajustes-leads-titulo" className="text-[18px] font-medium">Ajustes do registro</h2>
            <HelpTooltip helpKey="leads.ajustes" align="left" />
          </div>
          <p className="text-[12px] text-on-surface-variant">Valem só para {siteNome}.</p>
        </div>
        <button type="button" aria-label="Fechar" disabled={salvando} onClick={onFechar} className="ml-auto p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface cursor-pointer">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={salvar} className="mt-4 flex flex-col gap-4">
        <label className="glass-tile rounded-[14px] px-4 py-3 flex items-center gap-4 cursor-pointer">
          <span className="flex-1">
            <span className="block text-[14px] font-medium">Registrar leads neste site</span>
            <span className="block text-[12px] text-on-surface-variant">
              {ligado ? "Contatos novos podem ser registrados." : "Contatos novos não entram. Os antigos não são apagados."}
            </span>
          </span>
          <input type="checkbox" role="switch" checked={ligado} disabled={travado} onChange={(ev) => setLigado(ev.target.checked)} className="peer sr-only" />
          <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full border border-white/[.25] bg-white/[.08] after:absolute after:left-[3px] after:top-[3px] after:h-4 after:w-4 after:rounded-full after:bg-on-surface after:transition-transform peer-checked:bg-accent peer-checked:border-accent peer-checked:after:bg-on-accent peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-accent" />
        </label>

        <fieldset disabled={travado}>
          <legend className="mb-2 text-[12px] text-sec">O que guardar de cada pessoa</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MODOS.map((m) => {
              const bloqueado = saude && m.id === "completo";
              return (
                <label
                  key={m.id}
                  className={`rounded-[14px] border px-4 py-3 flex items-start gap-3 focus-within:ring-2 focus-within:ring-accent ${
                    modo === m.id ? "border-accent bg-white/[.06]" : "border-white/[.14]"
                  } ${bloqueado ? "opacity-50" : "cursor-pointer"}`}
                >
                  <input type="radio" name="modo" value={m.id} checked={modo === m.id} disabled={bloqueado} onChange={() => setModo(m.id)} className="mt-1 accent-[var(--color-accent)]" />
                  <span>
                    <span className="block text-[14px] font-medium">{m.nome}</span>
                    <span className="block text-[12px] text-on-surface-variant">{m.guarda}</span>
                  </span>
                </label>
              );
            })}
          </div>
          <div className="mt-2 flex items-start gap-1.5 text-[12px] text-on-surface-variant">
            <p>
              {saude
                ? "Este é um site de saúde: só o modo mínimo. A mensagem do formulário pode contar algo sobre a saúde da pessoa."
                : "Site de saúde não deve usar o completo: a mensagem pode contar algo sobre a saúde da pessoa."}
            </p>
            <HelpTooltip helpKey="leads.modo" align="right" side="top" />
          </div>
        </fieldset>

        <p className="border-t border-white/[.08] pt-3 text-[12px] text-on-surface-variant">
          <span className="text-on-surface">Para o formulário entrar sozinho:</span> ligue aqui e, no WordPress do site, instale o Moura Conector 1.4 ou mais novo. Depois abra Configurações &gt; Moura Conector &gt; Leads no Moura Hub e escolha o formulário e os campos. Funciona com o Contact Form 7.
        </p>

        {confirmar === null ? (
          <div className="flex flex-wrap items-center justify-end gap-3">
            <p role="alert" className="mr-auto text-[13px] text-warning">{erro}</p>
            <button type="button" disabled={salvando} onClick={onFechar} className="btn-secondary h-10 px-5 text-[13px] cursor-pointer">Cancelar</button>
            <button type="submit" disabled={salvando} className="btn-amber h-10 px-5 text-[13px] cursor-pointer disabled:opacity-50">{salvando ? "Salvando…" : "Salvar ajustes"}</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-3">
            <p role="alert" className="w-full text-[13px] text-warning">
              {confirmar === 1 ? "1 contato vai perder" : `${confirmar.toLocaleString("pt-BR")} contatos vão perder`} empresa, mensagem, página e anotação, sem volta. Nome, telefone, e-mail e etapa ficam.
              {erro && <span className="block mt-1">{erro}</span>}
            </p>
            <button
              type="button"
              autoFocus
              disabled={salvando}
              onClick={() => {
                setConfirmar(null);
                setErro(null);
              }}
              className="btn-secondary h-10 px-5 text-[13px] cursor-pointer"
            >
              Voltar
            </button>
            <button type="submit" disabled={salvando} className="btn-amber h-10 px-5 text-[13px] cursor-pointer disabled:opacity-50">{salvando ? "Apagando…" : "Apagar e usar o mínimo"}</button>
          </div>
        )}
      </form>
    </dialog>
  );
}
