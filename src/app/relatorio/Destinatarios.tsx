"use client";

import React, { useCallback, useEffect, useState } from "react";
import { HelpTooltip } from "@/components/HelpTooltip";

interface Pessoa {
  nome: string;
  email: string;
}

interface SiteDestinos {
  id: string;
  name: string;
  domain: string;
  pessoas: Pessoa[];
  enviadoEm: string | null;
}

const VAZIA: Pessoa = { nome: "", email: "" };
const CAMPO = "min-w-0 rounded-[10px] border border-white/15 bg-surface px-3 py-1.5 text-[13px] text-on-surface";
const BOTAO = "rounded-full border border-white/20 px-3 py-1 text-[12px] text-on-surface disabled:opacity-40";

const quantas = (n: number) => (n === 0 ? "Ninguém ainda" : n === 1 ? "1 pessoa" : `${n} pessoas`);

/** Lista de quem recebe, por empresa. Analogia WP: a tela de Usuários, só que sem login nem senha. */
export function Destinatarios({ siteInicial }: { siteInicial: string | null }) {
  const [sites, setSites] = useState<SiteDestinos[] | null>(null);
  const [mes, setMes] = useState("");
  const [escolhido, setEscolhido] = useState(siteInicial);
  const [nova, setNova] = useState<Pessoa>(VAZIA);
  const [edicao, setEdicao] = useState<(Pessoa & { i: number }) | null>(null);
  const [removendo, setRemovendo] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const res = await fetch("/api/relatorio/destinatarios", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Não consegui ler a lista.");
      setSites(json.sites);
      setMes(json.mes);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro inesperado.");
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const site = sites?.find((s) => s.id === escolhido) ?? sites?.[0] ?? null;

  function limpar() {
    setNova(VAZIA);
    setEdicao(null);
    setRemovendo(null);
    setErro(null);
  }

  async function salvar(pessoas: Pessoa[]) {
    if (!site) return;
    setOcupado(true);
    setErro(null);
    try {
      const res = await fetch("/api/relatorio/destinatarios", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: site.id, pessoas }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Não consegui salvar.");
      await carregar();
      limpar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setOcupado(false);
    }
  }

  if (!sites || !site) {
    return <div className="solid-panel p-8 text-center text-[14px] text-on-surface">{erro ?? "Carregando…"}</div>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <nav aria-label="Empresas" className="lg:col-span-4 solid-panel p-2 flex flex-col gap-0.5">
        {sites.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-current={s.id === site.id}
            onClick={() => {
              setEscolhido(s.id);
              limpar();
            }}
            className={`flex items-center justify-between gap-3 rounded-[12px] px-3 py-1.5 text-left ${s.id === site.id ? "bg-white/10" : "hover:bg-white/5"}`}
          >
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[13px] text-on-surface">{s.name}</span>
              <span className="block truncate text-[11px] text-on-surface-variant">{s.domain}</span>
            </span>
            <span className="shrink-0 text-right text-[11px] leading-tight text-on-surface-variant">
              <span className="block">{quantas(s.pessoas.length)}</span>
              {s.enviadoEm && <span className="block text-positive">Enviado</span>}
            </span>
          </button>
        ))}
      </nav>

      <section className="lg:col-span-8 solid-panel px-5 py-4 flex flex-col gap-3">
        <div>
          <p className="rf-label text-on-surface-variant flex items-center gap-1.5">
            Quem recebe <HelpTooltip helpKey="relatorio.destinatarios" align="left" />
          </p>
          <h2 className="text-[16px] font-medium text-on-surface mt-1">{site.name}</h2>
          <p className="text-[12px] text-on-surface-variant">
            {site.enviadoEm
              ? `Relatório de ${mes} enviado em ${new Date(site.enviadoEm).toLocaleDateString("pt-BR")}.`
              : `Relatório de ${mes} ainda não enviado.`}
          </p>
        </div>

        {erro && <p role="alert" className="text-[13px] text-accent-text">{erro}</p>}

        {site.pessoas.length === 0 ? (
          <p className="text-[13px] text-sec">Ninguém cadastrado nesta empresa.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-white/[.08] max-h-[228px] overflow-y-auto">
            {site.pessoas.map((p, i) => (
              <li key={p.email} className="py-1.5">
                {edicao?.i === i ? (
                  <form
                    className="flex flex-wrap items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void salvar(site.pessoas.map((x, j) => (j === i ? { nome: edicao.nome, email: edicao.email } : x)));
                    }}
                  >
                    <input aria-label="Nome" value={edicao.nome} onChange={(e) => setEdicao({ ...edicao, nome: e.target.value })} className={`${CAMPO} flex-1`} />
                    <input aria-label="E-mail" type="email" required value={edicao.email} onChange={(e) => setEdicao({ ...edicao, email: e.target.value })} className={`${CAMPO} flex-[2]`} />
                    <button type="submit" disabled={ocupado} className={BOTAO}>Salvar</button>
                    <button type="button" onClick={limpar} className={BOTAO}>Cancelar</button>
                  </form>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="w-1/3 truncate text-[13px] text-on-surface">{p.nome || "Sem nome"}</span>
                    <span className="flex-1 min-w-0 truncate text-[13px] text-sec" title={p.email}>{p.email}</span>
                    {removendo === i ? (
                      <>
                        <button type="button" disabled={ocupado} onClick={() => void salvar(site.pessoas.filter((_, j) => j !== i))} className={`${BOTAO} text-accent-text`}>
                          Confirmar
                        </button>
                        <button type="button" onClick={limpar} className={BOTAO}>Cancelar</button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          aria-label={`Editar ${p.email}`}
                          onClick={() => {
                            limpar();
                            setEdicao({ ...p, i });
                          }}
                          className={BOTAO}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          aria-label={`Remover ${p.email}`}
                          onClick={() => {
                            limpar();
                            setRemovendo(i);
                          }}
                          className={BOTAO}
                        >
                          Remover
                        </button>
                      </>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <form
          className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            void salvar([...site.pessoas, nova]);
          }}
        >
          <input aria-label="Nome da nova pessoa" placeholder="Nome (opcional)" value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} className={`${CAMPO} flex-1`} />
          <input aria-label="E-mail da nova pessoa" type="email" required placeholder="pessoa@empresa.com.br" value={nova.email} onChange={(e) => setNova({ ...nova, email: e.target.value })} className={`${CAMPO} flex-[2]`} />
          <button type="submit" disabled={ocupado} className="rounded-full bg-accent px-5 py-1.5 text-[13px] font-medium text-surface disabled:opacity-40">
            Adicionar
          </button>
        </form>
      </section>
    </div>
  );
}
