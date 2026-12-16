// Etapa 9 — dados iniciais de CTAs e silos por site (idempotente: pode rodar de novo sem duplicar).
// Uso: node scripts/etapa9-dados-iniciais.mjs
//  - rafaelmoura.net: 3 CTAs atuais em vertical_config.ctas (só se ainda não houver CTA)
//                     + 7 silos de src/lib/seed-data.ts (SEED_SILOS) que nunca foram gravados no banco
//  - Aline e Calibratec: vertical_config.ctas = [] (Rafael preenche pelo Hub)
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
    })
);
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

const RAFAEL = "a5b45490-a4b1-4435-8308-ae44b019d2ec";
const ALINE = "fa770846-5145-431e-a22a-efb3624a8224";
const CALIBRATEC = "c1c1b50f-bb67-4ff8-98f3-1cba5b386c1d";

const RAFAEL_CTAS = [
  {
    id: "diagnostico",
    label: "Diagnóstico de Site Grátis (/diagnostico-de-site-gratis/)",
    url: "https://rafaelmoura.net/diagnostico-de-site-gratis/",
    copy: "Antes de investir em layout ou tráfego, rode seu domínio no Diagnóstico de Site Grátis em rafaelmoura.net/diagnostico-de-site-gratis/ (sem pedir e-mail).",
  },
  {
    id: "whatsapp",
    label: "WhatsApp direto (+55 35 99118-7710)",
    url: "https://wa.me/5535991187710",
    copy: "Se você quiser olhar o seu site comigo em 30 minutos para identificar o que está travando resultado, me chama no WhatsApp.",
  },
  {
    id: "orcamento",
    label: "Formulário de Orçamento (/contato/orcamento/)",
    url: "https://rafaelmoura.net/contato/orcamento/",
    copy: "Quer um orçamento direto ao ponto, com escopo claro e sem surpresa? Preencha o formulário em rafaelmoura.net/contato/orcamento/.",
  },
];

// Cópia de SEED_SILOS (src/lib/seed-data.ts)
const RAFAEL_SILOS = [
  { name: "Preço", slug: "preco", role: "trafego", hub_url: "/como-posso-te-ajudar/", schema_rule: "FAQPage permitido", description: "Consultas de orçamento, faixas de preço e decisão de investimento." },
  { name: "Criação de Sites", slug: "criacao-de-sites", role: "trafego", hub_url: "/como-posso-te-ajudar/", schema_rule: "BlogPosting padrão (sem FAQPage)", description: "Fundo e meio de funil sobre projetos sob medida, briefing, plataformas e conversão." },
  { name: "SEO & Google", slug: "seo-e-google", role: "trafego", hub_url: "/como-posso-te-ajudar/google-business-profile/", schema_rule: "BlogPosting padrão (sem FAQPage)", description: "Visibilidade orgânica, Google Maps, avaliações e fundamentos de SEO." },
  { name: "Manutenção", slug: "manutencao", role: "trafego", hub_url: "/manutencao-wordpress/", schema_rule: "BlogPosting padrão (sem FAQPage)", description: "Planos de cuidado, backup, segurança, remoção de malware e velocidade WordPress." },
  { name: "Local", slug: "local", role: "trafego", hub_url: "/web-designer-sul-de-minas-gerais/", schema_rule: "BlogPosting padrão (sem FAQPage)", description: "Páginas e artigos regionais para Sul de Minas (Varginha, Itajubá, Pouso Alegre) e Florianópolis." },
  { name: "Negócios & UX", slug: "negocios-e-ux", role: "autoridade", hub_url: "/eu-faco-sites/", schema_rule: "BlogPosting padrão (sem FAQPage)", description: "Arquitetura da informação, usabilidade, microcopy e conversão consultiva." },
  { name: "Autoridade", slug: "autoridade", role: "autoridade", hub_url: "/eu-faco-sites/", schema_rule: "BlogPosting padrão (sem FAQPage)", description: "Bastidores reais, cases, diagnóstico sênior e posicionamento de 25 anos de mercado." },
];

async function setCtasIfMissing(siteId, ctas) {
  const { data, error } = await sb.from("sites").select("slug, vertical_config").eq("id", siteId).single();
  if (error) throw error;
  const vc = data.vertical_config && typeof data.vertical_config === "object" ? data.vertical_config : {};
  if (Array.isArray(vc.ctas)) {
    console.log(`${data.slug}: ctas já existe (${vc.ctas.length}) — mantido`);
    return;
  }
  const { error: upErr } = await sb.from("sites").update({ vertical_config: { ...vc, ctas } }).eq("id", siteId);
  if (upErr) throw upErr;
  console.log(`${data.slug}: ctas gravado (${ctas.length})`);
}

await setCtasIfMissing(RAFAEL, RAFAEL_CTAS);
await setCtasIfMissing(ALINE, []);
await setCtasIfMissing(CALIBRATEC, []);

const { data: have } = await sb.from("silos").select("slug").eq("site_id", RAFAEL);
const haveSet = new Set((have ?? []).map((s) => s.slug));
const missing = RAFAEL_SILOS.filter((s) => !haveSet.has(s.slug)).map((s) => ({ ...s, site_id: RAFAEL }));
if (missing.length > 0) {
  const { data: ins, error } = await sb.from("silos").insert(missing).select("id, name, slug");
  if (error) throw error;
  const { error: taxErr } = await sb.from("controlled_taxonomy").upsert(
    ins.map((s) => ({ site_id: RAFAEL, type: "category", name: s.name, slug: s.slug, silo_id: s.id })),
    { onConflict: "site_id,type,slug" }
  );
  if (taxErr) throw taxErr;
  console.log(`rafaelmoura.net: ${ins.length} silos + vocabulário criados`);
} else {
  console.log("rafaelmoura.net: silos já existem — mantidos");
}
