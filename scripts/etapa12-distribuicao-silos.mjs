// Etapa 12 — mostra a distribuição de posts por silo de um site (somente leitura).
// Uso: node scripts/etapa12-distribuicao-silos.mjs [siteId]   (padrão: Calibratec)
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8").split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
const siteId = process.argv[2] || "c1c1b50f-bb67-4ff8-98f3-1cba5b386c1d";

const { data: silos } = await sb.from("silos").select("id, name, slug, role").eq("site_id", siteId);
const { data: posts } = await sb.from("posts").select("slug, silo_id, wp_categories").eq("site_id", siteId);
const byId = new Map((silos || []).map((s) => [s.id, s]));
const count = new Map();
for (const p of posts || []) {
  const s = byId.get(p.silo_id);
  const k = s ? `${s.name} [${s.role}]` : "(sem silo)";
  count.set(k, (count.get(k) || 0) + 1);
}
console.log(`Silos cadastrados (${(silos || []).length}):`);
for (const s of silos || []) console.log(`  - ${s.name} (${s.slug}) [${s.role}]`);
console.log(`\nDistribuição de ${(posts || []).length} posts:`);
for (const [k, v] of [...count].sort((a, b) => b[1] - a[1])) console.log(`  ${String(v).padStart(3)}  ${k}`);
if (process.argv.includes("--multi")) {
  console.log("\nPosts com 2+ categorias:");
  for (const p of posts || []) if ((p.wp_categories || []).length > 1)
    console.log(`  ${byId.get(p.silo_id)?.slug ?? "-"}  <=  ${p.wp_categories.join(" | ")}  ${p.slug}`);
}
