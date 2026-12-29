import type { Metadata } from "next";
import Link from "next/link";
import { HubMark } from "@/components/HubLogo";
import { HelpTooltip } from "@/components/HelpTooltip";
import { SUPPORT_EMAIL } from "@/components/LegalLayout";

export const metadata: Metadata = {
  title: "Moura Content Hub — painel de SEO e GEO da Moura Digital",
  description:
    "O que é o Moura Content Hub, o que ele mostra sobre o seu site e por que pede acesso somente leitura ao Google Analytics e ao Search Console.",
};

/**
 * Página inicial pública (é a URL cadastrada na verificação do Google).
 * Sem "use client": o texto sai pronto do servidor, como um template PHP do WordPress.
 */
export default function SobrePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-6 py-8">
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-10 lg:items-center">
        <section>
          <p className="inline-flex items-center gap-2.5 text-on-surface">
            <HubMark className="h-9 w-9" />
            <span className="rf-label">Moura Digital</span>
          </p>
          <h1 className="rf-display mt-4 text-on-surface">Moura Content Hub</h1>
          <p className="mt-3 text-[16px] text-on-surface/90">
            O painel onde os clientes da Moura Digital acompanham como o site deles aparece no Google (SEO) e nas
            respostas de inteligências artificiais, como ChatGPT e Gemini (GEO).
          </p>
          <ul className="mt-5 space-y-2 text-[14px] text-sec [&_li]:ml-5 [&_li]:list-disc">
            <li>Cliques, aparições e posição do site nas buscas do Google.</li>
            <li>Quais páginas geram contato, como WhatsApp e formulário.</li>
            <li>Problemas técnicos que atrapalham o site, com o que fazer.</li>
            <li>A evolução ao longo do ano, com o antes e depois de cada melhoria.</li>
          </ul>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/login" className="btn-amber inline-flex h-11 items-center px-6 text-[14px]">
              Entrar no painel
            </Link>
            <HelpTooltip helpKey="sobre.entrar" />
          </div>
        </section>

        <section className="glass-2 p-6 lg:p-7" aria-labelledby="dados-google">
          <h2 id="dados-google" className="text-[20px] heading-tight text-on-surface">
            Por que pedimos acesso à sua conta Google
          </h2>
          <p className="mt-2 text-[13px] text-sec">
            Para buscar os números do seu próprio site. O acesso é <strong>somente leitura</strong>: o Hub não muda
            nada na sua conta.
          </p>
          <dl className="mt-4 space-y-3 text-[13px]">
            <div>
              <dt className="font-medium text-on-surface">Google Search Console</dt>
              <dd className="text-sec">
                Lista dos seus sites, buscas, páginas, cliques, aparições, posição e aparência na busca.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-on-surface">Google Analytics 4</dt>
              <dd className="text-sec">
                Nomes das suas propriedades, visitas, origem das visitas (inclusive IAs), páginas de entrada e
                contatos.
              </dd>
            </div>
            <div>
              <dt className="font-medium text-on-surface">Nome e e-mail</dt>
              <dd className="text-sec">Para mostrar qual conta Google está conectada.</dd>
            </div>
          </dl>
          <p className="mt-4 text-[13px] text-sec">
            A equipe da Moura Digital vê esses números para prestar o serviço. Não vendemos os dados, não usamos em
            anúncios nem para treinar inteligência artificial. Você desconecta quando quiser.{" "}
            <Link href="/privacidade" className="underline text-positive">
              Ler a Política de Privacidade
            </Link>
          </p>
        </section>
      </div>

      <section lang="en" className="mt-8 border-t border-white/10 pt-5 text-[13px] text-sec">
        <p>
          <strong className="text-on-surface">In English:</strong> Moura Content Hub is an SEO and GEO dashboard for
          Moura Digital clients. With read-only access to Google Search Console and Google Analytics, it shows each
          client the search performance of their own website and which pages generate contacts.{" "}
          <Link href="/privacidade" className="underline">
            Privacy Policy
          </Link>{" "}
          ·{" "}
          <Link href="/termos" className="underline">
            Terms of Service
          </Link>
        </p>
      </section>

      <footer className="mt-5 text-[13px] text-sec">
        © 2026 · Moura Digital ·{" "}
        <Link href="/privacidade" className="underline hover:text-on-surface">
          Privacidade
        </Link>{" "}
        ·{" "}
        <Link href="/termos" className="underline hover:text-on-surface">
          Termos
        </Link>{" "}
        ·{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="underline hover:text-on-surface">
          Contato
        </a>
      </footer>
    </main>
  );
}
