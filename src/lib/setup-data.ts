/**
 * Tela 3 do setup (Seus dados): monta as duas listas e o resultado da conferência.
 * Funções puras, sem rede.
 */
import type { DiscoveredGa4Property, DiscoveredGscProperty, GoogleTestResult } from "./types";

export interface PickerOption {
  id: string;
  title: string;
  subtitle: string;
  /** Mostra o selo "Parece ser este". */
  suggested: boolean;
}

export type Picker =
  | { state: "carregando" }
  | { state: "erro" }
  | { state: "vazio" }
  | { state: "lista"; options: PickerOption[] };

export type ResultStatus = "funcionando" | "sem_resposta" | "nao_escolhido";

export interface ResultRow {
  id: "ga4" | "gsc";
  name: string;
  choice: string | null;
  status: ResultStatus;
}

/** "https://www.exemplo.com.br/" → "exemplo.com.br" */
export function siteHost(domain: string): string {
  return domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
}

/**
 * Qual opção do Analytics ganha o selo "Parece ser este" (e já vem marcada)?
 * Um palpite errado faz o leigo conectar o site de outra pessoa; sem palpite,
 * ele só precisa escolher.
 */
export function suggestGa4PropertyId(properties: DiscoveredGa4Property[], host: string): string | null {
  // TODO(Rafael): ajuste a regra, se quiser (5 a 10 linhas).
  // Hoje: só sugere quando UM único nome contém o domínio (ex.: "exemplo.com.br - GA4").
  // Ideias: aceitar o nome do cliente sem o ".com.br"? Sugerir quando a conta tem uma só?
  const matches = properties.filter((p) => host && p.displayName.toLowerCase().includes(host));
  return matches.length === 1 ? matches[0].propertyId : null;
}

/** Search Console é um endereço: só sugere quando bate exatamente. */
export function suggestGscSiteUrl(properties: DiscoveredGscProperty[], host: string): string | null {
  const wanted = [
    `sc-domain:${host}`,
    `https://${host}/`,
    `https://www.${host}/`,
    `http://${host}/`,
    `http://www.${host}/`,
  ];
  for (const url of wanted) {
    const found = properties.find((p) => p.siteUrl.toLowerCase() === url);
    if (found) return found.siteUrl;
  }
  return null;
}

/** A sugerida vai para o topo: em lista longa ela não pode ficar escondida. */
function toPicker(options: PickerOption[], failed: boolean): Picker {
  if (options.length === 0) return { state: failed ? "erro" : "vazio" };
  return { state: "lista", options: [...options].sort((a, b) => Number(b.suggested) - Number(a.suggested)) };
}

export function buildGa4Picker(properties: DiscoveredGa4Property[], error: string | null, host: string): Picker {
  const suggested = suggestGa4PropertyId(properties, host);
  return toPicker(
    properties.map((p) => ({
      id: p.propertyId,
      title: p.displayName,
      subtitle: `Conta: ${p.accountName}`,
      suggested: p.propertyId === suggested,
    })),
    !!error
  );
}

export function buildGscPicker(properties: DiscoveredGscProperty[], error: string | null, host: string): Picker {
  // Endereço não verificado aparece na lista do Google, mas não deixa ler nada.
  const readable = properties.filter((p) => p.permissionLevel !== "siteUnverifiedUser");
  const suggested = suggestGscSiteUrl(readable, host);
  return toPicker(
    readable.map((p) => {
      const isDomain = p.siteUrl.startsWith("sc-domain:");
      return {
        id: p.siteUrl,
        title: p.siteUrl.replace(/^sc-domain:/, ""),
        subtitle: isDomain ? "Domínio inteiro" : "Só este endereço",
        suggested: p.siteUrl === suggested,
      };
    }),
    !!error
  );
}

/** Já marcada ao abrir: o que foi salvo antes; senão, a sugerida. */
export function initialChoice(picker: Picker, saved: string | null): string | null {
  if (picker.state !== "lista") return null;
  if (saved && picker.options.some((o) => o.id === saved)) return saved;
  return picker.options.find((o) => o.suggested)?.id ?? null;
}

export function saveLabel(ga4Id: string | null, gscId: string | null): string {
  if (ga4Id && !gscId) return "Salvar só as visitas e contatos";
  if (gscId && !ga4Id) return "Salvar só a aparição na busca";
  return "Salvar e conferir";
}

/**
 * Resultado depois de salvar. `check` null = a conferência não respondeu.
 * "funcionando" só com o ok do Google.
 */
export function buildResultRows(
  ga4: { choice: string | null },
  gsc: { choice: string | null },
  check: GoogleTestResult | null
): ResultRow[] {
  const row = (id: ResultRow["id"], name: string, choice: string | null, ok: boolean | undefined): ResultRow => ({
    id,
    name,
    choice,
    status: !choice ? "nao_escolhido" : ok ? "funcionando" : "sem_resposta",
  });
  return [
    row("ga4", "Visitas e contatos", ga4.choice, check?.ga4.ok),
    row("gsc", "Aparição na busca", gsc.choice, check?.gsc.ok),
  ];
}

/** Tela 4: quanto do que foi salvo o Google confirmou. */
export type DoneKind = "tudo" | "parte" | "nada";

export function doneKind(rows: ResultRow[]): DoneKind {
  // TODO(Rafael): ajuste quando a tela pode comemorar, se quiser (3 a 8 linhas).
  // Hoje: "tudo" só com os DOIS confirmados; "parte" com um; "nada" sem nenhum.
  // Ideia: quem só quer visitas (não usa Search Console) já poderia ver "Pronto"?
  const working = rows.filter((r) => r.status === "funcionando").length;
  if (working === 0) return "nada";
  return working === rows.length ? "tudo" : "parte";
}

const SHOWS: Record<ResultRow["id"], string> = {
  ga4: "visitas e contatos",
  gsc: "a aparição na busca",
};

const MISSING: Record<ResultRow["id"], { nao_escolhido: string; sem_resposta: string }> = {
  ga4: {
    nao_escolhido: "Visitas e contatos ficam sem dados até você conectar.",
    sem_resposta: "Visitas e contatos foram salvos, mas o Google não confirmou a leitura.",
  },
  gsc: {
    nao_escolhido: "A aparição na busca fica sem dados até você conectar.",
    sem_resposta: "A aparição na busca foi salva, mas o Google não confirmou a leitura.",
  },
};

/** Frase debaixo do título da tela 4. Nunca promete o que o Google não confirmou. */
export function doneText(rows: ResultRow[], host: string): string {
  const kind = doneKind(rows);
  if (kind === "tudo") return `O Google confirmou a leitura dos dados de ${host}.`;
  if (kind === "nada") {
    return "Salvamos a sua escolha, mas o Google não respondeu. Por enquanto o painel não mostra esses dados.";
  }
  const shows = rows.filter((r) => r.status === "funcionando").map((r) => `O painel já pode mostrar ${SHOWS[r.id]}.`);
  const missing = rows.flatMap((r) => (r.status === "funcionando" ? [] : [MISSING[r.id][r.status]]));
  return [...shows, ...missing].join(" ");
}
