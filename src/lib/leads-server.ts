/**
 * Leads que chegam pelo formulário do site (só servidor): confere o que o Moura Conector enviou e grava.
 * Nunca escrever nome, telefone, e-mail ou mensagem em log: do erro do banco sai só o código.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { ehSiteDeSaude, type ModoLeads } from "./leads";
import { ErroRobos } from "./robos-ia-server";

const MAX_POR_ENVIO = 10;
/** Teto por site: se a chave vazar, ninguém enche o banco. O que passar espera na fila do WordPress. */
const MAX_POR_DIA = 500;
const DIA_MS = 24 * 3_600_000;
/** A fila do WordPress guarda por 30 dias; um dia de folga. */
const MAX_IDADE_MS = 31 * DIA_MS;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export interface RespostaConectorLeads {
  /** false = o plugin apaga a fila. Só vem false quando o ajuste foi lido e está mesmo desligado. */
  ligado: boolean;
  modo: ModoLeads;
  /** Já estão no Hub, agora ou de um envio anterior: podem sair da fila. */
  recebidos: string[];
  recusados: string[];
}

/** Corta no limite do banco em vez de recusar: um texto longo demais não pode custar o contato. */
function texto(v: unknown, max: number, linhas = false): string | null {
  if (typeof v !== "string") return null;
  const limpo = v
    .replace(/\r\n?/g, "\n")
    // Caractere de controle e emoji partido ao meio: o Postgres recusa.
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]|\p{Surrogate}/gu, "");
  const final = (linhas ? limpo : limpo.replace(/\s+/g, " ")).trim();
  return [...final].slice(0, max).join("").trim() || null;
}

/** Só o caminho: o que vem depois do "?" pode ter dado pessoal. */
function caminho(v: unknown): string | null {
  const p = texto(v, 2000)?.split(/[?#]/)[0] ?? "";
  return p.startsWith("/") ? p.slice(0, 300) : null;
}

function quando(v: unknown, agora: Date): string {
  const t = typeof v === "string" ? Date.parse(v) : NaN;
  const ok = t <= agora.getTime() && t >= agora.getTime() - MAX_IDADE_MS;
  return (ok ? new Date(t) : agora).toISOString();
}

function lerLead(l: Record<string, unknown>, modo: ModoLeads, agora: Date) {
  const phone = texto(l.phone, 60);
  const email = texto(l.email, 254);
  if (!phone && !email) return null;
  const completo = modo === "completo";
  return {
    source: "formulario",
    name: texto(l.name, 200) ?? "Sem nome",
    phone,
    email,
    company: completo ? texto(l.company, 200) : null,
    message: completo ? texto(l.message, 4000, true) : null,
    page_path: completo ? caminho(l.page) : null,
    mail_failed: l.mail_failed === true,
    arrived_at: quando(l.arrived_at, agora),
  };
}

function erroDoBanco(acao: string, error: { code?: string }): Error {
  const falta = ["PGRST205", "42P01"].includes(error.code ?? "");
  return falta ? new ErroRobos("Falta rodar a migration 0022 no Supabase.", 503) : new Error(`${acao} (código ${error.code || "desconhecido"})`);
}

export type ResultadoLimpeza = { estado: "ok"; apagados: number } | { estado: "sem_migration" } | { estado: "erro"; codigo: string };

/**
 * Apaga os dados pessoais dos contatos parados há 12 meses, em todos os sites, ligados ou não.
 * Nunca lança erro e desiste em 20 s: o vigia diário roda logo depois e não pode depender disto.
 */
export async function limparLeadsAntigos(admin: SupabaseClient): Promise<ResultadoLimpeza> {
  try {
    const { data, error } = await admin.rpc("limpar_leads_antigos").abortSignal(AbortSignal.timeout(20_000));
    if (!error && typeof data === "number") {
      console.log(`[leads] limpeza de 12 meses: ${data}`);
      return { estado: "ok", apagados: data };
    }
    if (error && ["PGRST202", "42883"].includes(error.code)) {
      console.warn("[leads] limpeza de 12 meses: falta a migration 0022");
      return { estado: "sem_migration" };
    }
    const codigo = error?.code || "desconhecido";
    console.error(`[leads] limpeza de 12 meses falhou (código ${codigo})`);
    return { estado: "erro", codigo };
  } catch {
    console.error("[leads] limpeza de 12 meses falhou (código excecao)");
    return { estado: "erro", codigo: "excecao" };
  }
}

/** Lista vazia = o plugin só quer saber se está ligado e qual é o modo. */
export async function gravarLeads(supabase: SupabaseClient, siteId: string, bruto: unknown, agora: Date = new Date()): Promise<RespostaConectorLeads> {
  if (!Array.isArray(bruto)) throw new ErroRobos("Formato inválido.", 400);
  if (bruto.length > MAX_POR_ENVIO) throw new ErroRobos("Leads demais em um envio só.", 413);

  const [ajuste, site] = await Promise.all([
    supabase.from("lead_settings").select("enabled, mode").eq("site_id", siteId).maybeSingle(),
    supabase.from("sites").select("business_vertical").eq("id", siteId).maybeSingle(),
  ]);
  if (ajuste.error) throw erroDoBanco("ler lead_settings", ajuste.error);
  if (site.error || !site.data) throw erroDoBanco("ler sites", site.error ?? {});
  const modo: ModoLeads = ajuste.data?.mode === "completo" && !ehSiteDeSaude(site.data.business_vertical) ? "completo" : "minimo";
  if (ajuste.data?.enabled !== true) return { ligado: false, modo: "minimo", recebidos: [], recusados: [] };

  const linhas = new Map<string, ReturnType<typeof lerLead>>();
  for (const item of bruto as unknown[]) {
    const l = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const id = typeof l.id === "string" ? l.id.toLowerCase() : "";
    if (!UUID.test(id)) throw new ErroRobos("Lead sem código válido.", 400);
    if (!linhas.has(id)) linhas.set(id, lerLead(l, modo, agora));
  }
  const novos = [...linhas].flatMap(([id, lead]) => (lead ? [{ ...lead, site_id: siteId, external_id: id }] : []));

  if (novos.length > 0) {
    // updated_at é escrito pelo banco: a data que o site informa não serve para contar o teto.
    const { count, error: erroConta } = await supabase
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("site_id", siteId)
      .eq("source", "formulario")
      // A limpeza dos 12 meses também mexe em updated_at: contato antigo não pode gastar o teto do dia.
      .is("anonymized_at", null)
      .gte("updated_at", new Date(agora.getTime() - DIA_MS).toISOString());
    if (erroConta || count === null) throw erroDoBanco("contar leads", erroConta ?? {});
    if (count + novos.length > MAX_POR_DIA) throw new ErroRobos("Leads demais neste site em um dia. O resto fica para depois.", 429);

    // ignoreDuplicates = ON CONFLICT DO NOTHING: reenviar não muda a etapa nem os dados de quem já está aqui.
    const { error } = await supabase.from("leads").upsert(novos, { onConflict: "site_id,external_id", ignoreDuplicates: true });
    if (error) throw erroDoBanco("gravar leads", error);
  }
  return {
    ligado: true,
    modo,
    recebidos: novos.map((l) => l.external_id),
    recusados: [...linhas].flatMap(([id, lead]) => (lead ? [] : [id])),
  };
}
