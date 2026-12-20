import type { SupabaseClient } from "@supabase/supabase-js";
import { cleanPath } from "./url-normalizer";

interface WpTerm {
  id: number;
  name: string;
  slug: string;
}

interface WpPost {
  id: number;
  date: string;
  link: string;
  slug: string;
  status: string;
  title: { rendered: string };
  categories?: number[];
  tags?: number[];
}

/** Post types internos do WordPress que nunca fazem sentido sincronizar. */
const WP_INTERNAL_TYPES = new Set([
  "attachment",
  "nav_menu_item",
  "wp_block",
  "wp_template",
  "wp_template_part",
  "wp_navigation",
  "wp_global_styles",
  "wp_font_family",
  "wp_font_face",
  "revision",
  "customize_changeset",
  "oembed_cache",
  "user_request",
  // Tipos de infraestrutura de plugins/temas (Salient, WPBakery, WhatsApp): não são conteúdo.
  "salient_g_sections",
  "wpb_gutenberg_param",
  "whatsapp-accounts",
]);

export interface WpPostTypeInfo {
  /** Slug do post type (ex.: "post", "page", "servico"). */
  slug: string;
  /** Nome legível (ex.: "Serviços"). */
  name: string;
  /** Caminho na REST API: /wp-json/wp/v2/<restBase>. */
  restBase: string;
}

/**
 * Lê /wp-json/wp/v2/types — o equivalente a get_post_types() do WordPress —
 * e devolve só os tipos de conteúdo de verdade (sem menus, blocos, templates).
 */
export async function fetchWpPostTypes(wpRestUrl: string): Promise<WpPostTypeInfo[]> {
  const base = wpRestUrl.replace(/\/$/, "");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${base}/types`, {
      signal: controller.signal,
      headers: { "User-Agent": "MouraContentHub-WPSync/1.0" },
    });
    if (!res.ok) throw new Error(`WP REST retornou HTTP ${res.status} em ${base}/types`);
    const json = (await res.json()) as Record<
      string,
      { slug?: string; name?: string; rest_base?: string }
    >;
    return Object.entries(json)
      .filter(([slug]) => !WP_INTERNAL_TYPES.has(slug))
      .map(([key, t]) => ({
        slug: t.slug || key,
        name: decodeHtmlEntities(t.name || key),
        restBase: t.rest_base || t.slug || key,
      }));
  } finally {
    clearTimeout(timer);
  }
}

export interface WpSyncResult {
  syncedAt: string;
  postsFetched: number;
  postsUpserted: number;
  categoriesFound: number;
  tagsFound: number;
  outOfVocabPosts: number;
  outOfVocabCategories: string[];
  /** true quando o site não tem silos/vocabulário: a auditoria de categorias foi pulada. */
  vocabularyEmpty: boolean;
  /** Posts que já existiam no Hub e mudaram de silo nesta sincronização. */
  siloChanges: number;
  /** Itens sincronizados por post type (ex.: { post: 30, servico: 12 }). */
  countsByType: Record<string, number>;
  /** Post types escolhidos que a REST API recusou (ex.: CPT sem show_in_rest). */
  postTypeErrors: string[];
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8217;/g, "’")
    .replace(/&#8216;/g, "‘")
    .replace(/&#8220;/g, "“")
    .replace(/&#8221;/g, "”")
    .replace(/&#038;/g, "&")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]+>/g, "")
    .trim();
}

async function fetchAllPaginated<T>(baseUrl: string): Promise<T[]> {
  const results: T[] = [];
  let page = 1;
  while (page <= 10) {
    const sep = baseUrl.includes("?") ? "&" : "?";
    const url = `${baseUrl}${sep}per_page=100&page=${page}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "MouraContentHub-WPSync/1.0" },
      });
      if (res.status === 400 && page > 1) break;
      if (!res.ok) {
        throw new Error(`WP REST retornou HTTP ${res.status} em ${url}`);
      }
      const batch = (await res.json()) as T[];
      if (!Array.isArray(batch) || batch.length === 0) break;
      results.push(...batch);
      const totalPages = Number(res.headers.get("x-wp-totalpages") || "1");
      if (page >= totalPages) break;
      page++;
    } finally {
      clearTimeout(timer);
    }
  }
  return results;
}

export interface SiloRow {
  id: string;
  name: string;
  slug: string;
  /** 'trafego' | 'autoridade' (CHECK da tabela silos). */
  role: string;
}

/**
 * Desempate quando o post tem várias categorias que batem com silos do site.
 * Retorna um número: QUANTO MENOR, MAIS PRIORIDADE. O silo de menor número vence.
 *
 * Dados disponíveis em `silo`: name, slug, role ('trafego' | 'autoridade').
 * Exemplo Calibratec: Força/Pressão/Dimensional são role 'trafego';
 * Assistência Técnica e Manutenção Preventiva também são 'trafego', mas genéricos;
 * Calibração RBC, Acreditações SP etc. são 'autoridade'.
 */
