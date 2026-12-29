"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowRight, Unplug } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import { isNotConnected, SETUP_LEFT_SESSION_KEY, shouldShowSetup } from "@/lib/setup";
import { useSiteConnection } from "./useSiteConnection";

/** Faixa fixa de "não conectado". Sem botão de fechar, de propósito. */
export function NotConnectedBanner({ googleLinked }: { googleLinked: boolean }) {
  return (
    <div
      role="status"
      className="rounded-[20px] bg-surface-panel border border-warning/70 p-5 sm:p-7 flex flex-col md:flex-row md:items-center gap-5"
    >
      <span className="h-11 w-11 shrink-0 rounded-full bg-warning/15 border border-warning/35 flex items-center justify-center">
        <Unplug className="h-5 w-5 text-warning" aria-hidden="true" />
      </span>
      <div className="flex-1 min-w-0">
        <h2 className="text-[20px] sm:text-[24px] leading-tight text-on-surface">
          Este site ainda <span className="font-accent italic font-light text-warning">não</span> está conectado{" "}
          <HelpTooltip helpKey="setup.aviso" align="left" />
        </h2>
        <p className="mt-2 text-[14px] sm:text-[16px] text-on-surface-variant">
          {googleLinked
            ? "A conta Google está ligada, mas falta escolher os dados do seu site."
            : "O painel não mostra visitas nem contatos até você ligar a sua conta Google."}
        </p>
      </div>
      <span className="inline-flex items-center gap-2">
        <Link
          href="/comecar"
          className="flex-1 md:flex-none min-h-11 inline-flex items-center justify-center gap-2 rounded-full bg-accent text-on-accent px-6 text-[14px] font-medium whitespace-nowrap hover:brightness-105 transition"
        >
          Retomar configuração
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <HelpTooltip helpKey="setup.retomar" align="right" />
      </span>
    </div>
  );
}

/**
 * Vive dentro da casca do app: mostra o aviso e, no Painel, abre o setup sozinho
 * quando shouldShowSetup() mandar.
 */
export function ConnectionNotice() {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, role, activeSiteId } = useAppContext();
  const { connection, stale } = useSiteConnection(profile ? activeSiteId : "", pathname);

  useEffect(() => {
    if (pathname !== "/" || !profile || !activeSiteId || stale || connection.state !== "ready") return;
    if (window.sessionStorage.getItem(SETUP_LEFT_SESSION_KEY + activeSiteId)) return;
    const { googleStatus, connectors } = connection;
    let alive = true;
    async function maybeOpenSetup() {
      const res = await fetch("/api/setup", { cache: "no-store" });
      if (!res.ok || !alive) return;
      const { dismissedSiteIds } = (await res.json()) as { dismissedSiteIds: string[] };
      const open = shouldShowSetup({ role, siteId: activeSiteId, googleStatus, connectors, dismissedSiteIds });
      if (open && alive) router.replace("/comecar");
    }
    maybeOpenSetup().catch(() => {});
    return () => {
      alive = false;
    };
  }, [pathname, profile, role, activeSiteId, connection, stale, router]);

  // Em /onboarding a pessoa já está conectando: o aviso ficaria repetido e desatualizado.
  if (!profile || pathname === "/onboarding" || connection.state !== "ready") return null;
  if (!isNotConnected(connection.connectors)) return null;
  return <NotConnectedBanner googleLinked={connection.googleStatus === "connected"} />;
}
