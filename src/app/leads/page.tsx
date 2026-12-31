"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Mail, MessageCircle, Phone, Plus, Settings2, Trash2 } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { AjustesLeads } from "@/components/AjustesLeads";
import { HelpTooltip } from "@/components/HelpTooltip";
import { RegistrarContato } from "@/components/RegistrarContato";
import { ETAPAS, MAX_NOTA, NOME_ETAPA, NOME_ORIGEM, ehSiteDeSaude, limpezaAtrasada, linkWhatsApp, type Etapa, type Lead, type ModoLeads, type RespostaLeads } from "@/lib/leads";

// Quantas linhas cabem sem rolagem em 1366×650.
const LEADS_POR_VEZ = 8;

const COR_ETAPA: Record<Etapa, string> = {
  contato: "text-accent-text",
  proposta: "text-warning",
  fechou: "text-positive",
  perdeu: "text-sec",
};

const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
// Registro manual só informa o dia: mostrar hora seria inventar.
const diaAno = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");
const diaHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

type Mudanca = { stage?: Etapa; note?: string };

function Detalhe({ lead, modo, ocupado, onMudar, onApagar }: {
  lead: Lead;
  modo: ModoLeads;
  ocupado: boolean;
  onMudar: (m: Mudanca) => void;
  onApagar: () => void;
}) {
  const [nota, setNota] = useState(lead.note ?? "");
  const [confirmando, setConfirmando] = useState(false);
  const whats = linkWhatsApp(lead.phone);
  const link = "inline-flex items-center gap-1.5 text-accent-text hover:underline min-w-0";
  return (
    <section aria-label="Contato escolhido" className="lg:col-span-3 solid-panel px-4 py-3 flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0">
          <h2 className="text-[16px] font-medium text-on-surface truncate" title={lead.name}>{lead.name}</h2>
          <p className="text-[12px] text-on-surface-variant truncate">
            {lead.company && `${lead.company} · `}
            {NOME_ORIGEM[lead.source]}
            {lead.page_path && ` em ${lead.page_path}`} · {lead.source === "formulario" ? diaHora(lead.arrived_at) : diaAno(lead.arrived_at)}
          </p>
        </div>
        {confirmando ? (
          <div className="ml-auto shrink-0 flex items-center gap-2 text-[12px]" role="group" aria-label="Confirmar exclusão">
            <span className="text-on-surface">Apagar para sempre?</span>
            <button type="button" disabled={ocupado} onClick={onApagar} className="text-accent-text font-medium hover:underline cursor-pointer disabled:opacity-50">Apagar</button>
            <button type="button" autoFocus onClick={() => setConfirmando(false)} className="text-on-surface-variant hover:underline cursor-pointer">Cancelar</button>
          </div>
        ) : (
          <div className="ml-auto shrink-0 flex items-center gap-1.5 text-[12px]">
            <button type="button" onClick={() => setConfirmando(true)} className="inline-flex items-center gap-1.5 text-on-surface-variant hover:text-on-surface cursor-pointer">
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" /> Apagar contato
            </button>
            <HelpTooltip helpKey="leads.apagar" align="right" />
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]">
        {lead.phone &&
          (whats ? (
            <a href={whats} target="_blank" rel="noreferrer" className={link} title="Abrir a conversa no WhatsApp">
              <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" /> {lead.phone}
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-on-surface">
              <Phone className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" /> {lead.phone}
            </span>
          ))}
        {lead.email && (
          <a href={`mailto:${encodeURIComponent(lead.email)}`} className={link} title="Escrever um e-mail">
            <Mail className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" /> <span className="truncate">{lead.email}</span>
          </a>
        )}
      </div>

      {lead.mail_failed && (
        <p className="text-[13px] text-warning flex items-center gap-1.5">
          <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          O e-mail deste formulário não saiu: este contato só está aqui.
          <HelpTooltip helpKey="leads.emailFalhou" align="right" />
        </p>
      )}

      {lead.message && (
        <div tabIndex={0} role="region" aria-label="Mensagem" className="glass-tile rounded-[14px] px-4 py-3 text-[13px] leading-relaxed text-on-surface whitespace-pre-wrap break-words max-h-[88px] overflow-y-auto">
          {lead.message}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Etapa do contato">
          <span className="text-[12px] text-sec flex items-center gap-1">Etapa <HelpTooltip helpKey="leads.etapas" align="left" /></span>
          {ETAPAS.map((e) => (
            <button
              key={e}
              type="button"
              aria-pressed={lead.stage === e}
              disabled={ocupado || lead.stage === e}
              onClick={() => onMudar({ stage: e })}
              className={`h-8 px-3.5 rounded-full text-[13px] border ${
                lead.stage === e
                  ? "bg-primary border-accent text-on-surface font-medium"
                  : "border-white/[.14] text-on-surface-variant hover:text-on-surface cursor-pointer disabled:opacity-50"
              }`}
            >
              {NOME_ETAPA[e]}
            </button>
          ))}
        </div>
        <p className="text-[12px] text-on-surface-variant">
          {lead.lead_events.length > 4 && "… → "}
          {lead.lead_events.slice(-4).map((ev) => `${NOME_ETAPA[ev.stage]} ${dia(ev.at)}`).join(" → ")}
        </p>
      </div>

      {modo === "completo" && (
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            onMudar({ note: nota });
          }}
          className="flex items-end gap-2"
        >
          <label className="flex-1 text-[12px] text-sec">
            Anotação
            <textarea
              rows={2}
              maxLength={MAX_NOTA}
              value={nota}
              onChange={(ev) => setNota(ev.target.value)}
              placeholder="Ex.: pediu retorno na segunda"
              className="input-dark mt-1 w-full px-3 py-2 text-[13px] leading-snug"
            />
          </label>
          <button type="submit" disabled={ocupado || nota.trim() === (lead.note ?? "")} className="btn-amber h-9 px-4 text-[13px] cursor-pointer disabled:opacity-40 disabled:cursor-default">
            Salvar
          </button>
        </form>
      )}
    </section>
  );
}

/** O prazo e a prova de que a limpeza está rodando. */
function RodapeLimpeza({ limpeza, ajuda }: { limpeza: RespostaLeads["limpeza"]; ajuda: "top" | "bottom" }) {
  const atrasada = limpeza !== null && limpezaAtrasada(limpeza.em, new Date());
  const quando = limpeza && new Date(limpeza.em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
  return (
    <div className="text-[12px] text-on-surface-variant flex items-center gap-1.5">
      <p>
        Dados pessoais saem sozinhos após 12 meses sem movimento.{" "}
        {!limpeza ? (
          "A limpeza automática ainda não rodou."
        ) : atrasada ? (
          <span className="text-warning">A limpeza não roda desde {quando}. Confira o Cron Job na Hostinger.</span>
        ) : (
          `Última limpeza, somando todos os sites: ${quando}, ${limpeza.apagados === 1 ? "1 contato" : `${limpeza.apagados.toLocaleString("pt-BR")} contatos`}.`
        )}
      </p>
      <HelpTooltip helpKey="leads.privacidade" side={ajuda} />
    </div>
  );
}

export default function LeadsPage() {
  const { activeSiteId, activeSite, authLoading } = useAppContext();
  const [data, setData] = useState<(RespostaLeads & { siteId: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Etapa | null>(null);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [inicio, setInicio] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [registrando, setRegistrando] = useState(false);
  // "ligar" abre os ajustes com a chave já ligada; ainda é preciso salvar.
  const [ajustando, setAjustando] = useState<"abrir" | "ligar" | null>(null);
  const siteRef = useRef(activeSiteId);
  siteRef.current = activeSiteId;

  const load = useCallback(async (siteId: string, signal?: AbortSignal) => {
    setError(null);
    try {
      const res = await fetch(`/api/leads?siteId=${siteId}`, { cache: "no-store", signal });
      const json = (await res.json().catch(() => ({}))) as RespostaLeads & { error?: string };
      if (!res.ok) throw new Error(json.error || "Falha ao carregar os leads.");
      // Trocaram de site enquanto carregava: descarta.
      if (siteRef.current === siteId) setData({ ...json, siteId });
    } catch (err) {
      if (signal?.aborted || siteRef.current !== siteId) return;
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    }
  }, []);

  useEffect(() => {
    setInicio(0);
    setFiltro(null);
    setEscolhido(null);
    setAviso(null);
    setRegistrando(false);
    setAjustando(null);
    if (authLoading || !activeSiteId) return;
    const controller = new AbortController();
    void load(activeSiteId, controller.signal);
    return () => controller.abort();
  }, [authLoading, activeSiteId, load]);

  /** Salva ou apaga e lê a lista de novo, para os totais baterem com o banco. */
  async function gravar(url: string, init: RequestInit) {
    const siteId = activeSiteId;
    setOcupado(true);
    setAviso(null);
    try {
      const res = await fetch(url, init);
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Não foi possível salvar.");
      await load(siteId);
    } catch (err) {
      if (siteRef.current === siteId) setAviso(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setOcupado(false);
    }
  }

  const pronto = data?.siteId === activeSiteId ? data : null;
  const cabecalho = (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <p className="rf-label text-on-surface-variant mb-1">{activeSite?.slug} · Quem procurou o site</p>
        <h1 className="rf-display text-on-surface flex items-center gap-2">
          <span>Registro de <em className="accent-word">leads</em></span>
          <HelpTooltip helpKey="leads.tela" align="left" />
        </h1>
      </div>
      {pronto && !error && (
        <div className="sm:ml-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setAjustando("abrir")} className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center gap-2 cursor-pointer">
            <Settings2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Ajustes
          </button>
          {pronto.ligado && (
            <>
              <button type="button" onClick={() => setRegistrando(true)} className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center gap-2 cursor-pointer">
                <Plus className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" /> Registrar contato
              </button>
              <HelpTooltip helpKey="leads.registrar" align="right" />
            </>
          )}
        </div>
      )}
      {ajustando && pronto && (
        <AjustesLeads
          siteId={activeSiteId}
          siteNome={activeSite?.name ?? "este site"}
          saude={ehSiteDeSaude(activeSite?.business_vertical)}
          ligado={ajustando === "ligar" || pronto.ligado}
          modo={pronto.modo}
          onFechar={() => setAjustando(null)}
          onSalvo={() => {
            setAjustando(null);
            void load(activeSiteId);
          }}
        />
      )}
      {registrando && pronto && (
        <RegistrarContato
          siteId={activeSiteId}
          siteNome={activeSite?.name ?? "este site"}
          modo={pronto.modo}
          onFechar={() => setRegistrando(false)}
          onSalvo={(id) => {
            // Mostra o contato novo, mesmo que o filtro ou a página fossem outros.
            setRegistrando(false);
            setFiltro(null);
            setInicio(0);
            setEscolhido(id);
            void load(activeSiteId);
          }}
        />
      )}
    </div>
  );

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        {cabecalho}
        <div className="solid-panel p-8 text-center space-y-4">
          <AlertTriangle className="h-8 w-8 text-accent mx-auto" aria-hidden="true" />
          <p className="text-[14px] font-medium text-on-surface">{error}</p>
          <button type="button" onClick={() => void load(activeSiteId)} className="btn-amber h-10 px-5 text-[13px] cursor-pointer">Tentar novamente</button>
        </div>
      </div>
    );
  }

  if (!data || data.siteId !== activeSiteId) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-16 w-80 glass-tile rounded-xl" />
        <div className="h-96 solid-panel" />
      </div>
    );
  }

  const { ligado, modo, leads, totais, limpeza } = data;

  // Desligado com contatos guardados: continua mostrando, para poder consultar e apagar.
  if (leads.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        {cabecalho}
        <div className="solid-panel p-8 text-center space-y-2">
          <p className="text-[14px] text-on-surface">{ligado ? "Nenhum contato registrado ainda." : "O registro de leads está desligado neste site."}</p>
          <p className="text-[13px] text-on-surface-variant">
            {ligado ? "Registre no botão acima quem procurou o site. Para o formulário entrar sozinho, use o Moura Conector 1.4 ou mais novo: no WordPress, em Configurações > Moura Conector > Leads no Moura Hub." : "Ele é ligado site por site, conforme o plano do cliente."}
          </p>
          {!ligado && (
            <button type="button" onClick={() => setAjustando("ligar")} className="btn-amber mt-2 h-10 px-5 text-[13px] cursor-pointer">Ligar o registro</button>
          )}
        </div>
        {/* Tela vazia: o rodapé fica alto, e a ajuda aberta para cima sairia da janela. */}
        <RodapeLimpeza limpeza={limpeza} ajuda="bottom" />
      </div>
    );
  }

  // O aviso de desligado ocupa uma linha.
  const porVez = ligado ? LEADS_POR_VEZ : LEADS_POR_VEZ - 1;
  const filtrados = filtro ? leads.filter((l) => l.stage === filtro) : leads;
  // Apagou o último da página: volta para a página que ainda existe.
  const de = Math.min(inicio, Math.max(0, Math.ceil(filtrados.length / porVez) - 1) * porVez);
  // Mudar a etapa pode tirar o contato do filtro: o detalhe continua aberto.
  const atual = leads.find((l) => l.id === escolhido) ?? filtrados[0];
  const botao = "glass-tile rounded-lg p-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-default";

  return (
    <div className="flex flex-col gap-3">
      {cabecalho}
      {!ligado && (
        <p className="text-[13px] text-warning">
          O registro está desligado: contatos novos não entram. Os antigos continuam aqui.{" "}
          <button type="button" onClick={() => setAjustando("ligar")} className="text-accent-text font-medium hover:underline cursor-pointer">Ligar o registro</button>
        </p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" role="group" aria-label="Filtrar por etapa">
        {ETAPAS.map((e) => (
          <button
            key={e}
            type="button"
            aria-pressed={filtro === e}
            onClick={() => {
              setFiltro(filtro === e ? null : e);
              setInicio(0);
              setEscolhido(null);
            }}
            className={`glass-tile rounded-[14px] px-4 py-2 flex items-baseline gap-2 text-left cursor-pointer hover:bg-white/[.06] ${filtro === e ? "ring-2 ring-accent" : ""}`}
          >
            <span className="text-[22px] font-medium text-on-surface tabular-nums">{totais[e].toLocaleString("pt-BR")}</span>
            <span className={`text-[13px] ${COR_ETAPA[e]}`}>{NOME_ETAPA[e]}</span>
          </button>
        ))}
      </div>

      {aviso && <p role="alert" className="text-[13px] text-warning">{aviso}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 items-start">
        <section aria-label="Contatos" className="lg:col-span-2 solid-panel px-4 py-3">
          {filtrados.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-on-surface-variant">Nenhum contato nesta etapa.</p>
          ) : (
            <table className="w-full table-fixed text-left">
              <thead>
                <tr className="border-b border-white/[.08] text-[12px] text-sec">
                  <th scope="col" className="py-1.5 font-medium">Contato</th>
                  <th scope="col" className="py-1.5 w-[84px] font-medium">Etapa</th>
                  <th scope="col" className="py-1.5 w-12 text-right font-medium">Dia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[.06] text-[12px]">
                {filtrados.slice(de, de + porVez).map((l) => (
                  <tr key={l.id} className={`h-9 ${l === atual ? "bg-white/[.07]" : "hover:bg-white/[.04]"}`}>
                    <td className="pr-2">
                      <button
                        type="button"
                        aria-pressed={l === atual}
                        title={l.name}
                        onClick={() => setEscolhido(l.id)}
                        className={`flex items-center gap-1.5 w-full text-left cursor-pointer hover:underline ${l === atual ? "text-accent-text" : "text-on-surface"}`}
                      >
                        <span className="truncate">{l.name}</span>
                        {l.mail_failed && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-warning" strokeWidth={1.75} role="img" aria-label="E-mail não saiu" />}
                      </button>
                    </td>
                    <td className={COR_ETAPA[l.stage]}>{NOME_ETAPA[l.stage]}</td>
                    <td className="text-right text-on-surface-variant tabular-nums">{dia(l.arrived_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {filtrados.length > porVez && (
            <div className="flex items-center justify-end gap-2 pt-2 text-[12px] text-on-surface-variant tabular-nums">
              {de + 1}–{Math.min(de + porVez, filtrados.length)} de {filtrados.length}
              <button type="button" aria-label="Contatos mais novos" disabled={de === 0} onClick={() => setInicio(de - porVez)} className={botao}>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" aria-label="Contatos mais antigos" disabled={de + porVez >= filtrados.length} onClick={() => setInicio(de + porVez)} className={botao}>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>

        {atual && (
          <Detalhe
            // O modo entra na chave: ao trocar, a anotação digitada não pode sobrar na tela.
            key={`${atual.id}-${modo}`}
            lead={atual}
            modo={modo}
            ocupado={ocupado}
            onMudar={(m) => {
              setEscolhido(atual.id);
              void gravar("/api/leads", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ siteId: activeSiteId, id: atual.id, ...m }),
              });
            }}
            onApagar={() => void gravar(`/api/leads?siteId=${activeSiteId}&id=${atual.id}`, { method: "DELETE" })}
          />
        )}
      </div>

      <RodapeLimpeza limpeza={limpeza} ajuda="top" />
    </div>
  );
}
