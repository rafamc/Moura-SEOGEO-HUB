"use client";

import React, { useEffect, useRef, useState } from "react";
import { HelpCircle } from "lucide-react";

interface HelpTooltipProps {
  text: string;
  title?: string;
  align?: "left" | "center" | "right";
  side?: "top" | "bottom";
}

export function HelpTooltip({
  text,
  title,
  align = "center",
  side = "bottom",
}: HelpTooltipProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const alignClasses =
    align === "left"
      ? "left-0"
      : align === "right"
        ? "right-0"
        : "left-1/2 -translate-x-1/2";

  const sideClasses = side === "top" ? "bottom-full mb-2" : "top-full mt-2";

  return (
    <span
      ref={containerRef}
      className="relative inline-flex items-center align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-label={title ? `Ajuda: ${title}` : "Ajuda"}
        className="inline-flex items-center justify-center h-4 w-4 rounded-full text-[#A8B5B3] hover:text-[#F0A868] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#D77E36] transition-colors cursor-pointer"
      >
        <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>

      {open && (
        <span
          role="tooltip"
          className={`absolute ${sideClasses} ${alignClasses} z-50 w-64 rounded-[12px] bg-[#0F1B1F] border border-[rgba(255,255,255,0.18)] shadow-[0_12px_32px_rgba(0,0,0,0.45)] p-3 text-left text-[12px] leading-[17px] text-[#F4F7F6] font-normal normal-case tracking-normal pointer-events-auto`}
        >
          {title && (
            <span className="block font-medium text-[#F0A868] mb-1">{title}</span>
          )}
          <span className="block text-sec">{text}</span>
        </span>
      )}
    </span>
  );
}
