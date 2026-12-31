"use client";

import { HubLogo } from "@/components/HubLogo";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  CalendarRange,
  CheckSquare,
  ClipboardCheck,
  Copy,
  Database,
  FileText,
  HeartPulse,
  ChevronDown,
  LayoutDashboard,
  LifeBuoy,
  ShieldCheck,
  LogOut,
  Mail,
  MessageCircleQuestion,
  MousePointerClick,
  PlugZap,
  Plus,
  Send,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Unlink,
  UserPlus,
  Users,
} from "lucide-react";
import { AddClientModal } from "./AddClientModal";
import { useAppContext } from "./AppProvider";
import { HelpTooltip } from "./HelpTooltip";
import { SideNav, SideNavFooter, type NavGroup, type NavItem } from "./SideNav";
import { ConnectionNotice } from "./setup/ConnectionNotice";

const ADMIN_NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Painel Principal",
    shortLabel: "Painel",
    icon: LayoutDashboard,
    help: "Visão geral das 10 métricas da Ficha SITE (ou 4 na Visão Cliente) para o site selecionado em Projeto ativo.",
  },
  {
    href: "/alertas",
    label: "Alertas",
    shortLabel: "Alertas",
    icon: Bell,
    help: "Quedas de cliques, contatos parados e conexões caídas em todos os sites.",
  },
  {
    href: "/checklist",
    label: "Checklist",
    shortLabel: "Checklist",
    icon: ClipboardCheck,
    help: "O que falta conferir na medição e nos contatos do site ativo.",
  },
  {
    href: "/leads",
    label: "Registro de leads",
    shortLabel: "Leads",
    icon: UserPlus,
    help: "Quem procurou o site e o que aconteceu depois: contato, proposta, fechou ou perdeu.",
  },
  {
    href: "/relatorio",
    label: "Relatório",
    shortLabel: "Relatório",
    icon: Mail,
    help: "O e-mail de resultados para o cliente: escolher o período, conferir a prévia e enviar.",
  },
  {
    href: "/retrospectiva",
    label: "Retrospectiva 2026",
    shortLabel: "2026",
    icon: CalendarRange,
    help: "O ano do site no Google: cliques, impressões, posição média, melhores meses e marcos.",
  },
  {
    href: "/visitas-ia",
    label: "Visitas de IA",
    shortLabel: "IA",
    icon: Sparkles,
    help: "De qual IA vieram as visitas e em quais páginas elas entraram.",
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
    menuLabel: "Outbound",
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
    href: "/perguntas",
    label: "Perguntas",
    shortLabel: "Perguntas",
    icon: MessageCircleQuestion,
    help: "Dúvidas que as pessoas digitam no Google e em quais o site ainda não tem uma resposta clara.",
  },
  {
    href: "/paginas-concorrentes",
    label: "Páginas concorrentes",
    shortLabel: "Disputas",
    icon: Copy,
    help: "Páginas do próprio site que aparecem no Google para a mesma busca e podem atrapalhar uma à outra.",
  },
  {
    href: "/rolagem-cliques",
    label: "Rolagem e cliques",
    shortLabel: "Rolagem",
    icon: MousePointerClick,
    help: "Até onde as visitas descem em cada página e em que tipo de botão clicam, no celular e no computador.",
  },
  {
    href: "/servicos",
    label: "Serviços & Páginas",
    shortLabel: "Serviços",
    icon: Briefcase,
    help: "Serviços e outras páginas do WordPress (tudo que não é post de blog), com URL, status e desempenho no Search Console.",
  },
  {
    href: "/auditoria",
    label: "Auditoria SEO/GEO",
    shortLabel: "Auditoria",
    icon: CheckSquare,
    help: "Red flags técnicas ao vivo (JSON-LD, llms.txt, sitemap, H1) e checklist guiado de integrações GA4/Search Console.",
  },
  {
    href: "/erros-404",
    label: "Erros 404",
    shortLabel: "404",
    icon: Unlink,
    help: "Páginas que o Google ainda mostra e não existem mais, com sugestão de redirecionamento.",
  },
  {
    href: "/robos-ia",
    label: "Robôs de IA",
    shortLabel: "Robôs",
    icon: Bot,
    help: "Quais robôs de IA (ChatGPT, Claude, Perplexity...) visitam o site, o que leem e se foram barrados.",
  },
  {
    href: "/seguranca",
    label: "Segurança",
    shortLabel: "Segurança",
    icon: ShieldCheck,
    help: "Verificação básica de segurança do site (HTTPS, certificado, cabeçalhos, portas do WordPress). Não é garantia de site seguro.",
  },
  {
    href: "/looker",
    label: "Painéis BI",
    shortLabel: "BI",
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
  {
    href: "/usuarios",
    label: "Usuários",
    shortLabel: "Usuários",
    icon: Users,
    help: "Todas as pessoas com acesso ao Hub: criar acesso com senha inicial, vincular a sites e trocar senha.",
  },
  {
    href: "/ajuda",
    label: "Ajuda",
    shortLabel: "Ajuda",
    icon: LifeBuoy,
    help: "Como usar o Hub: o que significa cada número, alerta e botão.",
  },
];

