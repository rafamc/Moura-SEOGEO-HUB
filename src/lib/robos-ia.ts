/**
 * Robôs de IA que visitam os sites (client-safe): catálogo, leitura do CSV da Hostinger e resumo.
 *
 * O CSV tem o IP de todos os visitantes. Por isso o filtro roda no navegador:
 * só as linhas dos robôs de IA saem do computador do Rafael.
 */

export type TipoRobo = "treino" | "busca" | "usuario";
export type Conferido = "sim" | "nao" | "sem_lista";
export type FonteRobo = "log" | "conector";

export interface Robo {
  /** Trecho que aparece no user agent. É também o nome gravado no banco. */
  id: string;
  empresa: string;
  tipo: TipoRobo;
  /** Endereço oficial com os IPs do robô. Sem ele, não dá para conferir. */
  ips?: string;
}

/** Ao mudar esta lista, mudar também moura_conector_bots() no plugin. */
export const ROBOS: Robo[] = [
  { id: "GPTBot", empresa: "OpenAI", tipo: "treino", ips: "https://openai.com/gptbot.json" },
  { id: "OAI-SearchBot", empresa: "OpenAI", tipo: "busca", ips: "https://openai.com/searchbot.json" },
  { id: "ChatGPT-User", empresa: "OpenAI", tipo: "usuario", ips: "https://openai.com/chatgpt-user.json" },
  { id: "ClaudeBot", empresa: "Anthropic", tipo: "treino", ips: "https://claude.com/crawling/bots.json" },
  { id: "Claude-SearchBot", empresa: "Anthropic", tipo: "busca", ips: "https://claude.com/crawling/bots.json" },
  { id: "Claude-User", empresa: "Anthropic", tipo: "usuario", ips: "https://claude.com/crawling/bots.json" },
  { id: "PerplexityBot", empresa: "Perplexity", tipo: "busca", ips: "https://www.perplexity.ai/perplexitybot.json" },
  { id: "Perplexity-User", empresa: "Perplexity", tipo: "usuario", ips: "https://www.perplexity.ai/perplexity-user.json" },
  { id: "Google-Agent", empresa: "Google", tipo: "usuario", ips: "https://developers.google.com/static/crawling/ipranges/user-triggered-agents.json" },
  { id: "Google-GeminiNotebook", empresa: "Google", tipo: "usuario" },
  { id: "Applebot", empresa: "Apple", tipo: "busca", ips: "https://search.developer.apple.com/applebot.json" },
  { id: "meta-externalagent", empresa: "Meta", tipo: "treino" },
  { id: "meta-webindexer", empresa: "Meta", tipo: "busca" },
  { id: "meta-externalfetcher", empresa: "Meta", tipo: "usuario" },
  { id: "Bytespider", empresa: "ByteDance", tipo: "treino" },
  { id: "CCBot", empresa: "Common Crawl", tipo: "treino" },
];

const POR_ID = new Map(ROBOS.map((r) => [r.id, r]));
export const roboPorId = (id: string) => POR_ID.get(id);

export function identificarRobo(userAgent: string): Robo | null {
  const ua = userAgent.toLowerCase();
  return ROBOS.find((r) => ua.includes(r.id.toLowerCase())) ?? null;
}

/** Uma linha a caminho do servidor. O IP é conferido lá e descartado. */
export interface VisitaRobo {
  hour: string;
  bot: string;
  path: string;
  status: number;
  ip: string;
  hits: number;
  last_at: string;
}

export const ARQUIVOS = "(imagens e arquivos)";
const EXT_ARQUIVO = /\.(css|js|mjs|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|eot|otf|mp4|webm|mp3|json)$/i;
const PASTA_TECNICA = /\/(wp-content|wp-includes|wp-json|wp-admin|wp-login\.php|wp-cron\.php|xmlrpc\.php)(\/|$)/i;

