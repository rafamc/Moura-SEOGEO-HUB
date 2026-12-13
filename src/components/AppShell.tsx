"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CheckSquare,
  Database,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  PlugZap,
  Plus,
  Send,
  TrendingUp,
} from "lucide-react";
import { AddClientModal } from "./AddClientModal";
import { useAppContext } from "./AppProvider";
import { HelpTooltip } from "./HelpTooltip";

const ADMIN_NAV_ITEMS = [
  {
    href: "/",
    label: "Painel Principal",
    shortLabel: "Painel",
    icon: LayoutDashboard,
    help: "Visão geral das 10 métricas da Ficha SITE (ou 4 na Visão Cliente) para o site selecionado em Projeto ativo.",
  },
  {
    href: "/onboarding",
    label: "Onboarding & APIs",
    shortLabel: "Onboarding",
    icon: PlugZap,
    help: "Conexão Google OAuth 2.0 (GA4 + Search Console), WordPress REST e Looker Studio para o site ativo.",
  },
  {
    href: "/outbound",
    label: "Outbound & Diagnósticos",
    shortLabel: "Outbound",
    icon: Send,
    help: "Funil comercial de prospecção fria (leads e links do /analisador/), com aba rápida para o Onboarding de APIs.",
  },
  {
    href: "/conteudo",
    label: "Silos & Pautas",
    shortLabel: "Silos",
    icon: BarChart3,
    help: "Inventário dos artigos do blog, silos SEO, sincronização WordPress e Motor de Conteúdo Multicanal.",
  },
  {
    href: "/auditoria",
    label: "Auditoria SEO/GEO",
    shortLabel: "Auditoria",
    icon: CheckSquare,
    help: "Red flags técnicas ao vivo (JSON-LD, llms.txt, sitemap, H1) e checklist guiado de integrações GA4/Search Console.",
  },
  {
    href: "/looker",
    label: "Looker Studio",
    shortLabel: "Looker",
    icon: TrendingUp,
    help: "Relatório visual do Looker Studio embutido lado a lado com marcos históricos e alertas de qualidade de dados.",
  },
  {
    href: "/dados",
    label: "Dados & Marcos",
    shortLabel: "Dados",
    icon: Database,
    help: "Ponte JSON com o Claude, importação de CSVs (GSC/GA4), marcos históricos, aliases 301 e configurações.",
  },
];

const CLIENT_NAV_ITEMS = [
  {
    href: "/",
    label: "Painel Principal",
    shortLabel: "Painel",
    icon: LayoutDashboard,
    help: "Resumo executivo com as 4 métricas essenciais de crescimento orgânico e contatos do seu site.",
  },
  {
    href: "/onboarding",
    label: "Conectar Google",
    shortLabel: "Google",
    icon: PlugZap,
    help: "Conecte sua conta Google (GA4 + Search Console) com 1 clique via OAuth 2.0 para sincronização automática.",
  },
  {
    href: "/auditoria",
    label: "Auditoria SEO/GEO",
    shortLabel: "Auditoria",
    icon: CheckSquare,
    help: "Acompanhe os achados técnicos de SEO e buscas generativas (GEO) do seu site.",
  },
  {
    href: "/looker",
    label: "Looker Studio",
    shortLabel: "Looker",
    icon: TrendingUp,
    help: "Relatório executivo do Looker Studio incorporado ao lado dos marcos do projeto.",
  },
];

