/** Robôs de IA (só servidor): confere o IP na lista oficial, descarta o IP e grava os totais. */
import { BlockList, isIP } from "net";
import type { SupabaseClient } from "@supabase/supabase-js";
import { caminhoVisitado, ARQUIVOS, inicioDaHora, roboPorId, type Conferido, type FonteRobo, type LinhaRobo, type VisitaRobo } from "./robos-ia";

export const DIAS_NA_TELA = 30;
const DIAS_GUARDADOS = 90;
const MAX_VISITAS = 10_000;
const DIA_MS = 24 * 3_600_000;
/** Tamanho das páginas de leitura: o Supabase devolve no máximo 1000 linhas por vez. */
const PAGINA = 1000;

/** Erro com texto que pode aparecer para quem enviou. */
export class ErroRobos extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/* ---------- Listas oficiais de IP (como um transient de 24h) ---------- */

const cache = new Map<string, { ate: number; lista: BlockList | null }>();

async function listaOficial(url: string): Promise<BlockList | null> {
  const guardada = cache.get(url);
  if (guardada && guardada.ate > Date.now()) return guardada.lista;
  let lista: BlockList | null = null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    const json = (await res.json()) as { prefixes?: Record<string, unknown>[] };
    const nova = new BlockList();
    let total = 0;
    for (const p of json.prefixes ?? []) {
      for (const [campo, tipo] of [["ipv4Prefix", "ipv4"], ["ipv6Prefix", "ipv6"]] as const) {
        const faixa = p[campo];
        if (typeof faixa !== "string") continue;
        const [rede, bits] = faixa.split("/");
        nova.addSubnet(rede, Number(bits ?? (tipo === "ipv4" ? 32 : 128)), tipo);
        total++;
      }
    }
    if (res.ok && total > 0) lista = nova;
  } catch {
    // Sem a lista, a visita entra como "não deu para conferir". Nunca como falsa.
  }
  // Falhou: tenta de novo em 5 minutos.
  cache.set(url, { ate: Date.now() + (lista ? DIA_MS : 300_000), lista });
  return lista;
}

async function conferidor(bots: Iterable<string>) {
  const listas = new Map<string, BlockList | null>();
  await Promise.all(
    [...new Set(bots)].map(async (id) => {
      const url = roboPorId(id)?.ips;
      listas.set(id, url ? await listaOficial(url) : null);
    })
  );
  return (bot: string, ip: string): Conferido => {
    const lista = listas.get(bot);
    const versao = isIP(ip);
    if (!lista || !versao) return "sem_lista";
    return lista.check(ip, versao === 4 ? "ipv4" : "ipv6") ? "sim" : "nao";
  };
}

/* ---------- Gravação ---------- */

function validar(bruto: unknown, agora: Date): VisitaRobo[] {
  if (!Array.isArray(bruto)) throw new ErroRobos("Formato inválido.", 400);
  if (bruto.length > MAX_VISITAS) throw new ErroRobos("Visitas demais em um envio só.", 413);
  const min = agora.getTime() - DIAS_GUARDADOS * DIA_MS;
  // Uma hora de folga: o relógio do servidor do site pode estar adiantado.
  const max = agora.getTime() + 3_600_000;
  return bruto.flatMap((item): VisitaRobo[] => {
    const v = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const quando = Date.parse(String(v.last_at));
    const hora = Date.parse(String(v.hour));
    const status = Number(v.status);
    const hits = Number(v.hits);
    if (typeof v.bot !== "string" || !roboPorId(v.bot) || typeof v.path !== "string") return [];
    if (!(hora >= min && hora <= max) || !(quando >= min && quando <= max)) return [];
    if (!Number.isInteger(status) || status < 100 || status > 599) return [];
    if (!Number.isInteger(hits) || hits < 1 || hits > 1_000_000) return [];
    return [
      {
        hour: inicioDaHora(new Date(hora)),
        bot: v.bot,
        path: v.path === ARQUIVOS ? ARQUIVOS : caminhoVisitado(v.path),
        status,
        ip: typeof v.ip === "string" ? v.ip.trim() : "",
        hits,
        last_at: new Date(quando).toISOString(),
      },
    ];
  });
}

