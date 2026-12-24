"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, Flag, PlugZap, Radar, ShieldAlert } from "lucide-react";
import LightBox, { PHOTO_BY_SCREEN } from "@/components/LightBox";
import { useAppContext } from "@/components/AppProvider";

/**
 * 404 no padrão Stitch (Dark Glass Refinado): Box de Luz 8 + Vidro 2.0 4.
 * Renderiza dentro da casca (AppShell). Atalhos respeitam o perfil.
 */
const ADMIN_SHORTCUTS = [
  { label: "Auditoria SEO/GEO", href: "/auditoria", icon: ShieldAlert },
  { label: "Outbound & Diagnósticos", href: "/outbound", icon: Radar },
  { label: "Dados & Marcos", href: "/dados", icon: Flag },
  { label: "Painéis BI", href: "/looker", icon: BarChart3 },
];

const CLIENT_SHORTCUTS = [
  { label: "Auditoria SEO/GEO", href: "/auditoria", icon: ShieldAlert },
  { label: "Conectar Google", href: "/onboarding", icon: PlugZap },
  { label: "Painéis BI", href: "/looker", icon: BarChart3 },
];

export default function NotFound() {
  const { role } = useAppContext();
  const isAdmin = role === "admin";
  const shortcuts = isAdmin ? ADMIN_SHORTCUTS : CLIENT_SHORTCUTS;

  return (
    <div className="w-full max-w-[1280px] mx-auto py-6 lg:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <LightBox
          photo={PHOTO_BY_SCREEN.notFound}
          alt="Mesa de trabalho com notebook em luz calma de fim de tarde"
          priority
          className="lg:col-span-8 min-h-[420px]"
        >
          <div>
            <div className="rf-grad font-extralight text-[84px] lg:text-[108px] leading-none tracking-[-0.04em] tabular-nums select-none">
              404
            </div>
            <p className="mt-4 rf-label text-accent-text">Página não encontrada</p>
            <div className="h-px w-12 bg-accent mt-2.5 mb-5" aria-hidden="true" />
            <h1 className="rf-display text-on-surface max-w-lg text-balance">Esse caminho não <em className="accent-word">existe</em> no Hub</h1>
            <p className="mt-3 text-[15px] text-on-surface/85 max-w-md">
              O endereço pode ter mudado ou o link estava incompleto.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3.5">
            <Link
              href="/"
              className="group btn-amber inline-flex items-center gap-2 px-5 py-2.5 text-[14px] whitespace-nowrap"
            >
              <span>Voltar ao Painel Principal</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
            {isAdmin && (
              <Link
                href="/conteudo"
                className="inline-flex items-center rounded-full border border-white/25 bg-surface/50 px-5 py-2.5 text-[14px] font-medium text-on-surface whitespace-nowrap hover:bg-white/10 transition-colors"
              >
                Ver Silos &amp; Pautas
              </Link>
            )}
          </div>
        </LightBox>

        <article className="glass-2 lg:col-span-4 p-7 flex flex-col justify-between">
          <div>
            <h2 className="text-[20px] heading-tight text-on-surface">Talvez você procure</h2>
            <div className="h-px w-12 bg-accent mt-2.5 mb-6" aria-hidden="true" />
            <ul className="flex flex-col gap-3">
              {shortcuts.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="group rounded-[12px] bg-white/[.04] border border-white/10 px-4 py-3.5 flex items-center justify-between gap-3 hover:border-white/25 hover:bg-white/[.08] transition-colors"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="h-4 w-4 text-positive shrink-0" aria-hidden="true" />
                        <span className="text-[15px] text-on-surface leading-[1.3]">{item.label}</span>
                      </span>
                      <ArrowRight
                        className="h-4 w-4 text-accent-text transition-transform group-hover:translate-x-1 shrink-0"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="mt-6 pt-4 border-t border-white/10 text-[13px] text-on-surface/75">
            Se o erro persistir, verifique o escopo do site ativo na barra superior.
          </p>
        </article>
      </div>
    </div>
  );
}