/** Só o caminho, sem "?...". Imagens, CSS e afins viram um item só: o que interessa são as páginas. */
export function caminhoVisitado(bruto: string): string {
  const semBusca = bruto.replace(/^https?:\/\/[^/]+/i, "").split(/[?#]/)[0] || "/";
  let path = semBusca;
  try {
    path = decodeURIComponent(semBusca);
  } catch {
    // Endereço mal formado (comum em robôs): fica como veio.
  }
  path = path.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\/{2,}/g, "/").slice(0, 200) || "/";
  if (!path.startsWith("/")) path = `/${path}`;
  return EXT_ARQUIVO.test(path) || PASTA_TECNICA.test(path) ? ARQUIVOS : path;
}

export const inicioDaHora = (d: Date) => new Date(Math.floor(d.getTime() / 3_600_000) * 3_600_000).toISOString();

export interface LeituraCsv {
  visitas: VisitaRobo[];
  linhas: number;
  hosts: string[];
  de: string;
  ate: string;
}

/** O hPanel corta o arquivo neste número de linhas. */
export const LIMITE_CSV_HOSTINGER = 10_000;

const COLUNAS = ["status", "ipAddress", "host", "request", "userAgent", "timestamp"];

/** Recebe as linhas já lidas pelo Papa Parse. */
export function lerLogHostinger(linhas: Record<string, string>[]): LeituraCsv | { erro: string } {
  if (linhas.length === 0) return { erro: "O arquivo está vazio." };
  if (COLUNAS.some((c) => !(c in linhas[0]))) {
    return { erro: "Este não parece o CSV de Logs de acesso da Hostinger. Baixe de novo no hPanel, em Analytics." };
  }
  const soma = new Map<string, VisitaRobo>();
  const hosts = new Set<string>();
  let de = "";
  let ate = "";
  for (const l of linhas) {
    const quando = new Date(l.timestamp);
    if (Number.isNaN(quando.getTime())) continue;
    const iso = quando.toISOString();
    if (!de || iso < de) de = iso;
    if (iso > ate) ate = iso;
    if (l.host) hosts.add(l.host.toLowerCase().replace(/^www\./, ""));
    const robo = identificarRobo(l.userAgent || "");
    const status = Number(l.status);
    if (!robo || !Number.isInteger(status)) continue;
    // "GET /pagina/ HTTP/1.1": o caminho é a segunda parte.
    const path = caminhoVisitado((l.request || "").split(" ")[1] ?? "/");
    const hour = inicioDaHora(quando);
    const chave = [hour, robo.id, path, status, l.ipAddress].join("|");
    const igual = soma.get(chave);
    if (igual) {
      igual.hits += 1;
      if (iso > igual.last_at) igual.last_at = iso;
    } else {
      soma.set(chave, { hour, bot: robo.id, path, status, ip: l.ipAddress || "", hits: 1, last_at: iso });
    }
  }
  if (!de) return { erro: "Não consegui ler as datas do arquivo." };
  return { visitas: [...soma.values()], linhas: linhas.length, hosts: [...hosts], de, ate };
}

/* ---------- Resumo para a tela ---------- */

export interface LinhaRobo {
  hour: string;
  bot: string;
  path: string;
  status: number;
  source: FonteRobo;
  verified: Conferido;
  hits: number;
  last_at: string;
}

export interface PaginaRobo {
  path: string;
  visitas: number;
  barradas: number;
  ultima: string;
}

export interface ResumoRobo {
  id: string;
  empresa: string;
  tipo: TipoRobo | null;
  visitas: number;
  barradas: number;
  /** Visitas por situação do IP. */
  conferidas: Record<Conferido, number>;
  ultima: string;
  paginas: PaginaRobo[];
}

export interface ResumoRobos {
  visitas: number;
  barradas: number;
  ultima: string | null;
  robos: ResumoRobo[];
  fontes: FonteRobo[];
}

/** O servidor recusou: sem permissão, pedidos demais ou fora do ar. 404 e 301 não são recusa. */
export const foiBarrada = (status: number) => [401, 403, 429, 503].includes(status);

const maisRecente = (a: string, b: string) => (Date.parse(b) > Date.parse(a) ? b : a);

export function resumirRobos(linhas: LinhaRobo[]): ResumoRobos {
  // O log vê tudo o que o conector vê: na mesma hora, somar os dois contaria em dobro.
  const horasDoLog = new Set(linhas.filter((l) => l.source === "log").map((l) => Date.parse(l.hour)));
  const usadas = linhas.filter((l) => l.source === "log" || !horasDoLog.has(Date.parse(l.hour)));

  const robos = new Map<string, ResumoRobo & { porPagina: Map<string, PaginaRobo> }>();
  for (const l of usadas) {
    const info = roboPorId(l.bot);
    let r = robos.get(l.bot);
    if (!r) {
      r = {
        id: l.bot,
        empresa: info?.empresa ?? "",
        tipo: info?.tipo ?? null,
        visitas: 0,
        barradas: 0,
        conferidas: { sim: 0, nao: 0, sem_lista: 0 },
        ultima: l.last_at,
        paginas: [],
        porPagina: new Map(),
      };
      robos.set(l.bot, r);
    }
    const barradas = foiBarrada(l.status) ? l.hits : 0;
    r.visitas += l.hits;
    r.barradas += barradas;
    r.conferidas[l.verified] += l.hits;
    r.ultima = maisRecente(r.ultima, l.last_at);
    const p = r.porPagina.get(l.path) ?? { path: l.path, visitas: 0, barradas: 0, ultima: l.last_at };
    p.visitas += l.hits;
    p.barradas += barradas;
    p.ultima = maisRecente(p.ultima, l.last_at);
    r.porPagina.set(l.path, p);
  }

  const lista = [...robos.values()]
    .map(({ porPagina, ...r }) => ({
      ...r,
      // Arquivos por último: a pergunta é "quais páginas ele leu".
      paginas: [...porPagina.values()].sort(
        (a, b) => Number(a.path === ARQUIVOS) - Number(b.path === ARQUIVOS) || b.visitas - a.visitas || a.path.localeCompare(b.path)
      ),
    }))
    .sort((a, b) => b.visitas - a.visitas);

  return {
    visitas: lista.reduce((s, r) => s + r.visitas, 0),
    barradas: lista.reduce((s, r) => s + r.barradas, 0),
    ultima: lista.reduce<string | null>((u, r) => (u ? maisRecente(u, r.ultima) : r.ultima), null),
    robos: lista,
    fontes: [...new Set(usadas.map((l) => l.source))],
  };
}
