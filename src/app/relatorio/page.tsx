"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import { Destinatarios } from "./Destinatarios";

interface Previa {
  mes: string;
  mesId: string;
  assunto: string;
  meuEmail: string;
  html: string;
  avisos: string[];
  temConteudo: boolean;
  liberado: boolean;
  emails: string[];
  enviadoEm: string | null;
  faltaMigration: boolean;
}

const BOTAO = "rounded-full px-5 py-2 text-[13px] font-medium disabled:opacity-40 disabled:cursor-not-allowed";

export default function RelatorioPage() {
  const { activeSiteId } = useAppContext();
  const [previa, setPrevia] = useState<Previa | null>(null);
  const [aba, setAba] = useState<"relatorio" | "destinatarios">("relatorio");
  const [erro, setErro] = useState<string | null>(null);
  const [recado, setRecado] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  const carregar = useCallback(async (siteId: string, continua: () => boolean = () => true) => {
    try {
      const res = await fetch(`/api/relatorio?siteId=${siteId}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Não consegui montar o relatório.");
      if (!continua()) return;
      setPrevia(json as Previa);
    } catch (err) {
      if (continua()) setErro(err instanceof Error ? err.message : "Erro inesperado.");
    }
  }, []);

  useEffect(() => {
    // Trocou de site no meio: a resposta antiga é ignorada.
    let atual = true;
    setPrevia(null);
    setErro(null);
    setRecado(null);
    setConfirmando(false);
    if (activeSiteId) void carregar(activeSiteId, () => atual);
    return () => {
      atual = false;
    };
  }, [activeSiteId, carregar]);

  async function pedir(corpo: Record<string, unknown>, sucesso: (json: { para?: string[] }) => string) {
    setOcupado(true);
    setErro(null);
    setRecado(null);
    try {
      const res = await fetch("/api/relatorio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: activeSiteId, ...corpo }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Não deu certo.");
      setRecado(sucesso(json));
      if (activeSiteId) await carregar(activeSiteId);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setOcupado(false);
      setConfirmando(false);
    }
  }

  const podeEnviar = !!previa && previa.liberado && previa.temConteudo && !previa.enviadoEm && previa.emails.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="rf-label text-on-surface-variant mb-1">{previa ? previa.mes : "Mês fechado"}</p>
          <h1 className="rf-display text-on-surface flex items-center gap-2">
            <span>
              Relatório <em className="accent-word">mensal</em>
            </span>
            <HelpTooltip helpKey="relatorio.mensal" align="left" />
          </h1>
        </div>
        <div role="tablist" aria-label="Seções do relatório" className="flex self-start sm:self-auto rounded-full border border-white/10 p-1">
          {(
            [
              ["relatorio", "Relatório do mês"],
              ["destinatarios", "Destinatários"],
            ] as const
          ).map(([id, rotulo]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={aba === id}
              onClick={() => {
                setAba(id);
                // Voltando da lista, a prévia precisa saber quem recebe agora.
                if (id === "relatorio" && activeSiteId) void carregar(activeSiteId);
              }}
              className={`rounded-full px-4 py-1.5 text-[13px] ${aba === id ? "bg-white/10 text-on-surface" : "text-on-surface-variant"}`}
            >
              {rotulo}
            </button>
          ))}
        </div>
      </div>

      {aba === "destinatarios" ? (
        <Destinatarios siteInicial={activeSiteId} />
      ) : (
      <>
      {erro && <p role="alert" className="glass-tile rounded-[14px] px-4 py-2 text-[13px] text-accent-text">{erro}</p>}
      {!previa && !erro && <div className="solid-panel p-8 text-center text-[14px] text-on-surface">Consultando o Google…</div>}

      {previa && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 flex flex-col gap-3">
            <section className="solid-panel px-5 py-4 flex flex-col gap-2">
              <p className="rf-label text-on-surface-variant flex items-center gap-1.5">
                Quem recebe <HelpTooltip helpKey="relatorio.destinatarios" align="left" />
              </p>
              <p className="text-[13px] text-on-surface break-all">
                {previa.emails.length > 0 ? previa.emails.join(", ") : "Ninguém cadastrado neste site."}
              </p>
              <button type="button" onClick={() => setAba("destinatarios")} className={`${BOTAO} self-start border border-white/20 text-on-surface`}>
                Gerenciar pessoas
              </button>
              {previa.faltaMigration && (
                <p className="text-[12px] text-accent-text">Falta rodar a migration 0015 no Supabase para salvar e enviar.</p>
              )}
            </section>

            <section className="solid-panel px-5 py-4 flex flex-col gap-3">
              <p className="rf-label text-on-surface-variant flex items-center gap-1.5">
                Envio <HelpTooltip helpKey="relatorio.enviar" align="left" />
              </p>
              <p className="text-[13px] text-on-surface">
                {previa.enviadoEm
                  ? `Enviado em ${new Date(previa.enviadoEm).toLocaleDateString("pt-BR")}.`
                  : !previa.temConteudo
                    ? "Sem dados de cliques nem de contatos: não há o que enviar."
                    : !previa.liberado
                      ? "O envio ao cliente abre no dia 5."
                      : "Ainda não enviado. Confira a prévia antes."}
              </p>
              <div className="flex flex-wrap gap-2">
                {confirmando ? (
                  <>
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => pedir({ mesId: previa.mesId }, (j) => `Enviado para ${j.para?.join(", ")}.`)}
                      className={`${BOTAO} bg-accent text-surface`}
                    >
                      Confirmar envio para {previa.emails.length}
                    </button>
                    <button type="button" onClick={() => setConfirmando(false)} className={`${BOTAO} border border-white/20 text-on-surface`}>
                      Cancelar
                    </button>
                  </>
                ) : (
                  <button type="button" disabled={ocupado || !podeEnviar} onClick={() => setConfirmando(true)} className={`${BOTAO} bg-accent text-surface`}>
                    Enviar ao cliente
                  </button>
                )}
                <button
                  type="button"
                  disabled={ocupado || !previa.temConteudo}
                  onClick={() => pedir({ mesId: previa.mesId, teste: true }, (j) => `Teste enviado para ${j.para?.join(", ")}.`)}
                  className={`${BOTAO} border border-white/20 text-on-surface`}
                >
                  Enviar teste para mim
                </button>
              </div>
              <p className="text-[12px] text-on-surface-variant break-all">O teste vai só para {previa.meuEmail}, o e-mail do seu login.</p>
              {recado && <p role="status" className="text-[12px] text-positive">{recado}</p>}
            </section>

            {previa.avisos.length > 0 && (
              <section className="glass-tile rounded-[14px] px-5 py-3">
                <p className="rf-label text-on-surface-variant flex items-center gap-1.5">
                  Ficou de fora do e-mail <HelpTooltip helpKey="relatorio.avisos" align="left" />
                </p>
                <ul className="mt-1.5 flex flex-col gap-1 text-[12px] text-on-surface">
                  {previa.avisos.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <section className="lg:col-span-7 solid-panel p-3 flex flex-col gap-2" aria-label="Prévia do e-mail">
            <p className="px-2 text-[12px] text-on-surface-variant truncate">Assunto: {previa.assunto}</p>
            {/* sandbox sem scripts: o HTML do e-mail só é desenhado */}
            <iframe
              title="Prévia do e-mail"
              srcDoc={previa.html}
              sandbox=""
              className="w-full h-[640px] lg:h-[calc(100vh-266px)] rounded-[12px] border border-white/10"
            />
          </section>
        </div>
      )}
      </>
      )}
    </div>
  );
}
