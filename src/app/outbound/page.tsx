"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Layers,
  Pencil,
  PlugZap,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import LightBox, { PHOTO_BY_SCREEN } from "@/components/LightBox";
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
  Mapeado: "bg-surface text-on-surface border-[rgba(255,255,255,0.20)]",
  "Diagnóstico Enviado": "bg-outline text-on-surface border-outline",
  "Em Negociação": "bg-[rgba(231,98,150,0.16)] text-accent-text border-accent",
  Fechado: "bg-primary text-positive border-outline/60",
  Pausado: "bg-surface text-on-surface-variant border-[rgba(255,255,255,0.12)]",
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
  const [showForm, setShowForm] = useState(false);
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
    setShowForm(true);
    requestAnimationFrame(() =>
      document.getElementById("registrar-lead")?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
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
        setShowForm(false);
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 h-48 glass-tile rounded-[20px]" />
          <div className="lg:col-span-3 h-48 glass-tile rounded-[20px]" />
          <div className="lg:col-span-3 h-48 glass-tile rounded-[20px]" />
        </div>
        <div className="h-64 solid-panel" />
      </div>
    );
  }
  if (!data) return null;

  // Métricas reais do funil (nada fixo): enviados = já passaram por "Diagnóstico Enviado"
  const leads = data.leads;
  const countBy = (st: OutboundStatus) => leads.filter((l) => l.status === st).length;
  const sentStatuses: OutboundStatus[] = ["Diagnóstico Enviado", "Em Negociação", "Fechado"];
  const sentLeads = leads.filter((l) => sentStatuses.includes(l.status));
  const sentWithLink = sentLeads.filter((l) => l.diagnostic_url).length;
  const sentWithMd = sentLeads.filter((l) => l.diagnostic_markdown).length;
  const now = new Date();
  const curMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const touchedThisMonth = sentLeads.filter((l) => l.updated_at?.slice(0, 7) === curMonth).length;
  const negotiating = countBy("Em Negociação");
  const negotiatingScheduled = leads.filter((l) => l.status === "Em Negociação" && l.next_step_date).length;
  const advanced = negotiating + countBy("Fechado");
  const advanceRate = sentLeads.length > 0 ? Math.round((advanced / sentLeads.length) * 100) : null;
  const FUNNEL: OutboundStatus[] = ["Mapeado", "Diagnóstico Enviado", "Em Negociação", "Fechado"];

  function openLeadForm() {
    setShowForm(true);
    requestAnimationFrame(() =>
      document.getElementById("registrar-lead")?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  }

  const tabClass = (active: boolean) =>
    `rounded-full px-4 py-1 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 ${
      active ? "bg-primary text-on-surface" : "text-sec hover:text-on-surface"
    }`;
  const thClass = "pb-3 pr-4 rf-label text-on-surface-variant whitespace-nowrap font-normal";

  return (
    <div className="flex flex-col gap-8">
      {/* CABEÇALHO — rótulo + display (Stitch) */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="rf-label text-on-surface-variant mb-2">Prospecção · {data.site.slug}</p>
          <h1 className="rf-display text-on-surface mb-2">Outbound &amp; <em className="accent-word">Diagnósticos</em></h1>
          <p className="text-[14px] text-sec max-w-[640px]">
            Leads comerciais, dores identificadas e diagnósticos enviados com o{" "}
            <span className="font-mono-code text-[12px] text-on-surface">/analisador/</span>. Para monitorar um site
            cliente, use o seletor de projeto e “Adicionar cliente”.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {data.site.site_type === "proprio" && (
            <a
              href={`${data.site.domain.replace(/\/$/, "")}/diagnostico-de-site-gratis/`}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center justify-center gap-1.5"
            >
              <span className="font-mono-code text-[12px]">/diagnostico/</span>
              <ExternalLink className="h-3.5 w-3.5 text-accent-text" />
            </a>
          )}
          <Link
            href="/onboarding"
            className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center justify-center gap-1.5"
          >
            <PlugZap className="h-3.5 w-3.5 text-accent-text" />
            <span>Onboarding de APIs</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              resetForm();
              openLeadForm();
            }}
            className="btn-amber h-10 px-5 text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Registrar lead</span>
          </button>
        </div>
      </section>

      {/* FAIXA 1 — Box de Luz (6) + 2 KPIs Vidro 2.0 (3 + 3) */}
      <section aria-label="Indicadores de prospecção" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch tabular-nums">
        <LightBox
          photo={PHOTO_BY_SCREEN.outbound}
          alt="Reunião de apresentação de diagnóstico de site"
          priority
          className="lg:col-span-6 min-h-[240px]"
        >
          <div>
            <p className="rf-label text-on-surface/85">Diagnósticos enviados</p>
            <div className="h-px w-12 bg-accent mt-2.5" />
          </div>
          <div>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="rf-kpi text-on-surface">{sentLeads.length}</span>
              <span className="text-[13px] text-on-surface/80">diagnósticos no funil</span>
              {touchedThisMonth > 0 && (
                <span className="text-[12px] text-positive">
                  {touchedThisMonth} movimentado(s) em {MONTHS[now.getMonth()]}
                </span>
              )}
            </div>
            <p className="mt-3 text-[13px] text-on-surface/80">
              {sentWithLink} com link do /analisador/ · {sentWithMd} com diagnóstico em Markdown
            </p>
          </div>
        </LightBox>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === "Em Negociação" ? "all" : "Em Negociação")}
          aria-pressed={statusFilter === "Em Negociação"}
          className={`glass-2 rf-card lg:col-span-3 p-6 flex flex-col justify-between gap-4 text-left cursor-pointer ${
            statusFilter === "Em Negociação" ? "ring-2 ring-accent" : ""
          }`}
        >
          <div>
            <h2 className="text-[16px] font-medium text-on-surface">Em negociação</h2>
            <div className="h-px w-12 bg-accent mt-2" />
            <div className="mt-5 flex items-baseline gap-2.5">
              <span className="rf-kpi text-accent-text">{negotiating}</span>
              <span className="text-[13px] text-on-surface/80">lead(s)</span>
            </div>
          </div>
          <p className="pt-4 border-t border-white/10 text-[12px] text-on-surface/80">
            {negotiatingScheduled} com próximo passo agendado
          </p>
        </button>

        <article className="glass-2 rf-card lg:col-span-3 p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-medium text-on-surface">Taxa de avanço</h2>
            <div className="h-px w-12 bg-accent mt-2" />
            <div className="mt-5 flex items-baseline gap-2">
              <span className="rf-kpi text-on-surface">{advanceRate === null ? "—" : `${advanceRate}%`}</span>
              <span className="text-[13px] text-on-surface/80">dos enviados</span>
            </div>
          </div>
          <p className="pt-4 border-t border-white/10 text-[12px] text-on-surface/80">
            {advanced} de {sentLeads.length} diagnóstico(s) viraram negociação ou fechamento
          </p>
        </article>
      </section>

      {/* FAIXA 2 — Funil em pílulas conectadas por fio fino (filtra a tabela) */}
      <section aria-label="Funil de prospecção" className="solid-deep p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-0">
          {FUNNEL.map((st, i) => {
            const active = statusFilter === st;
            return (
              <React.Fragment key={st}>
                <button
                  type="button"
                  onClick={() => setStatusFilter(active ? "all" : st)}
                  aria-pressed={active}
                  className={`inline-flex items-center justify-between gap-3 rounded-full px-5 py-2.5 whitespace-nowrap cursor-pointer transition-colors duration-150 ${
                    active
                      ? "bg-primary border border-positive/50 text-on-surface"
                      : "bg-surface border border-white/10 text-on-surface/90 hover:border-white/25"
                  }`}
                >
                  <span className="text-[14px] font-medium">{st}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[12px] tabular-nums ${
                      active ? "bg-surface/60 text-accent-text" : "bg-white/[.06] text-sec"
                    }`}
                  >
                    {countBy(st)}
                  </span>
                </button>
                {i < FUNNEL.length - 1 && <div className="hidden md:block flex-1 h-px bg-white/15 mx-2" aria-hidden="true" />}
              </React.Fragment>
            );
          })}
          <div className="hidden md:block w-px h-6 bg-white/10 mx-4" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === "Pausado" ? "all" : "Pausado")}
            aria-pressed={statusFilter === "Pausado"}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
              statusFilter === "Pausado" ? "bg-primary text-on-surface" : "text-sec hover:text-on-surface"
            }`}
          >
            <span>Pausado</span>
            <span className="tabular-nums">{countBy("Pausado")}</span>
          </button>
        </div>
      </section>

      {/* Registrar / editar lead (Painel Sólido Escuro, abre pelo botão do cabeçalho ou pelo lápis) */}
      {(showForm || editingLeadId !== null) && (
        <form id="registrar-lead" onSubmit={handleAddLead} className="solid-deep p-6 flex flex-col gap-5 scroll-mt-24">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[22px] font-normal text-on-surface">
                  {editingLeadId !== null ? "Editar lead" : "Registrar lead"}
                </h2>
                <HelpTooltip
                  align="left"
                  title="Cadastro de prospecção"
                  text="Cadastre aqui empresas ou contatos que você quer abordar com um diagnóstico de SEO/GEO. Você pode selecionar várias dores ao mesmo tempo e editar o registro quando quiser."
                />
              </div>
              <div className="h-px w-12 bg-accent mt-2" />
            </div>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              aria-label="Fechar formulário"
              className="text-on-surface-variant hover:text-on-surface cursor-pointer p-1"
            >
              <X className="h-4 w-4" />
            </button>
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
                <Layers className="h-3.5 w-3.5 text-positive" />
                <span>Vertical do Lead (carrega dores específicas)</span>
              </span>
              <span className="text-[11px] text-on-surface-variant">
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
                        ? "bg-primary border-accent text-on-surface"
                        : "bg-surface border-white/15 text-sec hover:text-on-surface"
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
              <span className="text-[11px] text-on-surface-variant tabular-nums">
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
                        ? "bg-[rgba(231,98,150,0.18)] border-accent text-on-surface"
                        : "bg-surface border-white/15 text-sec hover:text-on-surface hover:border-[rgba(255,255,255,0.26)]"
                    }`}
                  >
                    {active && <Check className="h-3 w-3 text-accent-text" />}
                    <span>{opt}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setShowCustomPain((prev) => !prev)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  showCustomPain
                    ? "bg-primary border-outline text-accent-text"
                    : "bg-surface border-white/15 text-accent-text hover:border-accent"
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
                <option key={s} value={s} className="bg-surface text-on-surface">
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
      )}

      {/* FAIXA 3 — Pipeline de prospecção (Painel Sólido, largura total) */}
      <section aria-label="Pipeline de prospecção" className="solid-panel p-6 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[22px] font-normal text-on-surface">Pipeline de prospecção</h2>
            <div className="h-px w-12 bg-accent mt-2" />
          </div>
          <div role="tablist" aria-label="Filtro do pipeline" className="inline-flex flex-wrap items-center rounded-full bg-surface-deep border border-white/[.08] p-1 self-start">
            <button type="button" role="tab" aria-selected={statusFilter === "all"} onClick={() => setStatusFilter("all")} className={tabClass(statusFilter === "all")}>
              Todos <span className="text-[11px] text-on-surface-variant tabular-nums">{leads.length}</span>
            </button>
            <button type="button" role="tab" aria-selected={statusFilter === "Diagnóstico Enviado"} onClick={() => setStatusFilter("Diagnóstico Enviado")} className={tabClass(statusFilter === "Diagnóstico Enviado")}>
              Diagnóstico enviado
            </button>
            <button type="button" role="tab" aria-selected={statusFilter === "Em Negociação"} onClick={() => setStatusFilter("Em Negociação")} className={tabClass(statusFilter === "Em Negociação")}>
              Em negociação
            </button>
          </div>
        </div>

        {filteredLeads.length === 0 ? (
          <div className="py-10 text-center flex flex-col items-center gap-2.5 rounded-xl bg-surface-deep/50 border border-white/[.06]">
            <Briefcase className="h-5 w-5 text-on-surface-variant" strokeWidth={1.5} />
            <p className="text-[14px] font-medium text-on-surface">
              {leads.length === 0 ? "Nenhum lead de prospecção cadastrado ainda." : "Nenhum lead neste status."}
            </p>
            <p className="text-[13px] text-sec max-w-md">
              Nenhum dado comercial é inventado. Use “Registrar lead” com o link do{" "}
              <span className="font-mono-code text-[12px] text-on-surface">/analisador/</span> e o diagnóstico em
              Markdown.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[.08]">
                  <th scope="col" className={thClass}>Empresa / Segmento</th>
                  <th scope="col" className={thClass}>Dor identificada</th>
                  <th scope="col" className={thClass}>Diagnóstico</th>
                  <th scope="col" className={thClass}>Status</th>
                  <th scope="col" className={thClass}>Próximo passo</th>
                  <th scope="col" className={`${thClass} text-right pr-0`}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[.06] text-[13px]">
                {filteredLeads.map((lead) => (
                  <tr
                    key={lead.id}
                    className="table-row-48 hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3 pr-4">
                      <span className="text-on-surface font-medium block">
                        {lead.company_name}
                      </span>
                      <span className="text-[12px] text-sec">{lead.segment_channel}</span>
                    </td>
                    <td className="py-3 pr-4 text-sec max-w-xs">{lead.identified_pain}</td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        {lead.diagnostic_url && (
                          <a
                            href={lead.diagnostic_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono-code text-[12px] text-accent-text hover:underline"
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
                          <FileText className="h-3.5 w-3.5 text-accent-text" />
                          <span>{lead.diagnostic_markdown ? "Ver MD" : "Colar MD"}</span>
                        </button>
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <select
                        aria-label={`Status de ${lead.company_name}`}
                        value={lead.status}
                        onChange={(e) =>
                          void handleUpdateLead(lead.id, {
                            status: e.target.value as OutboundStatus,
                          })
                        }
                        className={`rounded-full border px-3 py-1 text-[12px] font-medium cursor-pointer focus:outline-none focus:border-outline ${STATUS_BADGE[lead.status]}`}
                      >
                        {ALL_STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-surface text-on-surface">
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="text-on-surface">{lead.next_step || "—"}</div>
                      {lead.next_step_date && (
                        <div className="font-mono-code text-[12px] text-accent-text tabular-nums">
                          {formatDateBr(lead.next_step_date)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditingLead(lead)}
                          aria-label="Editar lead"
                          title="Editar lead"
                          className="text-on-surface-variant hover:text-on-surface cursor-pointer p-1.5 transition-colors"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteLead(lead.id)}
                          aria-label="Excluir lead"
                          title="Excluir lead"
                          className="text-on-surface-variant hover:text-accent-text cursor-pointer p-1.5 transition-colors"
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
          className="fixed inset-0 z-50 bg-[#0B0919]/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Editor de Diagnóstico Markdown"
        >
          <div className="solid-deep rounded-[20px] max-w-3xl w-full max-h-[85vh] flex flex-col p-6 gap-4">
            <div className="flex items-start justify-between gap-3 border-b border-[rgba(255,255,255,0.12)] pb-3.5">
              <div className="min-w-0">
                <h2 className="text-[16px] heading-tight text-on-surface truncate">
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
                className="w-8 h-8 rounded-full bg-surface border border-white/15 flex items-center justify-center text-on-surface hover:border-[rgba(255,255,255,0.28)] cursor-pointer shrink-0 transition-colors"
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
                className="w-full h-full bg-transparent border-0 font-mono-code text-[12px] text-on-surface placeholder:text-[rgba(185,179,209,0.6)] focus:outline-none p-0 leading-relaxed resize-none"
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
                  <Check className="h-3.5 w-3.5 text-positive" />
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
    </div>
  );
}
