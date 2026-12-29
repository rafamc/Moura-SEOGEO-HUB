"use client";

import { useRouter } from "next/navigation";
import { useAppContext } from "@/components/AppProvider";
import { SetupWelcome } from "@/components/setup/SetupWelcome";
import { useSiteConnection } from "@/components/setup/useSiteConnection";
import { SETUP_LEFT_SESSION_KEY } from "@/lib/setup";

export default function ComecarPage() {
  const router = useRouter();
  const { activeSite, activeSiteId, authLoading } = useAppContext();
  const { connection } = useSiteConnection(activeSiteId);

  /** Saiu (por qualquer botão): o setup não reabre sozinho para este site. */
  function leaveTo(path: string) {
    if (activeSiteId) {
      window.sessionStorage.setItem(SETUP_LEFT_SESSION_KEY + activeSiteId, "1");
      void fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: activeSiteId }),
        keepalive: true,
      }).catch(() => {});
    }
    router.push(path);
  }

  return (
    <SetupWelcome
      domain={activeSite ? activeSite.domain.replace(/^https?:\/\//, "").replace(/\/$/, "") : "…"}
      connection={!authLoading && !activeSiteId ? { state: "error" } : connection}
      // Até a tela 2 existir, "Começar" usa a conexão que já funciona no Onboarding.
      onStart={() => leaveTo("/onboarding")}
      onLeave={() => leaveTo("/")}
    />
  );
}
