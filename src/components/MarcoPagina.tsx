"use client";

import React, { useState } from "react";

/** id do <datalist> com as páginas conhecidas (fica na tela de Dados). */
export const LISTA_PAGINAS_ID = "marco-paginas-conhecidas";

/** Mostra a página ligada ao marco e deixa trocar, ligar ou desligar. */
export function MarcoPagina({
  pagina,
  onSalvar,
}: {
  pagina: string | null;
  /** Devolve a mensagem de erro, ou null quando deu certo. */
  onSalvar: (pagina: string) => Promise<string | null>;
}) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const falha = await onSalvar(valor);
    setSalvando(false);
    setErro(falha);
    if (!falha) setEditando(false);
  }

  if (!editando) {
    return (
      <p className="text-[12px] mt-1 flex items-center gap-2 min-w-0">
        {pagina && (
          <span className="font-mono-code text-on-surface truncate" title={pagina}>
            {pagina}
          </span>
        )}
        <button
          type="button"
          onClick={() => {
            setValor(pagina ?? "");
            setErro(null);
            setEditando(true);
          }}
          className="text-accent-text hover:underline cursor-pointer shrink-0"
        >
          {pagina ? "Trocar página" : "Ligar a uma página"}
        </button>
      </p>
    );
  }

  return (
    <form onSubmit={salvar} className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px]">
      <input
        type="text"
        autoFocus
        list={LISTA_PAGINAS_ID}
        aria-label="Página ligada ao marco"
        placeholder="/pagina/ (vazio = site inteiro)"
        value={valor}
        onChange={(e) => setValor(e.target.value)}
        className="flex-1 min-w-[180px] input-dark rounded-lg px-3 py-1.5 text-[12px] font-mono-code"
      />
      <button type="submit" disabled={salvando} className="text-accent-text hover:underline cursor-pointer">
        {salvando ? "Salvando..." : "Salvar"}
      </button>
      <button
        type="button"
        onClick={() => setEditando(false)}
        className="text-sec hover:text-on-surface cursor-pointer"
      >
        Cancelar
      </button>
      {erro && (
        <span role="alert" className="basis-full text-accent-text">
          {erro}
        </span>
      )}
    </form>
  );
}
