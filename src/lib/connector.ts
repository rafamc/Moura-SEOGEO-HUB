/**
 * Moura Conector (só servidor): chave de cada site e recebimento da lista de plugins e temas.
 *
 * Analogia WP: é um endpoint da REST API que só aceita um tipo de POST. A chave não abre
 * mais nada no Hub, e o Hub nunca manda comando de volta para o site.
 */
import { createHash, randomBytes } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeDomain } from "./bridge-ids";
import { gravarLeads, type RespostaConectorLeads } from "./leads-server";
import { gravarLeitura } from "./leitura-server";
import { ErroRobos, gravarRobos } from "./robos-ia-server";

export interface InventoryItem {
  type: "plugin" | "theme";
  /** Nome da pasta em wp-content/plugins ou wp-content/themes. */
  slug: string;
  name: string;
  /** null = o plugin não informa a versão, então não dá para comparar. */
  version: string | null;
  active: boolean;
}

export interface InventoryPayload {
  siteUrl: string;
  wpVersion: string | null;
  connectorVersion: string | null;
  items: InventoryItem[];
}

export interface ConnectorReply<T = { items: number }> {
  status: number;
  body: ({ ok: true } & T) | { error: string };
}

export const MAX_BODY_BYTES = 256 * 1024;
const MAX_ITEMS = 500;
/** Segura cliques repetidos em "Enviar agora" sem atrapalhar o uso normal. */
const MIN_INTERVAL_MS = 10_000;
const KEY_FORMAT = /^mhc_[A-Za-z0-9_-]{43}$/;

export const generateConnectorKey = () => `mhc_${randomBytes(32).toString("base64url")}`;
/** SHA-256 basta aqui: a chave é sorteada com 256 bits, não é uma senha que se adivinha. */
export const hashConnectorKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** Texto limpo e curto, ou null se vier vazio, longo demais ou com caracteres de controle. */
function cleanText(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const text = v.trim();
  return text && text.length <= max && !/[\u0000-\u001f\u007f]/.test(text) ? text : null;
}

/** Confere campo a campo. Lista incompleta é recusada inteira: guardá-la fecharia alertas por engano. */
export function parseInventory(raw: unknown): InventoryPayload | { error: string } {
  if (!raw || typeof raw !== "object") return { error: "Formato inválido." };
  const body = raw as Record<string, unknown>;
  const siteUrl = cleanText(body.site_url, 300);
  if (!siteUrl) return { error: "Falta o endereço do site." };
  if (!Array.isArray(body.items) || body.items.length === 0) return { error: "A lista veio vazia." };
  if (body.items.length > MAX_ITEMS) return { error: `A lista passa de ${MAX_ITEMS} itens.` };

  const items = new Map<string, InventoryItem>();
  for (const entry of body.items as unknown[]) {
    const item = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
    const slug = cleanText(item.slug, 200);
    const { type, active } = item;
    if ((type !== "plugin" && type !== "theme") || !slug || /[\\/]/.test(slug) || typeof active !== "boolean") {
      return { error: "A lista tem um item inválido." };
    }
    const version = cleanText(item.version, 60);
    // A mesma pasta pode ter dois plugins: só junta quando a versão também é igual.
    const key = `${type}/${slug}/${version ?? ""}`;
    const repeated = items.get(key);
    if (repeated) repeated.active ||= active;
    else items.set(key, { type, slug, name: cleanText(item.name, 200) ?? slug, version, active });
  }
  return {
    siteUrl,
    wpVersion: cleanText(body.wp_version, 60),
    connectorVersion: cleanText(body.connector_version, 30),
    items: [...items.values()],
  };
}

const reply = (status: number, error: string): { status: number; body: { error: string } } => ({ status, body: { error } });

/** Lê no máximo MAX_BODY_BYTES. null = passou do limite. */
async function readLimited(request: Request): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** Confere a chave do cabeçalho Authorization. Ela diz qual é o site; o corpo não escolhe. */
async function checkKey(request: Request, getSupabase: () => SupabaseClient) {
  const key = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  // Formato errado nem chega ao banco.
  if (!KEY_FORMAT.test(key)) return { denied: reply(401, "Chave inválida.") };

  const supabase = getSupabase();
  const { data: connector, error } = await supabase
    .from("site_connectors")
    .select("site_id, revoked_at, last_received_at")
    .eq("key_hash", hashConnectorKey(key))
    .maybeSingle();
  if (error) throw new Error(`Erro ao ler site_connectors (migration 0014 aplicada?): ${error.message}`);
  if (!connector || connector.revoked_at) return { denied: reply(401, "Chave inválida ou revogada. Gere outra no Hub.") };
  return { supabase, connector };
}

