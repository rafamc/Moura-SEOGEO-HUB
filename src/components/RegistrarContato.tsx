"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { ETAPAS, MAX_NOTA, NOME_ETAPA, NOME_ORIGEM, ORIGENS_MANUAIS, diaEmBrasilia, type ModoLeads } from "@/lib/leads";

const ROTULO = "flex flex-col gap-1 text-[12px] text-on-surface-variant";
const CAMPO = "input-dark h-10 w-full px-3 text-[13px] [color-scheme:dark]";

/** Janela para anotar quem chegou por WhatsApp, telefone ou indicação. Montada só enquanto está aberta. */
export function RegistrarContato({ siteId, siteNome, modo, onFechar, onSalvo }: {
  siteId: string;
  siteNome: string;
  modo: ModoLeads;
  onFechar: () => void;
  onSalvo: (id: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const hoje = diaEmBrasilia(new Date());

  // showModal prende o foco, fecha com Esc e deixa o resto da tela inativo.
  // Layout effect: fecha antes de sair da página, e o foco volta para o botão que abriu.
  useLayoutEffect(() => {
    const janela = ref.current;
    janela?.showModal();
    janela?.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
    return () => janela?.close();
  }, []);

  async function salvar(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const campos = Object.fromEntries(new FormData(ev.currentTarget));
    setSalvando(true);
    setErro(null);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...campos, siteId }),
      });
      const json = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !json.id) throw new Error(json.error || "Não foi possível salvar o contato.");
      onSalvo(json.id);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro inesperado.");
      setSalvando(false);
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="registrar-contato-titulo"
      onCancel={(ev) => {
        ev.preventDefault();
        if (!salvando) onFechar();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-[640px] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[20px] border border-white/[.14] bg-surface-panel p-5 text-on-surface backdrop:bg-black/60"
    >
      <div className="flex items-start gap-3">
        <div>
          <h2 id="registrar-contato-titulo" className="text-[18px] font-medium">Registrar contato</h2>
          <p className="text-[12px] text-on-surface-variant">Para quem chegou sem passar pelo formulário de {siteNome}.</p>
        </div>
        <button type="button" aria-label="Fechar" disabled={salvando} onClick={onFechar} className="ml-auto p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface cursor-pointer">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* noValidate: as mensagens vêm da mesma regra que o servidor usa. */}
      <form noValidate onSubmit={salvar} className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className={`${ROTULO} ${modo === "minimo" ? "sm:col-span-2" : ""}`}>
          Nome
          <input name="name" maxLength={200} autoComplete="off" className={CAMPO} />
        </label>
        {modo === "completo" && (
          <label className={ROTULO}>
            Empresa (opcional)
            <input name="company" maxLength={200} autoComplete="off" className={CAMPO} />
          </label>
        )}
        <label className={ROTULO}>
          WhatsApp ou telefone, com DDD
          <input name="phone" type="tel" maxLength={60} autoComplete="off" placeholder="(00) 00000-0000" className={CAMPO} />
        </label>
        <label className={ROTULO}>
          E-mail
          <input name="email" type="email" maxLength={254} autoComplete="off" className={CAMPO} />
        </label>
        <p className="sm:col-span-2 -mt-1.5 text-[12px] text-on-surface-variant">Basta um dos dois: telefone ou e-mail.</p>
        <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3">
          <label className={ROTULO}>
            Por onde chegou
            <select name="source" defaultValue="whatsapp" className={CAMPO}>
              {ORIGENS_MANUAIS.map((o) => <option key={o} value={o}>{NOME_ORIGEM[o]}</option>)}
            </select>
          </label>
          <label className={ROTULO}>
            Etapa
            <select name="stage" defaultValue="contato" className={CAMPO}>
              {ETAPAS.map((e) => <option key={e} value={e}>{NOME_ETAPA[e]}</option>)}
            </select>
          </label>
          <label className={ROTULO}>
            Dia do contato
            <input name="day" type="date" defaultValue={hoje} max={hoje} className={CAMPO} />
          </label>
        </div>
        {modo === "completo" ? (
          <label className={`${ROTULO} sm:col-span-2`}>
            Anotação (opcional)
            <textarea name="note" rows={2} maxLength={MAX_NOTA} placeholder="Ex.: indicada por um cliente, quer refazer o site" className="input-dark w-full px-3 py-2 text-[13px] leading-snug" />
          </label>
        ) : (
          <p className="sm:col-span-2 text-[12px] text-on-surface-variant">Este site guarda só nome, contato e etapa.</p>
        )}
        <div className="sm:col-span-2 flex flex-wrap items-center justify-end gap-3">
          <p role="alert" className="mr-auto text-[13px] text-warning">{erro}</p>
          <button type="button" disabled={salvando} onClick={onFechar} className="btn-secondary h-10 px-5 text-[13px] cursor-pointer">Cancelar</button>
          <button type="submit" disabled={salvando} className="btn-amber h-10 px-5 text-[13px] cursor-pointer disabled:opacity-50">{salvando ? "Salvando…" : "Salvar contato"}</button>
        </div>
      </form>
    </dialog>
  );
}
