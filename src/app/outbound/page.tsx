"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Info,
  Layers,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { ApiOnboardingWizard } from "@/components/ApiOnboardingWizard";
import { HelpTooltip } from "@/components/HelpTooltip";
import type {
  BusinessVertical,
  OutboundLeadRecord,
  OutboundStatus,
  SiteRecord,
} from "@/lib/types";
import {
  getVerticalDefinition,
  isValidBusinessVertical,
  VERTICAL_LIST,
} from "@/lib/verticals/registry";

interface OutboundResponse {
  site: SiteRecord;
  leads: OutboundLeadRecord[];
}

const ALL_STATUSES: OutboundStatus[] = [
  "Mapeado",
  "Diagnóstico Enviado",
  "Em Negociação",
  "Fechado",
  "Pausado",
];

const STATUS_BADGE: Record<OutboundStatus, string> = {
  Mapeado: "bg-[#0F1B1F] text-[#F4F7F6] border-[rgba(255,255,255,0.20)]",
  "Diagnóstico Enviado": "bg-[#3E7788] text-[#F4F7F6] border-[#3E7788]",
  "Em Negociação": "bg-[rgba(215,126,54,0.16)] text-[#F0A868] border-[#D77E36]",
  Fechado: "bg-[#234048] text-[#7FB8C9] border-[#3E7788]/60",
  Pausado: "bg-[#0F1B1F] text-[#A8B5B3] border-[rgba(255,255,255,0.12)]",
};

const COUNTER_TONE: Record<OutboundStatus, { label: string; value: string }> = {
  Mapeado: { label: "text-sec", value: "text-[#F4F7F6]" },
  "Diagnóstico Enviado": { label: "text-sec", value: "text-[#F4F7F6]" },
  "Em Negociação": { label: "text-[#F0A868]", value: "text-[#F0A868]" },
  Fechado: { label: "text-[#7FB8C9]", value: "text-[#F4F7F6]" },
  Pausado: { label: "text-sec", value: "text-sec" },
};

