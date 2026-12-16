// Etapa 12 — simula a regra de silo (inferSiloId + siloPriority) nos posts já gravados.
// SOMENTE LEITURA: não grava no Supabase nem toca no WordPress.
// Uso: node scripts/etapa12-simular-silos.mjs [siteId]   (padrão: Calibratec)
import { registerHooks } from "node:module";
import fs from "fs";
import { createClient } from "@supabase/supabase-js";

// Deixa o Node importar "./url-normalizer" (sem extensão) como .ts, igual o Next faz.
registerHooks({
  resolve(spec, ctx, next) {
    try { return next(spec, ctx); } catch (e) {
      if (spec.startsWith(".") && !/\.\w+$/.test(spec)) return next(spec + ".ts", ctx);
      throw e;
    }
  },
});
const { inferSiloId, siloPriority } = await import("../src/lib/wp-sync.ts");

const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8").split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
const siteId = process.argv[2] || "c1c1b50f-bb67-4ff8-98f3-1cba5b386c1d";

const { data: silos } = await sb.from("silos").select("id, name, slug, role").eq("site_id", siteId);
const { data: posts } = await sb.from("posts").select("slug, silo_id, wp_categories").eq("site_id", siteId);
const byId = new Map(silos.map((s) => [s.id, s]));
const label = (id) => (byId.get(id) ? byId.get(id).name : "(sem silo)");

console.log("Prioridades:", silos.map((s) => `${s.slug}=${siloPriority(s)}`).join("  "), "\n");
const antes = new Map(), depois = new Map();
let mudam = 0;
for (const p of posts) {
  const novo = inferSiloId(p.wp_categories || [], silos) ?? p.silo_id; // mesma regra do reassignSilos
  antes.set(label(p.silo_id), (antes.get(label(p.silo_id)) || 0) + 1);
  depois.set(label(novo), (depois.get(label(novo)) || 0) + 1);
  const seta = novo !== p.silo_id ? "→" : "=";
  if (novo !== p.silo_id) mudam++;
  console.log(`${label(p.silo_id).padEnd(22)} ${seta} ${label(novo).padEnd(22)} ${p.slug}`);
}
const tab = (m) => [...m].sort((a, b) => b[1] - a[1]).map(([k, v]) => `  ${String(v).padStart(3)}  ${k}`).join("\n");
console.log(`\nANTES:\n${tab(antes)}\n\nDEPOIS:\n${tab(depois)}\n\n${mudam} de ${posts.length} posts mudariam de silo.`);
