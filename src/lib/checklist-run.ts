/** Checklist (só servidor): junta a página inicial, o GA4, o Search Console e o que foi confirmado. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { avaliarAutomaticos, avaliarManuais, CHAVE_MEDICAO_DESDE, type ItemAuto, type ItemManual, type LinhaSalva } from "./checklist";
import { consultarSinaisGa4, getGoogleConnectionStatus, getSiteConnectionConfig } from "./google-apis";
import { hojeEmBrasilia } from "./relatorio";

export interface Checklist {
  automaticos: ItemAuto[];
  manuais: ItemManual[];
  medicaoDesde: string | null;
  faltaMigration: boolean;
}

/** null = não deu para abrir; não é o mesmo que "sem tag". */
async function tagNaHome(domain: string): Promise<boolean | null> {
  const endereco = /^https?:\/\//i.test(domain) ? domain : `https://${domain}/`;
  try {
    const res = await fetch(endereco, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return null;
    return /googletagmanager\.com\/(gtag\/js|gtm\.js)|GTM-[A-Z0-9]{5,}|gtag\s*\(/i.test(await res.text());
  } catch {
    return null;
  }
}

export async function carregarChecklist(admin: SupabaseClient, siteId: string): Promise<Checklist> {
  const [site, config, google, salvos] = await Promise.all([
    admin.from("sites").select("domain").eq("id", siteId).single(),
    getSiteConnectionConfig(admin, siteId),
    getGoogleConnectionStatus(siteId),
    admin.from("checklist_items").select("item_key, status, confirmed_on").eq("site_id", siteId),
  ]);
  if (site.error) throw new Error(site.error.message);
  const faltaMigration = salvos.error?.code === "PGRST205";
  if (salvos.error && !faltaMigration) throw new Error(salvos.error.message);

  const ga4Conectado = google.connected && /^\d{6,12}$/.test(config.ga4PropertyId ?? "");
  const [tag, ga4] = await Promise.all([
    tagNaHome(site.data.domain as string),
    ga4Conectado ? consultarSinaisGa4(admin, siteId) : null,
  ]);

  const hoje = hojeEmBrasilia();
  const linhas = (salvos.data ?? []) as LinhaSalva[];
  return {
    automaticos: avaliarAutomaticos(
      {
        tagNaHome: tag,
        ga4Conectado,
        ga4,
        gscConectado: google.connected && !!config.gscSiteUrl,
        gscLidoEm: google.gscLastOkAt ?? null,
      },
      hoje
    ),
    manuais: avaliarManuais(linhas, hoje),
    medicaoDesde: linhas.find((l) => l.item_key === CHAVE_MEDICAO_DESDE)?.confirmed_on ?? null,
    faltaMigration,
  };
}
