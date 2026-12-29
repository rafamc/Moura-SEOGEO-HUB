/** Checklist (só servidor): junta a visita ao site, o Conector, o GA4, o Search Console e o que foi confirmado. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { lerAeo } from "./aeo";
import { findBlockedAiBots } from "./auditor";
import { avaliarAeo, avaliarAutomaticos, avaliarEntrega, avaliarLocal, avaliarManuais, avaliarQualidade, CHAVE_MEDICAO_DESDE, dispensarLocal, siteSemLocal, type ItemAuto, type ItemManual, type LinhaSalva } from "./checklist";
import { consultarSinaisGa4, getGoogleConnectionStatus, getSiteConnectionConfig } from "./google-apis";
import { lerLocal } from "./local-presence";
import { lerQualidade } from "./page-quality";
import { hojeEmBrasilia } from "./relatorio";

export interface Checklist {
  automaticos: ItemAuto[];
  manuais: ItemManual[];
  medicaoDesde: string | null;
  /** O site inteiro foi marcado como sem atendimento local. */
  semLocal: boolean;
  faltaMigration: boolean;
}

interface Pagina {
  status: number;
  /** Endereço final, depois dos redirecionamentos. */
  url: string;
  /** Caminho final, depois dos redirecionamentos. */
  caminho: string;
  tipo: string;
  html: string;
}