function formatDateBr(iso: string | null): string {
  if (!iso) return "—";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function OutboundPage() {
  const { activeSiteId, role, authLoading } = useAppContext();
  const isAdmin = role === "admin";
  const [data, setData] = useState<OutboundResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"leads" | "apis">("leads");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // New lead form (supports editing an existing lead when editingLeadId !== null)
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null);
  const [leadVertical, setLeadVertical] = useState<BusinessVertical>("b2b_servicos_produtos");
  const [company, setCompany] = useState("");
  const [segment, setSegment] = useState("");
  const [selectedPains, setSelectedPains] = useState<string[]>(() => [
    getVerticalDefinition("b2b_servicos_produtos").outboundPains[0],
  ]);
  const [showCustomPain, setShowCustomPain] = useState(false);
  const [customPain, setCustomPain] = useState("");
  const [diagUrl, setDiagUrl] = useState("");
  const [status, setStatus] = useState<OutboundStatus>("Mapeado");
  const [nextStep, setNextStep] = useState("");
  const [nextDate, setNextDate] = useState("");
  const [diagMd, setDiagMd] = useState("");
  const [saving, setSaving] = useState(false);

  const activeLeadVerticalDef = useMemo(
    () => getVerticalDefinition(leadVertical),
    [leadVertical]
  );
  const currentPainOptions = activeLeadVerticalDef.outboundPains;

  function handleLeadVerticalChange(nextVertical: BusinessVertical) {
    setLeadVertical(nextVertical);
    const nextPains = getVerticalDefinition(nextVertical).outboundPains;
    if (editingLeadId === null) {
      setSelectedPains([nextPains[0]]);
    } else {
      setSelectedPains((prev) => prev.filter((p) => nextPains.includes(p)));
    }
  }

  const resolvedPain = useMemo(() => {
    const parts = [...selectedPains];
    if (showCustomPain && customPain.trim()) {
      parts.push(customPain.trim());
    }
    return parts.join(" · ");
  }, [selectedPains, showCustomPain, customPain]);

  function togglePainOption(opt: string) {
    setSelectedPains((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt]
    );
  }

  function resetForm(overrideVertical?: BusinessVertical) {
    const targetVertical =
      overrideVertical ??
      (data?.site?.business_vertical && isValidBusinessVertical(data.site.business_vertical)
        ? data.site.business_vertical
        : leadVertical);
    setEditingLeadId(null);
    setLeadVertical(targetVertical);
    setCompany("");
    setSegment("");
    setSelectedPains([getVerticalDefinition(targetVertical).outboundPains[0]]);
    setShowCustomPain(false);
    setCustomPain("");
    setDiagUrl("");
    setStatus("Mapeado");
    setNextStep("");
    setNextDate("");
    setDiagMd("");
  }

  function startEditingLead(lead: OutboundLeadRecord) {
    setEditingLeadId(lead.id);
    setCompany(lead.company_name);
    setSegment(lead.segment_channel || "");
    const parts = (lead.identified_pain || "")
      .split(" · ")
      .map((s) => s.trim())
      .filter(Boolean);

    // Match lead's saved pains against vertical catalog so editing picks the right vertical
    let matchedVertical: BusinessVertical =
      data?.site?.business_vertical && isValidBusinessVertical(data.site.business_vertical)
        ? data.site.business_vertical
        : leadVertical;
    let bestHits = 0;
    for (const v of VERTICAL_LIST) {
      const hits = parts.filter((p) => v.outboundPains.includes(p)).length;
      if (hits > bestHits) {
        bestHits = hits;
        matchedVertical = v.id as BusinessVertical;
      }
    }

    const painCatalog = getVerticalDefinition(matchedVertical).outboundPains;
    setLeadVertical(matchedVertical);
    const known = parts.filter((p) => painCatalog.includes(p));
    const extras = parts.filter((p) => !painCatalog.includes(p));
    setSelectedPains(known);
    setShowCustomPain(extras.length > 0);
    setCustomPain(extras.join(" · "));
    setDiagUrl(lead.diagnostic_url || "");
    setStatus(lead.status);
    setNextStep(lead.next_step || "");
    setNextDate(lead.next_step_date || "");
    setDiagMd(lead.diagnostic_markdown || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Modal state for full diagnostic markdown
  const [modalLead, setModalLead] = useState<OutboundLeadRecord | null>(null);
  const [modalMd, setModalMd] = useState("");
  const [modalSaving, setModalSaving] = useState(false);
  const [modalCopied, setModalCopied] = useState(false);

  const loadOutbound = useCallback(async () => {
    if (!activeSiteId || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/outbound?siteId=${activeSiteId}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as OutboundResponse;
      setData(json);
      if (json.site?.business_vertical && isValidBusinessVertical(json.site.business_vertical)) {
        const siteVert = json.site.business_vertical;
        setLeadVertical(siteVert);
        setSelectedPains([getVerticalDefinition(siteVert).outboundPains[0]]);
      }
    } finally {
      setLoading(false);
    }
  }, [activeSiteId, isAdmin]);

  useEffect(() => {
    void loadOutbound();
  }, [loadOutbound]);

  async function handleAddLead(e: React.FormEvent) {
    e.preventDefault();
    if (!company.trim() || !resolvedPain) return;
    setSaving(true);
    try {
      const isEditing = editingLeadId !== null;
      const res = await fetch("/api/outbound", {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isEditing
            ? {
                id: editingLeadId,
                company_name: company.trim(),
                segment_channel:
                  segment.trim() || `${activeLeadVerticalDef.label} · Prospecção Ativa`,
                identified_pain: resolvedPain,
                diagnostic_url: diagUrl.trim() || null,
                diagnostic_markdown: diagMd.trim() || null,
                status,
                next_step: nextStep.trim() || null,
                next_step_date: nextDate.trim() || null,
              }
            : {
                siteId: activeSiteId,
                company_name: company.trim(),
                segment_channel:
                  segment.trim() || `${activeLeadVerticalDef.label} · Prospecção Ativa`,
                identified_pain: resolvedPain,
                diagnostic_url: diagUrl.trim() || null,
                diagnostic_markdown: diagMd.trim() || null,
                status,
                next_step: nextStep.trim() || null,
                next_step_date: nextDate.trim() || null,
              }
        ),
      });
      if (res.ok) {
        resetForm();
        await loadOutbound();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateLead(id: string, patch: Partial<OutboundLeadRecord>) {
    await fetch("/api/outbound", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    await loadOutbound();
  }

  async function handleDeleteLead(id: string) {
    await fetch(`/api/outbound?id=${id}`, { method: "DELETE" });
    await loadOutbound();
  }

  async function handleSaveModal() {
    if (!modalLead) return;
    setModalSaving(true);
    try {
      await handleUpdateLead(modalLead.id, { diagnostic_markdown: modalMd });
      setModalLead(null);
    } finally {
      setModalSaving(false);
    }
  }

  const filteredLeads = useMemo(() => {
    if (!data) return [];
    if (statusFilter === "all") return data.leads;
    return data.leads.filter((l) => l.status === statusFilter);
  }, [data, statusFilter]);

  // Enquanto o perfil carrega, o papel ainda é "client" por padrão: não mostrar "Acesso restrito".
  if (authLoading) {
    return <div className="p-8 text-[14px] text-sec">Carregando...</div>;
  }
  if (!isAdmin) {
    return (
      <div className="solid-panel p-8 text-center text-[14px] text-sec">
        Acesso restrito ao administrador da agência.
      </div>
    );
  }
  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 glass-tile rounded-xl" />
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-6">
          <div className="h-24 glass-tile rounded-[20px]" />
          <div className="h-24 glass-tile rounded-[20px]" />
          <div className="h-24 glass-tile rounded-[20px]" />
          <div className="h-24 glass-tile rounded-[20px]" />
          <div className="h-24 glass-tile rounded-[20px]" />
        </div>
        <div className="h-64 solid-panel" />
      </div>
    );
  }
  if (!data) return null;

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] sm:text-[28px] leading-tight heading-tight text-[#F4F7F6]">
            Outbound &amp; Diagnósticos
          </h1>
          <p className="text-[14px] text-sec mt-1">
            Prospecção ativa com links do{" "}
            <span className="font-mono-code text-[12px] text-[#F4F7F6]">/analisador/</span> e
            acesso rápido ao Onboarding de APIs (GA4 &amp; Search Console).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="tablist"
            aria-label="Abas de Outbound e APIs"
            className="p-1 rounded-full glass-tile inline-flex items-center gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "leads"}
              onClick={() => setActiveTab("leads")}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                activeTab === "leads"
                  ? "bg-[#234048] border border-[rgba(255,255,255,0.22)] text-[#F4F7F6]"
                  : "border border-transparent text-sec hover:text-[#F4F7F6]"
              }`}
            >
              Registrar Lead &amp; Pipeline
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "apis"}
              onClick={() => setActiveTab("apis")}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                activeTab === "apis"
                  ? "bg-[#D77E36] text-[#141A1C]"
                  : "border border-transparent text-sec hover:text-[#F4F7F6]"
              }`}
            >
              Onboarding de APIs (GA4 / GSC)
            </button>
          </div>
          {data.site.site_type === "proprio" && (
            <a
              href={`${data.site.domain.replace(/\/$/, "")}/diagnostico-de-site-gratis/`}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary h-9 px-3.5 text-[12px] inline-flex items-center justify-center gap-1.5"
            >
              <span className="font-mono-code">/diagnostico/</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      {activeTab === "apis" ? (
        <ApiOnboardingWizard site={data.site} />
      ) : (
        <>

      {/* 5 Glass Pipeline Counter Cards */}
      <section
        aria-label="Pipeline de Outbound"
        className="grid grid-cols-2 sm:grid-cols-5 gap-4 lg:gap-6 tabular-nums"
      >
        {ALL_STATUSES.map((st) => {
          const count = data.leads.filter((l) => l.status === st).length;
          const active = statusFilter === st;
          const tone = COUNTER_TONE[st];
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(active ? "all" : st)}
              className={`glass-surface rounded-[20px] p-5 flex flex-col gap-1 text-left transition-all duration-150 cursor-pointer ${
                active ? "ring-2 ring-[#D77E36]" : "hover:border-[rgba(255,255,255,0.24)]"
              }`}
            >
              <span className={`text-[12px] font-medium ${tone.label}`}>{st}</span>
              <span className={`text-[28px] leading-[34px] font-medium ${tone.value}`}>
                {count}
              </span>
            </button>
          );
        })}
      </section>

      {/* Context Clarification Banner */}
      <div className="solid-panel p-4 border-l-[3px] border-l-[#3E7788] flex items-start gap-3">
        <Info className="h-4 w-4 text-[#7FB8C9] shrink-0 mt-0.5" />
        <div className="text-[13px] text-sec leading-relaxed">
          <span className="font-medium text-[#F4F7F6]">Como esta tela funciona:</span>{" "}
          use <strong className="font-medium text-[#F4F7F6]">Outbound &amp; Diagnósticos</strong> para
          acompanhar <strong className="font-medium text-[#F4F7F6]">leads comerciais (prospecção ativa)</strong> e
          links gerados no <span className="font-mono-code text-[12px] text-[#F4F7F6]">/analisador/</span>.
          Para monitorar continuamente o seu próprio domínio (
          <span className="font-mono-code text-[12px] text-[#F0A868]">{data.site.slug}</span>) ou
          cadastrar um novo site cliente com GA4, Search Console e auditoria SEO/GEO, use o seletor{" "}
          <strong className="font-medium text-[#F4F7F6]">Projeto ativo</strong> e o botão{" "}
          <strong className="font-medium text-[#F4F7F6]">+ Adicionar Cliente</strong> na barra lateral.
        </div>
      </div>

      {/* Inline Lead Creation Form on Solid Panel */}
      <form onSubmit={handleAddLead} className="solid-panel p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-[#D77E36]" strokeWidth={1.5} />
            <h2 className="text-[15px] heading-tight text-[#F4F7F6]">
              {editingLeadId !== null ? `Editando Lead #${editingLeadId}` : "Registrar Lead"}
            </h2>
            <HelpTooltip
              align="left"
              title="Cadastro de prospecção"
              text="Cadastre aqui empresas ou contatos que você quer abordar com um diagnóstico de SEO/GEO. Você pode selecionar várias dores ao mesmo tempo e editar o registro quando quiser."
            />
          </div>
          {editingLeadId !== null && (
            <button
              type="button"
              onClick={() => resetForm()}
              className="btn-secondary px-3 py-1 text-[12px] cursor-pointer"
            >
              Cancelar edição
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6">
            <label htmlFor="f-emp" className="flex items-center gap-1.5 text-[12px] font-medium text-sec mb-1">
              <span>Empresa / Lead *</span>
              <HelpTooltip
                align="left"
                title="Nome do prospect"
                text="Nome da empresa ou pessoa que você está prospectando ou diagnosticando."
              />
            </label>
            <input
              id="f-emp"
              type="text"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Nome da empresa ou contato"
              className="input-dark w-full px-3 py-2 text-[13px]"
            />
          </div>
          <div className="md:col-span-6">
            <label htmlFor="f-seg" className="flex items-center gap-1.5 text-[12px] font-medium text-sec mb-1">
              <span>Segmento / Canal</span>
              <HelpTooltip
                align="left"
                title="Origem e segmento"
                text="Indique o setor do lead e por onde encontrou (ex.: Indústria B2B · Google Maps, LinkedIn ou Indicação)."
              />
            </label>
            <input
              id="f-seg"
              type="text"
              value={segment}
              onChange={(e) => setSegment(e.target.value)}
              placeholder="Ex.: Indústria B2B · LinkedIn / Maps"
              className="input-dark w-full px-3 py-2 text-[13px]"
            />
          </div>

          <div className="md:col-span-12">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <span className="flex items-center gap-1.5 text-[12px] font-medium text-sec">
                <Layers className="h-3.5 w-3.5 text-[#7FB8C9]" />
                <span>Vertical do Lead (carrega dores específicas)</span>
              </span>
              <span className="text-[11px] text-[#A8B5B3]">
                {activeLeadVerticalDef.outboundPains.length} dores sugeridas para{" "}
                {activeLeadVerticalDef.label}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {VERTICAL_LIST.map((v) => {
                const vId = v.id as BusinessVertical;
                const active = leadVertical === vId;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleLeadVerticalChange(vId)}
                    className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium border transition-colors cursor-pointer ${
                      active
                        ? "bg-[#234048] border-[#D77E36] text-[#F4F7F6]"
                        : "glass-tile border-[rgba(255,255,255,0.12)] text-sec hover:text-[#F4F7F6]"
                    }`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-12">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="flex items-center gap-1.5 text-[12px] font-medium text-sec">
                <span>Dores Identificadas * (selecione uma ou mais)</span>
                <HelpTooltip
                  align="left"
                  title="Multi-seleção de dores por vertical"
                  text="As dores abaixo são filtradas pela vertical do lead selecionado. Você pode marcar várias ao mesmo tempo ou ativar 'Outro' para digitar uma dor customizada."
                />
              </span>
              <span className="text-[11px] text-[#A8B5B3] tabular-nums">
                {selectedPains.length + (showCustomPain && customPain.trim() ? 1 : 0)} selecionada(s)
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {currentPainOptions.map((opt) => {
                const active = selectedPains.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => togglePainOption(opt)}
                    className={`px-3 py-1.5 rounded-full text-[12px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      active
                        ? "bg-[rgba(215,126,54,0.18)] border-[#D77E36] text-[#F4F7F6]"
                        : "glass-tile border-[rgba(255,255,255,0.12)] text-sec hover:text-[#F4F7F6] hover:border-[rgba(255,255,255,0.26)]"
                    }`}
                  >
                    {active && <Check className="h-3 w-3 text-[#F0A868]" />}
                    <span>{opt}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setShowCustomPain((prev) => !prev)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  showCustomPain
                    ? "bg-[#234048] border-[#3E7788] text-[#F0A868]"
                    : "glass-tile border-[rgba(255,255,255,0.12)] text-[#F0A868] hover:border-[#D77E36]"
                }`}
              >
                <Plus className="h-3 w-3" />
                <span>Outro (digitar)</span>
              </button>
            </div>
            {showCustomPain && (
              <input
                type="text"
                required={selectedPains.length === 0}
                value={customPain}
                onChange={(e) => setCustomPain(e.target.value)}
                placeholder="Descreva outra dor específica de SEO, GEO ou conversão..."
                className="input-dark w-full mt-2.5 px-3 py-2 text-[13px]"
              />
            )}
          </div>

          <div className="md:col-span-4">
            <label htmlFor="f-link" className="flex items-center gap-1.5 text-[12px] font-medium text-sec mb-1">
              <span>Link do Diagnóstico (/analisador/)</span>
              <HelpTooltip
                align="left"
                title="URL do relatório"
                text="Cole o link gerado em rafaelmoura.net/analisador/r/... para abrir com 1 clique direto da tabela. O conteúdo em texto pode ser colado no botão 'Colar MD'."
              />
            </label>
            <input
              id="f-link"
              type="url"
              value={diagUrl}
              onChange={(e) => setDiagUrl(e.target.value)}
              placeholder="https://rafaelmoura.net/analisador/r/..."
              className="input-dark w-full px-3 py-2 font-mono-code text-[12px]"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="f-st" className="flex items-center gap-1.5 text-[12px] font-medium text-sec mb-1">
              <span>Status</span>
              <HelpTooltip
                align="center"
                title="Etapa do funil"
                text="Mapeado: lead listado. Diagnóstico Enviado: relatório entregue. Em Negociação: proposta/conversa ativa. Fechado / Pausado: encerramento."
              />
            </label>
            <select
              id="f-st"
              value={status}
              onChange={(e) => setStatus(e.target.value as OutboundStatus)}
              className="input-dark w-full px-3 py-2 text-[13px] cursor-pointer"
            >
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s} className="bg-[#0F1B1F] text-[#F4F7F6]">
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="f-prox" className="flex items-center gap-1.5 text-[12px] font-medium text-sec mb-1">
              <span>Próximo Passo</span>
              <HelpTooltip
                align="center"
                title="Ação comercial"
                text="Opcional. Descreva a próxima ação (ex.: Enviar áudio no WhatsApp). Só vira tarefa de agenda quando tem data."
              />
            </label>
            <input
              id="f-prox"
              type="text"
              value={nextStep}
              onChange={(e) => setNextStep(e.target.value)}
              placeholder="Ex.: Enviar áudio no WhatsApp"
              className="input-dark w-full px-3 py-2 text-[13px]"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="f-data" className="block text-[12px] font-medium text-sec mb-1">
              Data Próx. Passo
            </label>
            <input
              id="f-data"
              type="date"
              value={nextDate}
              onChange={(e) => setNextDate(e.target.value)}
              className="input-dark w-full px-2.5 py-2 text-[13px]"
            />
          </div>
          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={saving || !resolvedPain}
              className="btn-amber w-full h-[38px] px-4 text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {editingLeadId !== null ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              <span>
                {saving ? "Salvando..." : editingLeadId !== null ? "Salvar Lead" : "Adicionar"}
              </span>
            </button>
          </div>

          <div className="md:col-span-12">
            <textarea
              rows={2}
              value={diagMd}
              onChange={(e) => setDiagMd(e.target.value)}
              placeholder="Diagnóstico completo em Markdown (opcional — pode colar agora ou editar depois no modal da linha)"
              className="input-dark w-full px-3 py-2 font-mono-code text-[12px] leading-relaxed"
            />
          </div>
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
            statusFilter === "all"
              ? "bg-[#234048] border border-[rgba(255,255,255,0.22)] text-[#F4F7F6]"
              : "glass-tile text-sec hover:text-[#F4F7F6]"
          }`}
        >
          Todos ({data.leads.length})
        </button>
        {ALL_STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
              statusFilter === st
                ? "bg-[#234048] border border-[rgba(255,255,255,0.22)] text-[#F4F7F6]"
                : "glass-tile text-sec hover:text-[#F4F7F6]"
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Interactive Prospecting Table */}
      <section aria-label="Tabela de prospecção" className="solid-panel overflow-hidden">
        {filteredLeads.length === 0 ? (
          <div className="p-10 text-center flex flex-col items-center gap-2.5">
            <div className="w-11 h-11 rounded-[14px] glass-tile flex items-center justify-center">
              <Briefcase className="h-5 w-5 text-[#A8B5B3]" strokeWidth={1.5} />
            </div>
            <p className="text-[14px] font-medium text-[#F4F7F6]">
              {data.leads.length === 0
                ? "Nenhum lead de prospecção cadastrado ainda."
                : "Nenhum lead encontrado neste status."}
            </p>
            <p className="text-[13px] text-sec max-w-md">
              Nenhum dado comercial é inventado. Cadastre no formulário acima suas empresas
              prospectadas com o link do{" "}
              <span className="font-mono-code text-[12px] text-[#F4F7F6]">/analisador/</span> e o
              diagnóstico em Markdown.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto p-6">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[rgba(255,255,255,0.08)] text-[12px] font-medium text-sec">
                  <th scope="col" className="py-2.5 pr-3">
                    Empresa / Segmento
                  </th>
                  <th scope="col" className="py-2.5 px-3">
                    Dor Identificada
                  </th>
                  <th scope="col" className="py-2.5 px-3">
                    Diagnóstico
                  </th>
                  <th scope="col" className="py-2.5 px-3">
                    Status
                  </th>
                  <th scope="col" className="py-2.5 px-3">
                    Próximo Passo
                  </th>
                  <th scope="col" className="py-2.5 pl-3 text-right">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(255,255,255,0.06)] text-[13px]">
                {filteredLeads.map((lead) => (
                  <tr
                    key={lead.id}
                    className="table-row-48 hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3 pr-3">
                      <span className="text-[#F4F7F6] font-medium block">
                        {lead.company_name}
                      </span>
                      <span className="text-[12px] text-sec">{lead.segment_channel}</span>
                    </td>
                    <td className="py-3 px-3 text-sec max-w-xs">{lead.identified_pain}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        {lead.diagnostic_url && (
                          <a
                            href={lead.diagnostic_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono-code text-[12px] text-[#F0A868] hover:underline"
                          >
                            <span>/analisador/</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setModalLead(lead);
                            setModalMd(lead.diagnostic_markdown || "");
                            setModalCopied(false);
                          }}
                          className="btn-secondary px-3 py-1 text-[12px] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5 text-[#F0A868]" />
                          <span>{lead.diagnostic_markdown ? "Ver MD" : "Colar MD"}</span>
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        aria-label={`Status de ${lead.company_name}`}
                        value={lead.status}
                        onChange={(e) =>
                          void handleUpdateLead(lead.id, {
                            status: e.target.value as OutboundStatus,
                          })
                        }
                        className={`rounded-full border px-3 py-1 text-[12px] font-medium cursor-pointer focus:outline-none focus:border-[#3E7788] ${STATUS_BADGE[lead.status]}`}
                      >
                        {ALL_STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-[#0F1B1F] text-[#F4F7F6]">
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-[#F4F7F6]">{lead.next_step || "—"}</div>
                      {lead.next_step_date && (
                        <div className="font-mono-code text-[12px] text-[#F0A868] tabular-nums">
                          {formatDateBr(lead.next_step_date)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditingLead(lead)}
                          aria-label="Editar lead"
                          title="Editar lead"
                          className="text-[#A8B5B3] hover:text-[#F4F7F6] cursor-pointer p-1.5 transition-colors"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteLead(lead.id)}
                          aria-label="Excluir lead"
                          title="Excluir lead"
                          className="text-[#A8B5B3] hover:text-[#F0A868] cursor-pointer p-1.5 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Dark Glassmorphism Modal: View / Paste Full Diagnostic Markdown */}
      {modalLead && (
        <div
          className="fixed inset-0 z-50 bg-[#081013]/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Editor de Diagnóstico Markdown"
        >
          <div className="glass-surface rounded-[20px] max-w-3xl w-full max-h-[85vh] flex flex-col p-6 gap-4">
            <div className="flex items-start justify-between gap-3 border-b border-[rgba(255,255,255,0.12)] pb-3.5">
              <div className="min-w-0">
                <h2 className="text-[16px] heading-tight text-[#F4F7F6] truncate">
                  Diagnóstico MD — {modalLead.company_name}
                </h2>
                <p className="text-[13px] text-sec mt-0.5 line-clamp-1">
                  {modalLead.identified_pain}
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setModalLead(null)}
                className="w-8 h-8 rounded-full glass-tile flex items-center justify-center text-[#F4F7F6] hover:border-[rgba(255,255,255,0.28)] cursor-pointer shrink-0 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Solid dark editor panel inside glass modal */}
            <div className="solid-panel p-4 flex-1 overflow-y-auto">
              <textarea
                rows={15}
                aria-label="Conteúdo Markdown"
                value={modalMd}
                onChange={(e) => setModalMd(e.target.value)}
                placeholder="# Diagnóstico Técnico — Empresa&#10;&#10;Cole aqui o relatório completo gerado no /analisador/ ou suas anotações técnicas..."
                className="w-full h-full bg-transparent border-0 font-mono-code text-[12px] text-[#F4F7F6] placeholder:text-[rgba(168,181,179,0.6)] focus:outline-none p-0 leading-relaxed resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(modalMd);
                    setModalCopied(true);
                    setTimeout(() => setModalCopied(false), 2000);
                  } catch {
                    // ignore
                  }
                }}
                className="btn-secondary px-4 py-2 text-[12px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {modalCopied ? (
                  <Check className="h-3.5 w-3.5 text-[#7FB8C9]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{modalCopied ? "Copiado!" : "Copiar Markdown"}</span>
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalLead(null)}
                  className="btn-secondary px-4 py-2 text-[12px] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={modalSaving}
                  onClick={() => void handleSaveModal()}
                  className="btn-amber px-4 py-2 text-[12px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{modalSaving ? "Salvando..." : "Salvar alterações"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
