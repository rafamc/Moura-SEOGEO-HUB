// Etapa 12 — roda o Sincronizar WP de um site COM reatribuição de silos.
// Lê o WordPress (só GET na REST API) e grava em posts no Supabase do Hub. Não escreve no WP.
// Uso: node scripts/etapa12-sync-reatribuir.mjs [siteId]   (padrão: Calibratec)
import { registerHooks } from "node:module";
import fs from "fs";
import { createClient } from "@supabase/supabase-js";

registerHooks({
  resolve(spec, ctx, next) {
    try { return next(spec, ctx); } catch (e) {
      if (spec.startsWith(".") && !/\.\w+$/.test(spec)) return next(spec + ".ts", ctx);
      throw e;
    }
  },
});
const { syncWordPressSite } = await import("../src/lib/wp-sync.ts");

const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8").split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
const siteId = process.argv[2] || "c1c1b50f-bb67-4ff8-98f3-1cba5b386c1d";
const r = await syncWordPressSite(sb, siteId, { reassignSilos: true });
console.log(JSON.stringify(r, null, 1));