export function siloPriority(silo: SiloRow): number {
  // Genéricos: servem a qualquer instrumento, então só vencem quando não há nada melhor.
  // Manutenção Preventiva fica à frente de Assistência Técnica por ser um pouco mais específica.
  const GENERICOS: Record<string, number> = {
    "manutencao-preventiva": 2,
    "assistencia-tecnica": 3,
  };
  if (silo.slug in GENERICOS) return GENERICOS[silo.slug];
  if (silo.role === "trafego") return 0; // grandeza específica: Força, Pressão, Dimensional...
  return 1; // autoridade: Calibração RBC, Acreditações SP, Treinamentos...
}

export function inferSiloId(catNames: string[], silos: SiloRow[]): string | null {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  // Junta TODOS os silos que batem exatamente com alguma categoria do post
  // e escolhe pelo siloPriority (antes vencia a 1ª categoria, que o WP manda em ordem alfabética).
  const matches = silos.filter((s) =>
    catNames.some((c) => norm(s.name) === norm(c) || norm(s.slug) === norm(c))
  );
  if (matches.length > 0) {
    // sort estável: em empate, mantém a ordem dos silos vinda do banco
    return [...matches].sort((a, b) => siloPriority(a) - siloPriority(b))[0].id;
  }

  const joined = norm(catNames.join(" "));
  const bySlug = (slug: string) => silos.find((s) => s.slug === slug)?.id ?? null;

  if (joined.includes("preco") || joined.includes("orcamento")) return bySlug("preco");
  if (joined.includes("local")) return bySlug("local");
  if (joined.includes("seo") || joined.includes("google")) return bySlug("seo-e-google");
  if (
    joined.includes("manutencao") ||
    joined.includes("seguranca") ||
    joined.includes("performance") ||
    joined.includes("otimizacao")
  ) {
    return bySlug("manutencao");
  }
  if (joined.includes("negocio") || joined.includes("ux")) return bySlug("negocios-e-ux");
  if (joined.includes("autoridade")) return bySlug("autoridade");
  if (
    joined.includes("criacao") ||
    joined.includes("web design") ||
    joined.includes("dev web") ||
    joined.includes("wp")
  ) {
    return bySlug("criacao-de-sites");
  }
  return null;
}

