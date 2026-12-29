"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import { ATALHOS } from "@/lib/relatorio";
import { Destinatarios } from "./Destinatarios";

interface Previa {
  rotulo: string;
  inicio: string;
  fim: string;
  ultimoDia: string;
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
  // O que vai na URL da consulta: "periodo=3m" ou "inicio=...&fim=...".
  const [consulta, setConsulta] = useState("periodo=mes");
  const [livre, setLivre] = useState(false);
  const [datas, setDatas] = useState({ inicio: "", fim: "" });
  const [carregando, setCarregando] = useState(false);

  const carregar = useCallback(async (siteId: string, busca: string, continua: () => boolean = () => true) => {
    setCarregando(true);
    setErro(null);
    try {
      const res = await fetch(`/api/relatorio?siteId=${siteId}&${busca}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Não consegui montar o relatório.");
      if (!continua()) return;
      setPrevia(json as Previa);
      setDatas({ inicio: (json as Previa).inicio, fim: (json as Previa).fim });
    } catch (err) {
      if (continua()) setErro(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      if (continua()) setCarregando(false);
    }
  }, []);

  useEffect(() => {
    setPrevia(null);
  }, [activeSiteId]);

  useEffect(() => {
    // Trocou de site ou de período no meio: a resposta antiga é ignorada.
    let atual = true;
    setErro(null);
    setRecado(null);
    setConfirmando(false);
    if (activeSiteId) void carregar(activeSiteId, consulta, () => atual);
    return () => {
      atual = false;
    };
  }, [activeSiteId, consulta, carregar]);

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
      if (activeSiteId) await carregar(activeSiteId, consulta);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setOcupado(false);
      setConfirmando(false);
    }
  }

  const podeEnviar = !!previa && !carregando && previa.liberado && previa.temConteudo && !previa.enviadoEm && previa.emails.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="rf-label text-on-surface-variant mb-1">{previa ? previa.rotulo : "Período"}</p>
          <h1 className="rf-display text-on-surface flex items-center gap-2">
            <span>
              Relatório de <em className="accent-word">resultados</em>
            </span>
            <HelpTooltip helpKey="relatorio.mensal" align="left" />
          </h1>
        </div>
        <div role="tablist" aria-label="Seções do relatório" className="flex self-start sm:self-auto rounded-full border border-white/10 p-1">
          {(
            [
              ["relatorio", "Prévia"],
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
                if (id === "relatorio" && activeSiteId) void carregar(activeSiteId, consulta);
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
            <section className="solid-panel px-5 py-3 flex flex-col gap-2">
              <p className="rf-label text-on-surface-variant flex items-center gap-1.5">
                Período <HelpTooltip helpKey="relatorio.periodo" align="left" />
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ATALHOS.map(([id, rotulo]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={!livre && consulta === `periodo=${id}`}
                    onClick={() => {
                      setLivre(false);
                      setConsulta(`periodo=${id}`);
                    }}
                    className={`rounded-full border px-3 py-1 text-[12px] ${!livre && consulta === `periodo=${id}` ? "border-accent text-on-surface bg-white/10" : "border-white/15 text-on-surface-variant"}`}
                  >
                    {rotulo}
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={livre}
                  onClick={() => setLivre(true)}
                  className={`rounded-full border px-3 py-1 text-[12px] ${livre ? "border-accent text-on-surface bg-white/10" : "border-white/15 text-on-surface-variant"}`}
                >
                  Datas
                </button>
              </div>
              {livre && (
                <form
                  className="flex flex-wrap items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setConsulta(`inicio=${datas.inicio}&fim=${datas.fim}`);
                  }}
                >
                  {(["inicio", "fim"] as const).map((campo) => (
                    <input
                      key={campo}
                      type="date"
                      required
                      aria-label={campo === "inicio" ? "Data inicial" : "Data final"}
                      max={previa.ultimoDia}
                      value={datas[campo]}
                      onChange={(e) => setDatas({ ...datas, [campo]: e.target.value })}
                      className="rounded-[10px] border border-white/15 bg-surface px-2 py-1 text-[12px] text-on-surface [color-scheme:dark]"
                    />
                  ))}
                  <button type="submit" className="rounded-full border border-white/20 px-3 py-1 text-[12px] text-on-surface">
                    Ver
                  </button>
                </form>
              )}
              {carregando && <p role="status" className="text-[12px] text-on-surface-variant">Consultando o Google…</p>}
            </section>

            <section className="solid-panel px-5 py-3 flex flex-col gap-2">
              <p className="rf-label text-on-surface-variant flex items-center gap-1.5">
                Envio <HelpTooltip helpKey="relatorio.enviar" align="left" />
              </p>
              <p className="text-[12px] text-on-surface-variant break-all">
                {previa.emails.length > 0 ? `Para: ${previa.emails.join(", ")}` : "Ninguém cadastrado neste site."}{" "}
                <button type="button" onClick={() => setAba("destinatarios")} className="underline text-on-surface">
                  Gerenciar pessoas
                </button>
              </p>
              {previa.faltaMigration && (
                <p className="text-[12px] text-accent-text">Falta rodar a migration 0015 no Supabase para enviar.</p>
              )}
              <p className="text-[13px] text-on-surface">
                {previa.enviadoEm
                  ? `Enviado em ${new Date(previa.enviadoEm).toLocaleDateString("pt-BR")}.`
                  : !previa.temConteudo
                    ? "Sem dados de cliques nem de contatos: não há o que enviar."
                    : !previa.liberado
                      ? "O envio abre 5 dias depois do fim do período."
                      : "Ainda não enviado. Confira a prévia antes."}
              </p>
              <div className="flex flex-wrap gap-2">
                {confirmando ? (
                  <>
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => pedir({ inicio: previa.inicio, fim: previa.fim }, (j) => `Enviado para ${j.para?.join(", ")}.`)}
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
                  disabled={ocupado || carregando || !previa.temConteudo}
                  onClick={() => pedir({ inicio: previa.inicio, fim: previa.fim, teste: true }, (j) => `Teste enviado para ${j.para?.join(", ")}.`)}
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
