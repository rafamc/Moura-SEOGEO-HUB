import Link from "next/link";

/** E-mail de suporte exibido nas páginas legais (precisa ser o MESMO da tela de consentimento do Google). */
export const SUPPORT_EMAIL = "rafa.moura.br@gmail.com";
export const LEGAL_UPDATED_AT = "21 de dezembro de 2026";

/**
 * Casca das páginas públicas (privacidade/termos): sem login, sem sidebar.
 * Equivale a um page template "blank" do WordPress, sem header/footer do tema.
 */
export function LegalLayout({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-6 py-14 text-[15px] leading-relaxed text-[#DDD8EA]">
      <nav className="mb-10 flex items-center justify-between text-[13px] text-on-surface-variant">
        <Link href="/login" className="hover:text-on-surface">
          ← Moura Content Hub
        </Link>
        <span className="flex gap-4">
          <Link href="/privacidade" className="hover:text-on-surface">
            Privacidade
          </Link>
          <Link href="/termos" className="hover:text-on-surface">
            Termos
          </Link>
        </span>
      </nav>
      <h1 className="mb-2 text-3xl font-semibold text-on-surface">{title}</h1>
      <p className="mb-10 text-[13px] text-on-surface-variant">Última atualização: {LEGAL_UPDATED_AT}</p>
      <div className="space-y-4 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-on-surface [&_li]:ml-5 [&_li]:list-disc [&_a]:text-[#A9B8F5] [&_a]:underline">
        {children}
      </div>
    </main>
  );
}
