"use client";

import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { HelpCircle } from "lucide-react";
import { HELP, type HelpKey } from "@/lib/help-content";

interface HelpTooltipProps {
  /** Chave em src/lib/help-content.ts — o jeito preferido. */
  helpKey?: HelpKey;
  /** Texto direto (compatibilidade com usos antigos). Se vier junto com helpKey, prevalece. */
  text?: string;
  title?: string;
  align?: "left" | "center" | "right";
  side?: "top" | "bottom";
}

const WIDTH = 256; // w-64
const MARGIN = 8; // distância mínima da borda da janela

export function HelpTooltip({
  helpKey,
  text,
  title,
  align = "center",
  side = "bottom",
}: HelpTooltipProps) {
  const entry = helpKey ? HELP[helpKey] : undefined;
  const bodyText = text ?? entry?.text ?? "";
  const heading = title ?? entry?.title;
  const anchor = entry?.anchor;

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const containerRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const tooltipId = useId();

  useEffect(() => setMounted(true), []);

  // Posição fixa calculada pelo botão: a caixa vai para o <body> (portal) e não é
  // cortada por cards com overflow-hidden. Também fica presa dentro da janela.
  useLayoutEffect(() => {
    if (!open) return;
    function place() {
      const r = buttonRef.current?.getBoundingClientRect();
      if (!r) return;
      let left =
        align === "left" ? r.left : align === "right" ? r.right - WIDTH : r.left + r.width / 2 - WIDTH / 2;
      left = Math.max(MARGIN, Math.min(left, window.innerWidth - WIDTH - MARGIN));
      setPos({ top: side === "top" ? r.top : r.bottom, left });
    }
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, align, side]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      const t = e.target as Node;
      if (containerRef.current?.contains(t) || tipRef.current?.contains(t)) return;
      setOpen(false);
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  if (!bodyText) return null;

  const visible = open && pos !== null;

  // Sempre no DOM (escondido quando fechado) para o aria-describedby ter alvo.
  // Padding (não margin) no invólucro: o vão entre "?" e a caixa faz parte do
  // tooltip, então o mouse atravessa até o "Saiba mais" sem fechar.
  const tooltip = (
    <span
      ref={tipRef}
      id={tooltipId}
      role="tooltip"
      style={
        visible
          ? { top: pos.top, left: pos.left, transform: side === "top" ? "translateY(-100%)" : undefined }
          : undefined
      }
      className={`fixed z-[100] w-64 ${side === "top" ? "pb-2" : "pt-2"} ${visible ? "block" : "hidden"}`}
    >
      <span className="block rounded-[12px] bg-surface border border-[rgba(255,255,255,0.18)] shadow-[0_12px_32px_rgba(0,0,0,0.45)] p-3 text-left text-[12px] leading-[17px] text-on-surface font-normal normal-case tracking-normal">
        {heading && <span className="block font-medium text-accent-text mb-1">{heading}</span>}
        <span className="block text-sec">{bodyText}</span>
        {anchor && (
          <Link
            href={`/ajuda#${anchor}`}
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
            className="mt-2 pt-2 border-t border-white/10 block text-[12px] font-medium text-positive hover:text-accent-text focus:outline-none focus-visible:underline"
          >
            Saiba mais →
          </Link>
        )}
      </span>
    </span>
  );

  return (
    <span
      ref={containerRef}
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {/* <button> nativo: Enter e Espaço já disparam o onClick. */}
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-label={heading ? `Ajuda: ${heading}` : "Ajuda"}
        aria-expanded={open}
        aria-describedby={mounted ? tooltipId : undefined}
        className="inline-flex items-center justify-center h-4 w-4 rounded-full text-on-surface-variant hover:text-accent-text focus:outline-none focus-visible:ring-1 focus-visible:ring-accent transition-colors cursor-pointer"
      >
        <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>

      {/* React propaga eventos pelo portal: hover e clique continuam "dentro" do container. */}
      {/* Dentro de uma janela (<dialog>), a caixa fica nela: no <body> ela abriria escondida atrás. */}
      {mounted && createPortal(tooltip, containerRef.current?.closest("dialog") ?? document.body)}
    </span>
  );
}