export async function syncWordPressSite(
  supabase: SupabaseClient,
  siteId: string,
  options: { reassignSilos?: boolean } = {}
): Promise<WpSyncResult> {
  const { data: site, error: siteErr } = await supabase
    .from("sites")
    .select("id, wp_rest_url, sync_post_types")
    .eq("id", siteId)
    .maybeSingle();

  if (siteErr || !site || !site.wp_rest_url) {
    throw new Error("URL da WordPress REST API não configurada para este site.");
  }

  const base = String(site.wp_rest_url).replace(/\/$/, "");

  // Quais post types este site sincroniza (padrão: só "post"). "post" sempre entra.
  const chosen = Array.isArray(site.sync_post_types)
    ? (site.sync_post_types as unknown[]).filter((t): t is string => typeof t === "string")
    : [];
  const typeSlugs = Array.from(new Set(["post", ...chosen]));

  // slug do tipo -> caminho na REST (o "rest_base" do WordPress). Se /types falhar, cai nos padrões.
  const restBaseBySlug = new Map<string, string>([
    ["post", "posts"],
    ["page", "pages"],
  ]);
  if (typeSlugs.some((s) => s !== "post" && s !== "page")) {
    try {
      for (const t of await fetchWpPostTypes(base)) restBaseBySlug.set(t.slug, t.restBase);
    } catch {
      /* segue com os padrões; tipos desconhecidos usam o próprio slug como rest_base */
    }
  }

  const postTypeErrors: string[] = [];
  const wpPosts: Array<WpPost & { _type: string }> = [];
  for (const typeSlug of typeSlugs) {
    const restBase = restBaseBySlug.get(typeSlug) || typeSlug;
    try {
      const items = await fetchAllPaginated<WpPost>(
        `${base}/${restBase}?_fields=id,date,link,slug,status,title,categories,tags`
      );
      for (const item of items) wpPosts.push({ ...item, _type: typeSlug });
    } catch (err) {
      // "post" é obrigatório: se ele falha, a sync inteira falha. Outros tipos só viram aviso.
      if (typeSlug === "post") throw err;
      postTypeErrors.push(`${typeSlug}: ${err instanceof Error ? err.message : "erro desconhecido"}`);
    }
  }

  const [wpCategories, wpTags] = await Promise.all([
    fetchAllPaginated<WpTerm>(`${base}/categories?_fields=id,name,slug`),
    fetchAllPaginated<WpTerm>(`${base}/tags?_fields=id,name,slug`),
  ]);

  const catMap = new Map(wpCategories.map((c) => [c.id, decodeHtmlEntities(c.name)]));
  const tagMap = new Map(wpTags.map((t) => [t.id, decodeHtmlEntities(t.name)]));

  const [silosRes, controlledRes, existingPostsRes] = await Promise.all([
    supabase.from("silos").select("id, name, slug, role").eq("site_id", siteId),
    supabase
      .from("controlled_taxonomy")
      .select("name, slug")
      .eq("site_id", siteId)
      .eq("type", "category"),
    supabase.from("posts").select("slug, silo_id").eq("site_id", siteId),
  ]);

  const silos = (silosRes.data || []) as SiloRow[];
  const controlledRows = (controlledRes.data || []) as Array<{ name: string; slug: string }>;
  const existingSiloBySlug = new Map<string, string | null>(
    ((existingPostsRes.data || []) as Array<{ slug: string; silo_id: string | null }>).map((p) => [
      p.slug,
      p.silo_id,
    ])
  );

  // Vocabulário controlado = silos do PRÓPRIO site (nome e slug) + linhas extras de
  // controlled_taxonomy desse site. Nunca usa o vocabulário de outro site.
  const controlledSet = new Set(
    [
      ...silos.flatMap((s) => [s.name, s.slug]),
      ...controlledRows.flatMap((r) => [r.name, r.slug]),
    ]
      .filter(Boolean)
      .map((n) =>
        n
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
      )
  );
  // Site sem silo cadastrado: não há régua para comparar, então nada é marcado "fora do vocabulário".
  const vocabularyEmpty = controlledSet.size === 0;
  // Categoria padrão do WordPress (id 1): é resíduo do editor, não decisão editorial,
  // então nunca conta como "fora do vocabulário". Ela continua salva em wp_categories.
  const WP_DEFAULT_CATEGORIES = new Set(["sem categoria", "uncategorized", "sin categoria"]);

  const outOfVocabCats = new Set<string>();
  let outOfVocabPosts = 0;
  let siloChanges = 0;
  const nowIso = new Date().toISOString();

  const upsertRows: Array<Record<string, unknown>> = [];
  const seenSlugs = new Set<string>();

  for (const p of wpPosts) {
    const normalizedSlug = cleanPath(p.link || `/blog/${p.slug}/`);
    if (seenSlugs.has(normalizedSlug)) continue;
    seenSlugs.add(normalizedSlug);

    const title = decodeHtmlEntities(p.title?.rendered || p.slug);
    const publishedAt = (p.date || "").slice(0, 10) || nowIso.slice(0, 10);
    const cats = (p.categories || [])
      .map((id) => catMap.get(id))
      .filter((v): v is string => Boolean(v));
    const tags = (p.tags || [])
      .map((id) => tagMap.get(id))
      .filter((v): v is string => Boolean(v));

    // Vocabulário e silos de blog só valem para "post"; páginas/serviços não entram nessa régua.
    const isBlogPost = p._type === "post";
    let isOutOfVocab = false;
    for (const c of vocabularyEmpty || !isBlogPost ? [] : cats) {
      const nc = c
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      if (WP_DEFAULT_CATEGORIES.has(nc)) continue;
      if (!controlledSet.has(nc)) {
        isOutOfVocab = true;
        outOfVocabCats.add(c);
      }
    }
    if (isOutOfVocab) outOfVocabPosts++;

    const inferredSilo = isBlogPost ? inferSiloId(cats, silos) : null;
    // Padrão: preserva o silo já gravado (pode ter sido ajustado à mão no Hub).
    // Com reassignSilos, a regra de categorias manda — mas só se ela achar um silo.
    const currentSilo = existingSiloBySlug.get(normalizedSlug) ?? null;
    const preservedSilo = options.reassignSilos
      ? inferredSilo ?? currentSilo
      : currentSilo ?? inferredSilo;
    if (preservedSilo !== currentSilo && existingSiloBySlug.has(normalizedSlug)) siloChanges++;

    upsertRows.push({
      site_id: siteId,
      wp_id: p.id,
      post_type: p._type,
      title,
      slug: normalizedSlug,
      published_at: publishedAt,
      silo_id: preservedSilo,
      wp_categories: cats,
      wp_tags: tags,
      out_of_vocab: isOutOfVocab,
      status: p.status === "publish" ? "published" : p.status,
      synced_at: nowIso,
    });
  }

  if (upsertRows.length > 0) {
    const { error: upsertErr } = await supabase
      .from("posts")
      .upsert(upsertRows, { onConflict: "site_id,slug" });

    if (upsertErr) {
      throw new Error(`Erro ao salvar posts sincronizados: ${upsertErr.message}`);
    }
  }

  const countsByType: Record<string, number> = {};
  for (const row of upsertRows) {
    const t = String(row.post_type);
    countsByType[t] = (countsByType[t] ?? 0) + 1;
  }

  return {
    countsByType,
    postTypeErrors,
    syncedAt: nowIso,
    postsFetched: wpPosts.length,
    postsUpserted: upsertRows.length,
    categoriesFound: wpCategories.length,
    tagsFound: wpTags.length,
    outOfVocabPosts,
    outOfVocabCategories: Array.from(outOfVocabCats).sort(),
    vocabularyEmpty,
    siloChanges,
  };
}
