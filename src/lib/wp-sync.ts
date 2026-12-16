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
  categories: number[];
  tags: number[];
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

function inferSiloId(
  catNames: string[],
  silos: Array<{ id: string; name: string; slug: string }>
): string | null {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  for (const c of catNames) {
    const nc = norm(c);
    const exact = silos.find((s) => norm(s.name) === nc || norm(s.slug) === nc);
    if (exact) return exact.id;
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
  siteId: string
): Promise<WpSyncResult> {
  const { data: site, error: siteErr } = await supabase
    .from("sites")
    .select("id, wp_rest_url")
    .eq("id", siteId)
    .maybeSingle();

  if (siteErr || !site || !site.wp_rest_url) {
    throw new Error("URL da WordPress REST API não configurada para este site.");
  }

  const base = String(site.wp_rest_url).replace(/\/$/, "");
  const [wpPosts, wpCategories, wpTags] = await Promise.all([
    fetchAllPaginated<WpPost>(`${base}/posts?_fields=id,date,link,slug,status,title,categories,tags`),
    fetchAllPaginated<WpTerm>(`${base}/categories?_fields=id,name,slug`),
    fetchAllPaginated<WpTerm>(`${base}/tags?_fields=id,name,slug`),
  ]);

  const catMap = new Map(wpCategories.map((c) => [c.id, decodeHtmlEntities(c.name)]));
  const tagMap = new Map(wpTags.map((t) => [t.id, decodeHtmlEntities(t.name)]));

  const [silosRes, controlledRes, existingPostsRes] = await Promise.all([
    supabase.from("silos").select("id, name, slug").eq("site_id", siteId),
    supabase
      .from("controlled_taxonomy")
      .select("name, slug")
      .eq("site_id", siteId)
      .eq("type", "category"),
    supabase.from("posts").select("slug, silo_id").eq("site_id", siteId),
  ]);

  const silos = (silosRes.data || []) as Array<{ id: string; name: string; slug: string }>;
  const controlledRows = (controlledRes.data || []) as Array<{ name: string; slug: string }>;
  const existingSiloBySlug = new Map<string, string | null>(
    ((existingPostsRes.data || []) as Array<{ slug: string; silo_id: string | null }>).map((p) => [
      p.slug,
      p.silo_id,
    ])
  );

  // Vocabul\u00e1rio controlado = silos do PR\u00d3PRIO site (nome e slug) + linhas extras de
  // controlled_taxonomy desse site. Nunca usa o vocabul\u00e1rio de outro site.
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
  // Site sem silo cadastrado: n\u00e3o h\u00e1 r\u00e9gua para comparar, ent\u00e3o nada \u00e9 marcado "fora do vocabul\u00e1rio".
  const vocabularyEmpty = controlledSet.size === 0;
  // Categoria padrão do WordPress (id 1): é resíduo do editor, não decisão editorial,
  // então nunca conta como "fora do vocabulário". Ela continua salva em wp_categories.
  const WP_DEFAULT_CATEGORIES = new Set(["sem categoria", "uncategorized", "sin categoria"]);

  const outOfVocabCats = new Set<string>();
  let outOfVocabPosts = 0;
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

    let isOutOfVocab = false;
    for (const c of vocabularyEmpty ? [] : cats) {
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

    const inferredSilo = inferSiloId(cats, silos);
    const preservedSilo = existingSiloBySlug.get(normalizedSlug) ?? inferredSilo;

    upsertRows.push({
      site_id: siteId,
      wp_id: p.id,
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

  return {
    syncedAt: nowIso,
    postsFetched: wpPosts.length,
    postsUpserted: upsertRows.length,
    categoriesFound: wpCategories.length,
    tagsFound: wpTags.length,
    outOfVocabPosts,
    outOfVocabCategories: Array.from(outOfVocabCats).sort(),
    vocabularyEmpty,
  };
}
