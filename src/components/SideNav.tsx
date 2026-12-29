"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, LogOut, type LucideIcon } from "lucide-react";
import { HelpTooltip } from "@/components/HelpTooltip";
import type { HelpKey } from "@/lib/help-content";

export interface NavItem {
  href: string;
  label: string;
  /** Nome curto para a faixa do celular. */
  shortLabel: string;
  /** Nome no menu lateral, quando o normal não cabe em uma linha. */
  menuLabel?: string;
  icon: LucideIcon;
  help: string;
}

/** Como um item de menu do WordPress com submenu. `hrefs` dá as telas de dentro, na ordem. */
export interface NavGroup {
  id: string;
  label: string;
  icon: LucideIcon;
  helpKey: HelpKey;
  hrefs: string[];
}

const HELP_HREF = "/ajuda";
const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-positive";

interface SideNavProps {
  items: NavItem[];
  /** Vazio = menu sem grupos (cliente). Tela fora de qualquer grupo aparece solta, nunca some. */
  groups: NavGroup[];
  isActive: (href: string) => boolean;
}

/** Itens soltos primeiro, depois os grupos. Só um grupo fica aberto por vez. */
export function SideNav({ items, groups, isActive }: SideNavProps) {
  const grouped = new Set(groups.flatMap((g) => g.hrefs));
  const loose = items.filter((i) => !grouped.has(i.href) && i.href !== HELP_HREF);
  const currentHref = items.find((i) => isActive(i.href))?.href;
  const currentGroup = groups.find((g) => currentHref && g.hrefs.includes(currentHref))?.id ?? null;
  const [openGroup, setOpenGroup] = useState<string | null>(currentGroup);

  // Mudou de tela: abre o grupo dela. Em tela solta, fica como a pessoa deixou.
  useEffect(() => {
    if (currentGroup) setOpenGroup(currentGroup);
  }, [currentGroup, currentHref]);

  return (
    <nav aria-label="Navegação principal" className="-mx-1 px-1 py-1 flex flex-col gap-0.5 overflow-y-auto overflow-x-hidden">
      {loose.map((item) => (
        <NavRow key={item.href} item={item} active={isActive(item.href)} />
      ))}
      {groups.map((group) => {
        const Icon = group.icon;
        const open = openGroup === group.id;
        const current = currentGroup === group.id;
        const inside = group.hrefs.flatMap((href) => items.find((i) => i.href === href) ?? []);
        return (
          <div key={group.id}>
            <div className="relative">
              <button
                type="button"
                aria-expanded={open}
                aria-controls={`menu-${group.id}`}
                onClick={() => setOpenGroup(open ? null : group.id)}
                className={`w-full h-9 rounded-full border-l-2 border-transparent pl-3 pr-3 flex items-center gap-2.5 text-[13px] cursor-pointer transition-colors duration-300 hover:bg-white/[.04] hover:text-on-surface ${FOCUS} ${
                  open || current ? "text-on-surface font-medium" : "text-on-surface-variant"
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} aria-hidden="true" />
                <span className="whitespace-nowrap">{group.label}</span>
                {current && !open && (
                  <span className="h-1.5 w-1.5 rounded-full bg-accent shrink-0">
                    <span className="sr-only">(a tela atual está aqui)</span>
                  </span>
                )}
                <ChevronDown
                  className={`ml-auto h-3.5 w-3.5 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>
              {/* Fora do botão: clicar na ajuda não abre nem fecha o grupo. */}
              <span className="absolute right-8 top-1/2 -translate-y-1/2 inline-flex">
                <HelpTooltip align="left" helpKey={group.helpKey} />
              </span>
            </div>
            <div id={`menu-${group.id}`} hidden={!open}>
              <div className="ml-5 pl-1.5 my-0.5 border-l border-white/[.12] flex flex-col gap-0.5">
                {inside.map((item) => (
                  <NavRow key={item.href} item={item} active={isActive(item.href)} nested />
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}

function NavRow({ item, active, nested = false }: { item: NavItem; active: boolean; nested?: boolean }) {
  const Icon = item.icon;
  return (
    <div
      className={`grid grid-cols-[1fr_18px] items-center gap-1 rounded-full pr-2.5 border-l-2 transition-colors duration-300 ${
        nested ? "h-[30px]" : "h-9"
      } ${active ? "bg-primary border-accent" : "border-transparent hover:bg-white/[.04]"}`}
    >
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        title={item.label}
        className={`min-w-0 h-full rounded-full flex items-center gap-2.5 pl-3 text-[13px] ${FOCUS} ${
          active ? "text-on-surface font-medium" : "text-on-surface-variant hover:text-on-surface"
        }`}
      >
        {!nested && <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} aria-hidden="true" />}
        <span className="truncate">{item.menuLabel ?? item.label}</span>
      </Link>
      <HelpTooltip align="left" title={item.label} text={item.help} />
    </div>
  );
}

/** Rodapé fixo do menu: Ajuda e Sair lado a lado. */
export function SideNavFooter({ items, isActive, onSignOut }: { items: NavItem[]; isActive: (href: string) => boolean; onSignOut: () => void }) {
  const help = items.find((i) => i.href === HELP_HREF);
  const base = `flex-1 h-9 rounded-full inline-flex items-center justify-center gap-2 text-[13px] whitespace-nowrap transition-colors ${FOCUS}`;
  const idle = "text-on-surface-variant hover:text-on-surface hover:bg-white/[.04]";
  return (
    <div className="flex items-center gap-2 px-4 py-3 border-t border-white/[.08]">
      {help && (
        <Link
          href={help.href}
          aria-current={isActive(help.href) ? "page" : undefined}
          title={help.help}
          className={`${base} ${isActive(help.href) ? "bg-primary text-on-surface font-medium" : idle}`}
        >
          <help.icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>{help.label}</span>
        </Link>
      )}
      <button type="button" onClick={onSignOut} className={`${base} ${idle} cursor-pointer`}>
        <LogOut className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        <span>Sair</span>
      </button>
    </div>
  );
}