/**
 * Submenus do admin. Tela nova: criar o item acima e pôr o href num grupo
 * (sem grupo, ela aparece solta no menu). Conferir a altura em 1366x650.
 */
const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    id: "resultados",
    label: "Resultados",
    icon: TrendingUp,
    helpKey: "menu.resultados",
    hrefs: ["/leads", "/relatorio", "/retrospectiva", "/visitas-ia", "/looker"],
  },
  {
    id: "conteudo",
    label: "Conteúdo",
    icon: FileText,
    helpKey: "menu.conteudo",
    hrefs: ["/conteudo", "/perguntas", "/paginas-concorrentes", "/rolagem-cliques", "/servicos"],
  },
  {
    id: "saude",
    label: "Saúde do site",
    icon: HeartPulse,
    helpKey: "menu.saude",
    hrefs: ["/auditoria", "/erros-404", "/robos-ia", "/seguranca"],
  },
  {
    id: "administracao",
    label: "Administração",
    icon: SlidersHorizontal,
    helpKey: "menu.administracao",
    hrefs: ["/checklist", "/onboarding", "/dados", "/usuarios", "/outbound"],
  },
];
const NO_GROUPS: NavGroup[] = [];

const CLIENT_NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Painel Principal",
    shortLabel: "Painel",
    icon: LayoutDashboard,
    help: "Resumo executivo com as 4 métricas essenciais de crescimento orgânico e contatos do seu site.",
  },
  {
    href: "/retrospectiva",
    label: "Retrospectiva 2026",
    shortLabel: "2026",
    icon: CalendarRange,
    help: "O ano do site no Google: cliques, impressões, posição média, melhores meses e marcos.",
  },
  {
    href: "/visitas-ia",
    label: "Visitas de IA",
    shortLabel: "IA",
    icon: Sparkles,
    help: "De qual IA vieram as visitas e em quais páginas elas entraram.",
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
    href: "/seguranca",
    label: "Segurança",
    shortLabel: "Segurança",
    icon: ShieldCheck,
    help: "Verificação básica de segurança do seu site. Não é garantia de site seguro.",
  },
  {
    href: "/looker",
    label: "Painéis BI",
    shortLabel: "BI",
    icon: TrendingUp,
    help: "Relatório executivo do Looker Studio incorporado ao lado dos marcos do projeto.",
  },  {
    href: "/ajuda",
    label: "Ajuda",
    shortLabel: "Ajuda",
    icon: LifeBuoy,
    help: "Como usar o Hub: o que significa cada número, alerta e botão.",
  },
];

/**
 * Nome da tela atual, usado no breadcrumb "Hub / <tela>".
 * Regra do Stitch: o último item do breadcrumb é SEMPRE o nome da tela atual.
 *
 * Ordem (decisão do Rafael, caminho 3):
 * 1. Rotas conhecidas que não estão no menu (PAGE_LABEL_OVERRIDES).
 * 2. Menu atual (admin ou cliente) e, se não achar, o menu completo do admin —
 *    assim uma tela real nunca fica sem nome só porque o cliente não a vê no menu.
 * 3. Texto neutro para o resto (URL errada / 404): nunca mais "Painel Principal".
 */