/** Cópia de teste (staging) leva a chave junto: não pode sobrescrever os dados do site real. */
async function isSameSite(supabase: SupabaseClient, siteId: string, siteUrl: string): Promise<boolean> {
  const { data: site, error } = await supabase.from("sites").select("domain").eq("id", siteId).maybeSingle();
  if (error || !site) throw new Error(`Erro ao ler o site do conector: ${error?.message ?? "não encontrado"}`);
  return normalizeDomain(siteUrl) === normalizeDomain(String(site.domain));
}
const WRONG_SITE = "Esta chave é de outro endereço. Gere uma chave para este site no Hub.";

/** Recebe a lista de um site. */
export async function receiveInventory(
  request: Request,
  getSupabase: () => SupabaseClient,
  now: Date = new Date()
): Promise<ConnectorReply> {
  const checked = await checkKey(request, getSupabase);
  if ("denied" in checked) return checked.denied!;
  const { supabase, connector } = checked;
  if (connector.last_received_at && now.getTime() - Date.parse(connector.last_received_at) < MIN_INTERVAL_MS) {
    return reply(429, "A lista acabou de ser enviada. Espere alguns segundos.");
  }

  const text = await readLimited(request);
  if (text === null) return reply(413, "A lista é grande demais.");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return reply(400, "Formato inválido.");
  }
  const payload = parseInventory(raw);
  if ("error" in payload) return reply(400, payload.error);

  if (!(await isSameSite(supabase, connector.site_id, payload.siteUrl))) return reply(409, WRONG_SITE);

  const receivedAt = now.toISOString();
  const { error: saveError } = await supabase.from("site_inventory").upsert(
    { site_id: connector.site_id, received_at: receivedAt, wp_version: payload.wpVersion, items: payload.items },
    { onConflict: "site_id" }
  );
  if (saveError) throw new Error(`Erro ao salvar a lista: ${saveError.message}`);
  const { error: stampError } = await supabase
    .from("site_connectors")
    .update({ last_received_at: receivedAt, connector_version: payload.connectorVersion })
    .eq("site_id", connector.site_id);
  if (stampError) throw new Error(`Erro ao registrar o envio: ${stampError.message}`);
  return { status: 200, body: { ok: true, items: payload.items.length } };
}

/** Confere a chave, o tamanho e o endereço do site; só então entrega o corpo para gravar. */
async function receiveBody<T extends object>(
  request: Request,
  getSupabase: () => SupabaseClient,
  save: (supabase: SupabaseClient, siteId: string, body: Record<string, unknown>) => Promise<T>
): Promise<ConnectorReply<T>> {
  const checked = await checkKey(request, getSupabase);
  if ("denied" in checked) return checked.denied!;
  const { supabase, connector } = checked;

  const text = await readLimited(request);
  if (text === null) return reply(413, "O envio é grande demais.");
  let body: Record<string, unknown> | null;
  try {
    body = JSON.parse(text);
  } catch {
    return reply(400, "Formato inválido.");
  }
  const siteUrl = cleanText(body?.site_url, 300);
  if (!body || !siteUrl) return reply(400, "Falta o endereço do site.");
  if (!(await isSameSite(supabase, connector.site_id, siteUrl))) return reply(409, WRONG_SITE);
  try {
    return { status: 200, body: { ok: true, ...(await save(supabase, connector.site_id, body)) } };
  } catch (err) {
    if (err instanceof ErroRobos) return reply(err.status, err.message);
    throw err;
  }
}

/** Visitas de robôs de IA contadas pelo plugin (1.1 em diante). */
export const receiveBots = (request: Request, getSupabase: () => SupabaseClient) =>
  receiveBody(request, getSupabase, async (supabase, siteId, body) => ({ items: await gravarRobos(supabase, siteId, "conector", body.visits) }));

/** Rolagem e cliques somados pelo plugin (1.3 em diante). */
export const receiveReading = (request: Request, getSupabase: () => SupabaseClient) =>
  receiveBody(request, getSupabase, async (supabase, siteId, body) => ({ items: await gravarLeitura(supabase, siteId, body.rows) }));

/** Leads do formulário (1.4 em diante). A resposta diz se o registro está ligado e o que já pode sair da fila. */
export const receiveLeads = (request: Request, getSupabase: () => SupabaseClient): Promise<ConnectorReply<RespostaConectorLeads>> =>
  receiveBody(request, getSupabase, (supabase, siteId, body) => gravarLeads(supabase, siteId, body.leads));