function getPageLabel(
  pathname: string,
  navItems: typeof ADMIN_NAV_ITEMS
): string {
  const match = navItems.find((item) =>
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
  );
  return match?.label ?? "Painel Principal";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    profile,
    role,
    sites,
    activeSiteId,
    activeSite,
    setActiveSiteId,
    viewMode,
    setViewMode,
    signOut,
  } = useAppContext();
  const [addClientOpen, setAddClientOpen] = useState(false);

  // Login screen renders full-bleed without sidebar/topbar
  if (pathname === "/login") {
    return <>{children}</>;
  }

  const isAdmin = role === "admin";
  const navItems = isAdmin ? ADMIN_NAV_ITEMS : CLIENT_NAV_ITEMS;
  const pageLabel = getPageLabel(pathname, navItems);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row text-[#F4F7F6]">
      {/* Fixed 248px Glass Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] lg:fixed lg:inset-y-0 glass-surface p-5 gap-6 border-r border-[rgba(255,255,255,0.14)] z-30">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg glass-tile shrink-0 flex items-center justify-center text-[#F0A868] text-[15px] font-medium">
            M
          </div>
          <div className="min-w-0">
            <p className="text-[15px] leading-snug heading-tight text-[#F4F7F6] truncate">
              Moura Content Hub
            </p>
            <p className="text-[12px] leading-tight text-sec truncate">
              {isAdmin ? "Ficha SITE · SEO & GEO" : "Portal do Cliente"}
            </p>
          </div>
        </div>

        {/* Site Selector */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-1.5">
            <label htmlFor="sidebar-site-select" className="text-[12px] text-sec font-medium">
              Projeto ativo
            </label>
            <HelpTooltip
              align="right"
              title="Sites autorizados"
              text={
                isAdmin
                  ? "Alterne aqui entre o seu domínio e clientes ativos. Todas as telas mostram os dados do site selecionado."
                  : "Site vinculado à sua conta no Moura Content Hub."
              }
            />
          </div>
          <select
            id="sidebar-site-select"
            value={activeSiteId}
            onChange={(e) => setActiveSiteId(e.target.value)}
            disabled={sites.length <= 1}
            className="h-[44px] w-full rounded-xl glass-tile px-3 text-[13px] text-[#F4F7F6] font-mono-code focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3E7788] cursor-pointer disabled:opacity-80"
          >
            {sites.length === 0 ? (
              <option value="" className="bg-[#0F1B1F] text-[#F4F7F6]">
                Carregando...
              </option>
            ) : (
              sites.map((s) => (
                <option key={s.id} value={s.id} className="bg-[#0F1B1F] text-[#F4F7F6]">
                  {s.slug}
                </option>
              ))
            )}
          </select>

          {isAdmin && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAddClientOpen(true)}
                className="btn-secondary flex-1 h-10 px-3 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="h-4 w-4" strokeWidth={1.5} />
                <span>Adicionar Cliente</span>
              </button>
              <HelpTooltip
                align="right"
                title="Onboarding de novo site"
                text="Cadastre um novo domínio para monitoramento contínuo (vertical de negócio, silos, WordPress REST e auditoria SEO/GEO)."
              />
            </div>
          )}
        </div>

        {/* Nav Items */}
        <nav aria-label="Navegação principal" className="flex-1 flex flex-col gap-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <div key={item.href} className="relative flex items-center">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  title={item.help}
                  className={`relative flex-1 h-[44px] pl-3 pr-8 rounded-xl flex items-center gap-3 text-[13px] font-medium transition-colors duration-150 ${
                    active
                      ? "glass-tile text-[#F4F7F6]"
                      : "text-sec hover:text-[#F4F7F6] hover:bg-white/[0.04]"
                  }`}
                >
                  {active && (
                    <span
                      className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-full bg-[#D77E36]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className="h-[18px] w-[18px] shrink-0"
                    strokeWidth={1.5}
                    color={active ? "#D77E36" : "currentColor"}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
                <span className="absolute right-2">
                  <HelpTooltip align="left" title={item.label} text={item.help} />
                </span>
              </div>
            );
          })}
        </nav>

        {/* Bottom Footer: Active scope, site link, user email + Sign out */}
        <div className="pt-4 border-t border-[rgba(255,255,255,0.10)] text-[12px] text-sec flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[#A8B5B3]">Escopo ativo</span>
            <span className="text-[#F4F7F6] font-medium tabular-nums">
              {viewMode === "estrategica" ? "10 métricas" : "4 métricas"}
            </span>
          </div>
          {activeSite && (
            <a
              href={activeSite.domain}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[#F0A868] hover:underline font-mono-code text-[12px] truncate"
            >
              <span className="truncate">{activeSite.slug}</span>
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          )}
          <div className="pt-2 mt-1 border-t border-[rgba(255,255,255,0.08)] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] text-[#F4F7F6] truncate" title={profile?.email || ""}>
                {profile?.email || "Autenticado"}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-[#A8B5B3]">
                {isAdmin ? "Administrador" : "Cliente"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              title="Sair da conta"
              className="btn-secondary h-8 px-2.5 text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5 text-[#F0A868]" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 lg:pl-[248px] flex flex-col min-h-screen">
        {/* Sticky 64px Glass Top Bar */}
        <header className="sticky top-0 z-30 glass-surface border-b border-[rgba(255,255,255,0.14)]">
          <div className="h-[64px] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            {/* Mobile brand + site selector */}
            <div className="flex items-center gap-2 lg:hidden min-w-0">
              <div className="w-8 h-8 rounded-lg glass-tile shrink-0 flex items-center justify-center text-[#F0A868] text-[13px] font-medium">
                M
              </div>
              <select
                aria-label="Projeto ativo"
                value={activeSiteId}
                onChange={(e) => setActiveSiteId(e.target.value)}
                disabled={sites.length <= 1}
                className="h-9 max-w-[155px] rounded-xl glass-tile px-2.5 text-[12px] text-[#F4F7F6] font-mono-code"
              >
                {sites.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[#0F1B1F] text-[#F4F7F6]">
                    {s.slug}
                  </option>
                ))}
              </select>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setAddClientOpen(true)}
                  aria-label="Adicionar Cliente"
                  className="btn-secondary h-9 px-2.5 text-[12px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Cliente</span>
                </button>
              )}
            </div>

            {/* Desktop Breadcrumb */}
            <div className="hidden lg:flex items-center gap-2 text-[13px] min-w-0">
              <span className="font-mono-code text-[#F4F7F6] truncate">
                {activeSite?.slug ?? "Carregando..."}
              </span>
              <span className="text-sec" aria-hidden="true">
                /
              </span>
              <span className="text-sec truncate">{pageLabel}</span>
            </div>

            {/* Global View Mode Switcher (Admin) or Client Badge */}
            <div className="flex items-center gap-2 shrink-0">
              {isAdmin ? (
                <>
                  <div
                    role="tablist"
                    aria-label="Modo de visualização"
                    className="p-1 rounded-full glass-tile inline-flex items-center gap-1"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === "estrategica"}
                      onClick={() => setViewMode("estrategica")}
                      className={`px-3 sm:px-4 py-1.5 rounded-full text-[12px] sm:text-[13px] font-medium transition-all duration-150 cursor-pointer ${
                        viewMode === "estrategica"
                          ? "bg-[#234048] border border-[rgba(255,255,255,0.22)] text-[#F4F7F6]"
                          : "border border-transparent text-sec hover:text-[#F4F7F6]"
                      }`}
                    >
                      <span className="hidden sm:inline">Visão Estratégica (10)</span>
                      <span className="sm:hidden">Estratégica (10)</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={viewMode === "cliente"}
                      onClick={() => setViewMode("cliente")}
                      className={`px-3 sm:px-4 py-1.5 rounded-full text-[12px] sm:text-[13px] font-medium transition-all duration-150 cursor-pointer ${
                        viewMode === "cliente"
                          ? "bg-[#D77E36] text-[#141A1C]"
                          : "border border-transparent text-sec hover:text-[#F4F7F6]"
                      }`}
                    >
                      <span className="hidden sm:inline">Visão Cliente (4)</span>
                      <span className="sm:hidden">Cliente (4)</span>
                    </button>
                  </div>
                  <HelpTooltip
                    align="right"
                    title="Estratégica vs. Cliente"
                    text="Visão Estratégica (10) mostra o painel técnico completo para você. Visão Cliente (4) exibe o resumo executivo em português simples para apresentar ao cliente."
                  />
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="px-3.5 py-1.5 rounded-full bg-[#D77E36] text-[#141A1C] text-[12px] font-medium">
                    Visão Cliente (4)
                  </span>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="lg:hidden btn-secondary h-8 px-2.5 text-[12px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5 text-[#F0A868]" />
                    <span>Sair</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Mobile Nav Strip */}
          <div className="lg:hidden border-t border-[rgba(255,255,255,0.08)] px-3 py-2 overflow-x-auto">
            <div className="flex items-center gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`px-3 py-1.5 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap ${
                      active
                        ? "bg-[#234048] border border-[rgba(255,255,255,0.22)] text-[#F4F7F6]"
                        : "text-sec hover:text-[#F4F7F6]"
                    }`}
                  >
                    <Icon
                      className="h-3.5 w-3.5"
                      color={active ? "#D77E36" : "currentColor"}
                    />
                    <span>{item.shortLabel}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </header>

        {/* Content Container max-w-[1200px] */}
        <main className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-7 flex-1 flex flex-col gap-6">
          {children}
        </main>
      </div>

      {isAdmin && (
        <AddClientModal open={addClientOpen} onClose={() => setAddClientOpen(false)} />
      )}
    </div>
  );
}