const chaveDe = (l: LinhaRobo) => [Date.parse(l.hour), l.bot, l.path, l.status, l.source, l.verified].join("|");

function erroDoBanco(error: { code?: string; message: string }): Error {
  const semTabela = error.code === "PGRST205" || error.code === "42P01";
  return semTabela ? new ErroRobos("Falta rodar a migration 0020 no Supabase.", 503) : new Error(error.message);
}

const COLUNAS = "hour, bot, path, status, source, verified, hits, last_at";

/** Lê todas as linhas do período, página por página. */
export async function lerRobos(
  supabase: SupabaseClient,
  siteId: string,
  de: string,
  opcoes: { ate?: string; fonte?: FonteRobo } = {}
): Promise<LinhaRobo[]> {
  const linhas: LinhaRobo[] = [];
  for (let i = 0; ; i += PAGINA) {
    let q = supabase.from("ai_bot_visits").select(COLUNAS).eq("site_id", siteId).gte("hour", de);
    if (opcoes.ate) q = q.lte("hour", opcoes.ate);
    if (opcoes.fonte) q = q.eq("source", opcoes.fonte);
    // Ordem pela chave inteira: sem isso, uma linha pode repetir ou sumir entre as páginas.
    const { data, error } = await q
      .order("hour").order("bot").order("path").order("status").order("source").order("verified")
      .range(i, i + PAGINA - 1);
    if (error) throw erroDoBanco(error);
    linhas.push(...((data ?? []) as LinhaRobo[]));
    if (!data || data.length < PAGINA) return linhas;
  }
}

/**
 * Grava as visitas. Enviar a mesma hora de novo não soma: fica o maior total.
 * Assim dois CSVs que se cruzam, ou um envio repetido do conector, não contam em dobro.
 */
export async function gravarRobos(
  supabase: SupabaseClient,
  siteId: string,
  fonte: FonteRobo,
  bruto: unknown,
  agora: Date = new Date()
): Promise<number> {
  const visitas = validar(bruto, agora);
  if (visitas.length === 0) return 0;
  const conferir = await conferidor(visitas.map((v) => v.bot));

  const linhas = new Map<string, LinhaRobo>();
  for (const { ip, ...v } of visitas) {
    const linha: LinhaRobo = { ...v, source: fonte, verified: conferir(v.bot, ip) };
    const igual = linhas.get(chaveDe(linha));
    if (!igual) linhas.set(chaveDe(linha), linha);
    else {
      igual.hits += linha.hits;
      if (linha.last_at > igual.last_at) igual.last_at = linha.last_at;
    }
  }

  const horas = [...linhas.values()].map((l) => l.hour).sort();
  const antigas = await lerRobos(supabase, siteId, horas[0], { ate: horas[horas.length - 1], fonte });
  for (const a of antigas) {
    const nova = linhas.get(chaveDe(a));
    if (!nova) continue;
    nova.hits = Math.max(nova.hits, a.hits);
    if (Date.parse(a.last_at) > Date.parse(nova.last_at)) nova.last_at = a.last_at;
  }

  const prontas = [...linhas.values()].map((l) => ({ site_id: siteId, ...l }));
  for (let i = 0; i < prontas.length; i += PAGINA) {
    const { error } = await supabase
      .from("ai_bot_visits")
      .upsert(prontas.slice(i, i + PAGINA), { onConflict: "site_id,hour,bot,path,status,source,verified" });
    if (error) throw erroDoBanco(error);
  }

  const limite = new Date(agora.getTime() - DIAS_GUARDADOS * DIA_MS).toISOString();
  const { error } = await supabase.from("ai_bot_visits").delete().eq("site_id", siteId).lt("hour", limite);
  // A limpeza é só arrumação: falhar aqui não desfaz o que foi gravado.
  if (error) console.error("[robos-ia] limpeza", error.message);
  return [...linhas.values()].reduce((s, l) => s + l.hits, 0);
}
