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
    <main className="mx-auto max-w-3xl px-6 py-14 text-[15px] leading-relaxed text-[#D6DEDC]">
      <nav className="mb-10 flex items-center justify-between text-[13px] text-[#A8B5B3]">
        <Link href="/login" className="hover:text-[#F4F7F6]">
          ← Moura Content Hub
        </Link>
        <span className="flex gap-4">
          <Link href="/privacidade" className="hover:text-[#F4F7F6]">
            Privacidade
          </Link>
          <Link href="/termos" className="hover:text-[#F4F7F6]">
            Termos
          </Link>
        </span>
      </nav>
      <h1 className="mb-2 text-3xl font-semibold text-[#F4F7F6]">{title}</h1>
      <p className="mb-10 text-[13px] text-[#A8B5B3]">Última atualização: {LEGAL_UPDATED_AT}</p>
      <div className="space-y-4 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-[#F4F7F6] [&_li]:ml-5 [&_li]:list-disc [&_a]:text-[#7FD1C3] [&_a]:underline">
        {children}
      </div>
    </main>
  );
}