/** null = erro de rede ou tempo esgotado. */
async function abrir(endereco: string): Promise<Pagina | null> {
  try {
    const res = await fetch(endereco, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    return {
      status: res.status,
      url: res.url || endereco,
      caminho: new URL(res.url || endereco).pathname,
      tipo: res.headers.get("content-type") ?? "",
      html: await res.text(),
    };
  } catch {
    return null;
  }
}

const TAG_GOOGLE = /googletagmanager\.com\/(gtag\/js|gtm\.js)|GTM-[A-Z0-9]{5,}|gtag\s*\(/i;
const EXEMPLOS = ["/ola-mundo/", "/hello-world/", "/pagina-exemplo/", "/sample-page/"];

/** Só os <a href>: o WordPress põe um "?p=" escondido no cabeçalho (shortlink) que não conta. */
function linksInternos(html: string, base: URL) {
  const semWww = (host: string) => host.replace(/^www\./, "");
  const links = [...html.matchAll(/<a\s[^>]*?href\s*=\s*["']([^"'#][^"']*)["']/gi)].flatMap((m) => {
    try {
      const url = new URL(m[1].replace(/&#0?38;|&amp;/g, "&"), base);
      return /^https?:$/.test(url.protocol) && semWww(url.hostname) === semWww(base.hostname) ? [url] : [];
    } catch {
      return [];
    }
  });
  return { total: links.length, feios: links.filter((u) => u.searchParams.has("p") || u.searchParams.has("page_id")).length };
}

/** A versão mais nova do WordPress, segundo o próprio wordpress.org. */
async function wordpressAtual(): Promise<string | null> {
  try {
    const res = await fetch("https://api.wordpress.org/core/version-check/1.7/", {
      next: { revalidate: 43_200 },
      signal: AbortSignal.timeout(10_000),
    });
    const json = (await res.json()) as { offers?: { current?: string }[] };
    return json.offers?.[0]?.current ?? null;
  } catch {
    return null;
  }
}

/** Os que levam a página para uma resposta com link. Robôs que só coletam para treinamento ficam de fora. */
const ROBOS_DE_BUSCA = ["Googlebot", "Bingbot", "OAI-SearchBot", "PerplexityBot", "Claude-SearchBot"];

/** Tudo o que se descobre visitando o site, como um visitante faria. */
async function visitarSite(domain: string) {
  const base = new URL(/^https?:\/\//i.test(domain) ? domain : `https://${domain}/`);
  const pasta = base.href.replace(/\/$/, "");
  const [home, inexistente, icone, ...exemplos] = await Promise.all([
    abrir(base.href),
    abrir(`${pasta}/hub-teste-${Date.now().toString(36)}/`),
    abrir(`${pasta}/favicon.ico`),
    ...EXEMPLOS.map((caminho) => abrir(`${pasta}${caminho}`)),
  ]);
  const homeOk = home?.status === 200 ? home : null;

  // Se o endereço inventado "abre", o site não serve de prova para os exemplos.
  const inconclusivo = !inexistente || inexistente.status === 200 || exemplos.some((p) => !p);
  const abertos = EXEMPLOS.filter((caminho, i) => exemplos[i]?.status === 200 && exemplos[i]!.caminho.endsWith(caminho));

  const [qualidade, local, aeo] = homeOk
    ? await Promise.all([
        lerQualidade(homeOk.html, homeOk.url),
        lerLocal(homeOk.html, homeOk.url, abrir),
        lerAeo(homeOk.html, homeOk.url, abrir, (robotsTxt) => findBlockedAiBots(robotsTxt, ROBOS_DE_BUSCA)),
      ])
    : [null, null, null];

  return {
    tagNaHome: homeOk ? TAG_GOOGLE.test(homeOk.html) : null,
    temFavicon: !homeOk
      ? null
      : /<link[^>]+rel\s*=\s*["'][^"']*icon/i.test(homeOk.html) || (icone?.status === 200 && !icone.tipo.includes("text/html")),
    status404: inexistente?.status ?? null,
    links: homeOk ? linksInternos(homeOk.html, base) : null,
    exemplos: inconclusivo ? null : abertos,
    qualidade,
    local,
    aeo,
  };
}

export async function carregarChecklist(admin: SupabaseClient, siteId: string): Promise<Checklist> {
  const [site, config, google, salvos, inventario] = await Promise.all([
    admin.from("sites").select("domain").eq("id", siteId).single(),
    getSiteConnectionConfig(admin, siteId),
    getGoogleConnectionStatus(siteId),
    admin.from("checklist_items").select("item_key, status, confirmed_on").eq("site_id", siteId),
    admin.from("site_inventory").select("received_at, wp_version").eq("site_id", siteId).maybeSingle(),
  ]);
  if (site.error) throw new Error(site.error.message);
  const faltaMigration = salvos.error?.code === "PGRST205";
  if (salvos.error && !faltaMigration) throw new Error(salvos.error.message);

  const ga4Conectado = google.connected && /^\d{6,12}$/.test(config.ga4PropertyId ?? "");
  const [visita, wpAtual, ga4] = await Promise.all([
    visitarSite(site.data.domain as string),
    wordpressAtual(),
    ga4Conectado ? consultarSinaisGa4(admin, siteId) : null,
  ]);

  const hoje = hojeEmBrasilia();
  const linhas = (salvos.data ?? []) as LinhaSalva[];
  return {
    automaticos: dispensarLocal([
      ...avaliarAutomaticos(
        {
          tagNaHome: visita.tagNaHome,
          ga4Conectado,
          ga4,
          gscConectado: google.connected && !!config.gscSiteUrl,
          gscLidoEm: google.gscLastOkAt ?? null,
        },
        hoje
      ),
      ...avaliarEntrega(
        {
          ...visita,
          wp: inventario.data?.wp_version
            ? { versao: inventario.data.wp_version as string, lidoEm: inventario.data.received_at as string }
            : null,
          wpAtual,
        },
        hoje
      ),
      ...avaliarQualidade(visita.qualidade),
      ...avaliarLocal(visita.local),
      ...avaliarAeo(visita.aeo),
    ], linhas),
    manuais: dispensarLocal(avaliarManuais(linhas, hoje), linhas),
    semLocal: siteSemLocal(linhas),
    medicaoDesde: linhas.find((l) => l.item_key === CHAVE_MEDICAO_DESDE)?.confirmed_on ?? null,
    faltaMigration,
  };
}
