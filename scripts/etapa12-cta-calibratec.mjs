// Etapa 12 — cadastra o CTA de cotação da Calibratec em sites.vertical_config.ctas.
// Idempotente: substitui o CTA de mesmo id e preserva as outras chaves (palette etc.).
// Uso: node scripts/etapa12-cta-calibratec.mjs
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
const env = Object.fromEntries(fs.readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>l.includes("=")&&!l.trim().startsWith("#")).map(l=>{const i=l.indexOf("=");return [l.slice(0,i).trim(),l.slice(i+1).trim().replace(/^"|"$/g,"")]}));
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
const SITE = "c1c1b50f-bb67-4ff8-98f3-1cba5b386c1d";

// Mesmo padrão do botão de WhatsApp da home (api.whatsapp.com/send com texto pronto).
const CTA = {
  id: "cotacao-whatsapp",
  label: "Cotação pelo WhatsApp (11 99779-3050)",
  url: "https://api.whatsapp.com/send?phone=5511997793050&text=" +
    encodeURIComponent("Olá! Gostaria de solicitar uma cotação de calibração."),
  copy: "Precisa calibrar seus instrumentos com rastreabilidade? Peça sua cotação pelo WhatsApp da Calibratec.",
};

const { data: site, error } = await sb.from("sites").select("vertical_config").eq("id", SITE).single();
if (error) throw error;
const cfg = site.vertical_config && typeof site.vertical_config === "object" ? site.vertical_config : {};
const ctas = (Array.isArray(cfg.ctas) ? cfg.ctas : []).filter((c) => c.id !== CTA.id);
const next = { ...cfg, ctas: [...ctas, CTA] };
const { error: upErr } = await sb.from("sites").update({ vertical_config: next }).eq("id", SITE);
if (upErr) throw upErr;
const { data: check } = await sb.from("sites").select("vertical_config").eq("id", SITE).single();
console.log("chaves:", Object.keys(check.vertical_config).join(", "));
console.log(JSON.stringify(check.vertical_config.ctas, null, 1));