const PAGE_LABEL_OVERRIDES: Record<string, string> = {
  "/login": "Entrar",
};

function getPageLabel(pathname: string, navItems: NavItem[]): string {
  const override = Object.entries(PAGE_LABEL_OVERRIDES).find(([path]) => pathname.startsWith(path));
  if (override) return override[1];

  const matches = (item: NavItem) =>
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
  const match = navItems.find(matches) ?? ADMIN_NAV_ITEMS.find(matches);
  return match?.label ?? "Página não encontrada";
}

function SiteInitial({ name, size = 24 }: { name?: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.45) }}
      className="rounded-full bg-primary border border-outline/50 flex items-center justify-center text-on-surface shrink-0 uppercase"
    >
      {(name ?? "?").charAt(0)}
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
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
  const [scrolled, setScrolled] = useState(false);

  // Topbar transparente no topo; ganha vidro ao rolar (classe rf-head.solid)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Login e setup inicial renderizam em tela cheia, sem casca
  if (pathname === "/login" || pathname === "/comecar" || pathname === "/privacidade" || pathname === "/termos" || pathname === "/sobre") {
    return <>{children}</>;
  }

  const isAdmin = role === "admin";
  const navItems = isAdmin ? ADMIN_NAV_ITEMS : CLIENT_NAV_ITEMS;
  const pageLabel = getPageLabel(pathname, navItems);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  const siteSelect = (
    <label className="relative inline-flex items-center gap-2 rounded-full bg-surface-panel/80 border border-white/15 pl-1.5 pr-3 py-1 text-[13px] text-on-surface whitespace-nowrap hover:border-white/30 transition-colors">
      <SiteInitial name={activeSite?.slug} size={20} />
      <span className="sr-only">Site ativo</span>
      <select
        value={activeSiteId}
        onChange={(e) => setActiveSiteId(e.target.value)}
        disabled={sites.length <= 1}
        className="appearance-none bg-transparent pr-5 max-w-[170px] truncate cursor-pointer focus-visible:outline-none disabled:cursor-default"
      >
        {sites.length === 0 ? (
          <option value="" className="bg-surface">Carregando...</option>
        ) : (
          sites.map((s) => (
            <option key={s.id} value={s.id} className="bg-surface text-on-surface">
              {s.slug}
            </option>
          ))
        )}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-on-surface-variant" aria-hidden="true" />
    </label>
  );

  const viewToggle = isAdmin ? (
    <div role="tablist" aria-label="Alternar visão" className="inline-flex items-center rounded-full bg-surface-deep border border-white/10 p-1">
      {(
        [
          ["estrategica", "Visão Estratégica (10)"],
          ["cliente", "Visão Cliente (4)"],
        ] as const
      ).map(([mode, label]) => (
        <button
          key={mode}
          type="button"
          role="tab"
          aria-selected={viewMode === mode}
          onClick={() => setViewMode(mode)}
          className={`rounded-full px-3.5 py-1 text-[13px] font-medium whitespace-nowrap transition-colors duration-300 cursor-pointer ${
            viewMode === mode ? "bg-primary text-on-surface" : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  ) : (
    <span className="rounded-full bg-primary text-on-surface px-3.5 py-1 text-[13px] font-medium whitespace-nowrap">
      Visão Cliente (4)
    </span>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row text-on-surface">
      {/* MENU LATERAL FIXO 248px (desktop) */}
      <aside className="hidden lg:flex lg:flex-col lg:justify-between lg:w-[248px] lg:fixed lg:inset-y-0 lg:left-0 z-30 bg-surface/60 backdrop-blur-[20px] border-r border-white/[.08] overflow-x-hidden">
        <div className="px-4 pt-5 pb-2 min-h-0 flex flex-col">
          {/* Wordmark */}
          <Link href="/" className="mb-3 px-1 block">
            <HubLogo />
          </Link>

          {/* Site ativo: a troca é no seletor do topo */}
          <div className="flex items-center gap-2.5 min-w-0 px-1 pb-3 mb-1 border-b border-white/[.08]">
            <SiteInitial name={activeSite?.slug} />
            {activeSite ? (
              <a
                href={activeSite.domain}
                target="_blank"
                rel="noreferrer"
                title="Abrir o site em nova aba"
                className="rf-lnk text-[13px] text-on-surface truncate"
              >
                {activeSite.slug}
              </a>
            ) : (
              <span className="text-[13px] text-on-surface-variant">Carregando...</span>
            )}
          </div>

          <SideNav items={navItems} groups={isAdmin ? ADMIN_NAV_GROUPS : NO_GROUPS} isActive={isActive} />
        </div>

        <SideNavFooter items={navItems} isActive={isActive} onSignOut={() => void signOut()} />
      </aside>

      {/* ÁREA PRINCIPAL */}
      <div className="flex-1 min-w-0 lg:pl-[248px] flex flex-col min-h-screen">
        {/* TOPBAR 64px: transparente no topo, vidro ao rolar */}
        <header className={`rf-head sticky top-0 z-20 ${scrolled ? "solid" : ""}`}>
          <div className="h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] whitespace-nowrap min-w-0">
              <Link href="/" className="lg:hidden mr-1 shrink-0" aria-label="Moura Hub">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/moura-hub-icon.png" alt="Moura Hub" width={28} height={28} className="h-7 w-7 rounded-md" />
              </Link>
              <span className="hidden lg:inline text-on-surface-variant">Hub</span>
              <span className="hidden lg:inline text-on-surface-variant" aria-hidden="true">/</span>
              <span className="hidden sm:inline text-on-surface font-medium truncate">{pageLabel}</span>
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden sm:block">{siteSelect}</div>
              <div className="hidden md:flex items-center gap-1.5">
                {viewToggle}
                {isAdmin && (
                  <HelpTooltip align="right" helpKey="painel.visao" />
                )}
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setAddClientOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-accent text-on-accent px-4 py-2 text-[13px] font-medium whitespace-nowrap hover:brightness-105 hover:-translate-y-0.5 transition-transform duration-300 cursor-pointer"
                >
                  <span className="hidden sm:inline">Adicionar cliente</span>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Mobile: seletor, alternador e navegação em faixa horizontal */}
          <div className="lg:hidden border-t border-white/[.08] px-3 py-2 flex flex-col gap-2">
            <div className="flex items-center gap-2 rf-scroll-x">
              <div className="sm:hidden">{siteSelect}</div>
              <div className="md:hidden">{viewToggle}</div>
            </div>
            <div className="flex items-center gap-1.5 rf-scroll-x">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`px-3 py-1.5 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap ${
                      active ? "bg-primary text-on-surface" : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{item.shortLabel}</span>
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => void signOut()}
                className="px-3 py-1.5 rounded-full text-[12px] text-on-surface-variant inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sair</span>
              </button>
            </div>
          </div>
        </header>

        {/* CONTEÚDO (max 1280px) */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-12 flex flex-col gap-8">
          <ConnectionNotice />
          {children}
        </main>

        {/* RODAPÉ DISCRETO E CENTRALIZADO */}
        {/* A retrospectiva é mostrada ao cliente: no desktop ela cabe inteira, sem o rodapé. */}
        <footer className={`py-8 px-6 text-center border-t border-white/[.06] ${pathname === "/retrospectiva" || pathname === "/visitas-ia" || pathname === "/alertas" || pathname === "/relatorio" || pathname === "/seguranca/conector" ? "lg:hidden" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <HubLogo className="mx-auto" />
          <div className="mt-1 text-[13px] text-on-surface-variant">© 2026 · Moura Digital</div>
        </footer>
      </div>

      {isAdmin && <AddClientModal open={addClientOpen} onClose={() => setAddClientOpen(false)} />}
    </div>
  );
}
