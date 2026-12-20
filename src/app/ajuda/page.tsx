import type { Metadata } from "next";
import { HELP_GUIDES, HELP_SCREENS, helpEntriesFor } from "@/lib/help-content";

export const metadata: Metadata = { title: "Como usar · Moura Hub" };

/**
 * /ajuda — gerada 100% a partir de src/lib/help-content.ts.
 * Cada entrada vira um item com id = anchor, alvo do "Saiba mais →" dos tooltips.
 */
export default function AjudaPage() {
  const sections = HELP_SCREENS.map((s) => ({ ...s, entries: helpEntriesFor(s.id) }));

  return (
    <div className="flex flex-col gap-8">
      {/* CABEÇALHO */}
      <section>
        <p className="rf-label text-[#A8B5B3] mb-2">Ajuda</p>
        <h1 className="rf-display text-[#F4F7F6] mb-2">Como usar o Hub</h1>
        <p className="text-[14px] text-sec max-w-[720px]">
          O que significa cada número, alerta e botão. Clique no{" "}
          <span className="text-[#F0A868]">?</span> ao lado de qualquer item no Hub para ver a explicação curta.
        </p>
      </section>

      {/* ÍNDICE */}
      <nav aria-label="Índice da ajuda" className="glass-surface rounded-2xl p-5 flex flex-wrap gap-2">
        <a
          href="#passo-a-passo"
          className="rounded-full border border-[#D77E36]/60 px-4 py-1.5 text-[13px] text-[#F0A868] hover:bg-white/5 transition-colors"
        >
          Passo a passo
          <span className="ml-1.5 text-[12px] text-sec tabular-nums">{HELP_GUIDES.length}</span>
        </a>
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#tela-${s.id}`}
            className="rounded-full border border-white/15 px-4 py-1.5 text-[13px] text-[#F4F7F6] hover:bg-white/5 hover:border-[#D77E36]/60 transition-colors"
          >
            {s.label}
            <span className="ml-1.5 text-[12px] text-sec tabular-nums">{s.entries.length}</span>
          </a>
        ))}
      </nav>

      {/* PASSO A PASSO (receitas das funcionalidades mais recentes) */}
      <section id="passo-a-passo" aria-labelledby="passo-a-passo-titulo" className="solid-panel rf-card p-6 scroll-mt-24">
        <h2 id="passo-a-passo-titulo" className="text-[22px] font-normal text-[#F4F7F6]">
          Passo a passo
        </h2>
        <div className="h-px w-12 bg-[#D77E36] mt-2" />
        <p className="text-[14px] text-sec mt-3 max-w-[720px]">
          Receitas curtas das tarefas mais comuns, na ordem em que você faz.
        </p>
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
          {HELP_GUIDES.map((g) => (
            <article
              key={g.id}
              id={g.id}
              className="scroll-mt-24 rounded-xl border border-white/[.08] p-4 target:bg-[#D77E36]/10 target:ring-1 target:ring-[#D77E36]/50"
            >
              <h3 className="text-[15px] font-medium text-[#F4F7F6]">{g.title}</h3>
              <p className="rf-label text-[#A8B5B3] mt-1.5">{g.where}</p>
              <p className="text-[13px] leading-[20px] text-sec mt-2">
                <span className="text-[#F4F7F6]">Quando usar:</span> {g.when}
              </p>
              <ol className="mt-3 list-decimal pl-5 space-y-1.5 text-[13px] leading-[20px] text-sec marker:text-[#F0A868]">
                {g.steps.map((st, i) => (
                  <li key={i}>{st}</li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </section>

      {/* SEÇÕES POR TELA */}
      {sections.map((s) => (
        <section
          key={s.id}
          id={`tela-${s.id}`}
          aria-labelledby={`tela-${s.id}-titulo`}
          className="solid-panel rf-card p-6 scroll-mt-24"
        >
          <h2 id={`tela-${s.id}-titulo`} className="text-[22px] font-normal text-[#F4F7F6]">
            {s.label}
          </h2>
          <div className="h-px w-12 bg-[#D77E36] mt-2" />
          <p className="text-[14px] text-sec mt-3 max-w-[720px]">{s.intro}</p>

          {s.entries.length === 0 ? (
            <p className="mt-5 text-[13px] text-[#A8B5B3] italic">Explicações desta tela em breve.</p>
          ) : (
            <dl className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
              {s.entries.map(([key, e]) => (
                <div
                  key={key}
                  id={e.anchor}
                  className="scroll-mt-24 rounded-xl p-3 -m-3 target:bg-[#D77E36]/10 target:ring-1 target:ring-[#D77E36]/50 transition-colors"
                >
                  <dt className="text-[15px] font-medium text-[#F4F7F6]">{e.title}</dt>
                  <dd className="text-[13px] leading-[20px] text-sec mt-1">{e.text}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      ))}
    </div>
  );
}
