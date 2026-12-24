// Assinatura do Hub na mesma família da Moura Digital (símbolo + MOURA 500 / HUB 300).
export function HubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <circle cx="16" cy="16" r="13" stroke="#FF8A65" strokeWidth="1.3" />
      <polygon points="16,5.5 25.5,22 6.5,22" stroke="#FBF7F1" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="2.6" fill="#E76296" />
    </svg>
  );
}

export function HubLogo({ className = "" }: { className?: string }) {
  return (
    <span role="img" aria-label="Moura Hub — SEO · GEO · Conteúdo" className={`inline-flex items-center gap-2.5 ${className}`}>
      <HubMark className="h-9 w-9 shrink-0" />
      <span aria-hidden="true" className="flex flex-col gap-1 font-display leading-none whitespace-nowrap">
        <span className="text-[18px] tracking-[0.07em] text-on-surface">
          <span className="font-medium">MOURA</span> <span className="font-light text-accent">HUB</span>
        </span>
        <span className="font-sans text-[9px] uppercase tracking-[0.18em] text-on-surface-variant">
          SEO · GEO · Conteúdo
        </span>
      </span>
    </span>
  );
}
