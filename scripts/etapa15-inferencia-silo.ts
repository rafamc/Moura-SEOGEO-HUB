/**
 * Etapa 15 — casos de teste da inferência de silo do Gerador.
 * Rodar: npx tsx scripts/etapa15-inferencia-silo.ts
 *
 * Silos de Mídia e Diretório = silos padrão das verticais (commit 012bd61).
 * Aline: só os 2 silos citados no piloto (Etapa 14); descrição de Ansiedade desconhecida.
 * "esperado: null" = nenhum silo deve ser sugerido (fica "Selecionar silo...").
 */
import type { SiloRecord } from "../src/lib/types";
import { guessSiloFromText } from "../src/lib/verticals/content-template";
import { midiaEditorialVertical } from "../src/lib/verticals/midia-editorial";
import { diretorioMarketplaceVertical } from "../src/lib/verticals/diretorio-marketplace";

type SiloSeed = Pick<SiloRecord, "name" | "slug" | "description">;

function asRecords(seeds: SiloSeed[]): SiloRecord[] {
  return seeds.map((s, i) => ({
    id: String(i + 1),
    site_id: "teste",
    role: "trafego",
    hub_url: "/",
    schema_rule: null,
    ...s,
  }));
}

const aline = asRecords([
  { name: "Ansiedade", slug: "ansiedade", description: null },
  { name: "Transformação", slug: "transformacao", description: "Mudança de padrões, recomeços." },
]);
const midia = asRecords(midiaEditorialVertical.defaultSilos);
const diretorio = asRecords(diretorioMarketplaceVertical.defaultSilos);

const cases: Array<[string, SiloRecord[], string, string | null]> = [
  // [site, silos, tema digitado, silo esperado]
  ["Aline", aline, "Por que mudar dói: como atravessar as fases de uma transformação pessoal", "Transformação"],
  ["Aline", aline, "Recomeçar depois da separação", "Transformação"],
  ["Aline", aline, "Crise de ansiedade no trabalho: o que fazer", "Ansiedade"],
  ["Aline", aline, "Quanto custa uma sessão de terapia online", null],
  ["Mídia", midia, "Notícia: prefeitura anuncia novo plano de mobilidade", "Notícias do Dia"],
  ["Mídia", midia, "Análise: o que o resultado da eleição diz sobre 2027", "Análises & Opinião"],
  ["Mídia", midia, "Guia: como funciona o imposto de renda 2027", "Guias & Explicadores"],
  ["Mídia", midia, "Vídeo: entrevista completa com o secretário", "Vídeos"],
  // Limite conhecido: nenhuma palavra do tema está no nome/descrição de Guias
  // ("o que é" é curto demais). Sem sinal → null, e a pessoa escolhe o silo.
  ["Mídia", midia, "O que é inflação e como ela afeta o seu salário", null],
  ["Diretório", diretorio, "Engenheiro civil em Florianópolis", "Categorias & Cidades"],
  ["Diretório", diretorio, "Quanto custa contratar um eletricista", "Guias para Contratantes"],
  ["Diretório", diretorio, "Como aparecer melhor no diretório: planos para profissionais", "Para Profissionais"],
  ["Diretório", diretorio, "Perfil completo: o que colocar na sua página", "Perfis"],
];

let ok = 0;
for (const [site, silos, tema, expected] of cases) {
  const got = guessSiloFromText(tema, silos)?.name ?? null;
  const pass = got === expected;
  if (pass) ok++;
  console.log(`${pass ? "✔" : "✘"} [${site}] "${tema}" → ${got ?? "null"}${pass ? "" : `  (esperado: ${expected ?? "null"})`}`);
}
console.log(`\n${ok}/${cases.length} casos certos`);
