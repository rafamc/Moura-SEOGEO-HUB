/**
 * Verificação BÁSICA de segurança (passiva) do site do cliente.
 *
 * Analogia WP: é o "Site Health" do WordPress olhando o site de FORA — só lê
 * (GET e uma conexão TLS), nunca tenta logar, enviar POST ou explorar nada.
 * Só roda em sites cadastrados no Hub, no domínio cadastrado.
 *
 * Nome obrigatório: "verificação básica" — NUNCA "site seguro".
 */
import tls from "node:tls";
import * as cheerio from "cheerio";
import type { LiveFinding } from "./auditor";
import { detectSecurityPlatform, safeProbe, type ProbeResult } from "./security-platform";
import { ruleAppliesTo, type PlatformInfo } from "./security-areas";

export const SECURITY_CATEGORY = "Segurança (verificação básica)";
const TIMEOUT_MS = 6000;
const CERT_WARN_DAYS = 14;

/** Pastas testadas para listagem de diretório (só GET; vale se aparecer "Index of /"). */
const DIR_LISTING_PATHS = ["/uploads/", "/wp-content/uploads/", "/images/", "/assets/", "/static/", "/backup/", "/files/"];

export const SECURITY_RULE_KEYS = [
  "security.https_missing",
  "security.https_redirect_missing",
  "security.cert_invalid",
  "security.cert_expiring",
  "security.hsts_missing",
  "security.csp_missing",
  "security.mixed_content",
  "security.xmlrpc_exposed",
  "security.users_endpoint_exposed",
  "security.xfo_missing",
  "security.xcto_missing",
  "security.referrer_policy_missing",
  "security.permissions_policy_missing",
  "security.env_exposed",
  "security.git_exposed",
  "security.dir_listing",
] as const;
export type SecurityRuleKey = (typeof SECURITY_RULE_KEYS)[number];

export interface SecurityOutcome {
  findings: LiveFinding[];
  /** Regras que realmente foram testadas (resposta recebida). Erro de rede ou fora do escopo = fora daqui. */
  testedRules: Set<string>;
  /** Plataforma detectada nesta verificação (não é salva). */
  platform: PlatformInfo;
}

const UNKNOWN_PLATFORM: PlatformInfo = { platform: "desconhecido", subtype: null };

/** Host que devolve a Home para qualquer URL: o começo da resposta é igual ao começo da Home. */
function sameAsHome(p: ProbeResult, homeText: string | null): boolean {
  const head = p.snippet.trim().slice(0, 512);
  return Boolean(homeText && head.length > 0 && homeText.trim().startsWith(head));
}

/** Formato de .env: quase todas as linhas úteis são CHAVE=valor. HTML (index.html de SPA) nunca passa. */
function looksLikeEnvFile(p: ProbeResult, homeText: string | null): boolean {
  if (p.status !== 200 || sameAsHome(p, homeText)) return false;
  if ((p.headers.get("content-type") || "").toLowerCase().includes("text/html")) return false;
  if (/^\s*<(!doctype|html|head|body|\?xml)/i.test(p.snippet)) return false;
  const lines = p.snippet
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  if (lines.length === 0) return false;
  const assignments = lines.filter((l) => /^(export\s+)?[A-Za-z_][A-Za-z0-9_.]*\s*=/.test(l)).length;
  return assignments >= 1 && assignments / lines.length >= 0.8;
}

/** Formato de .git/HEAD: "ref: refs/heads/main" ou um hash de 40 caracteres. */
function looksLikeGitHead(p: ProbeResult, homeText: string | null): boolean {
  if (p.status !== 200 || sameAsHome(p, homeText)) return false;
  if ((p.headers.get("content-type") || "").toLowerCase().includes("text/html")) return false;
  return /^(ref:\s*refs\/[\w\-./]+|[0-9a-f]{40})\s*$/i.test(p.snippet.trim());
}

/** Página de listagem do Apache/nginx/Python ("Index of /..."), diferente da Home. */
function looksLikeDirListing(p: ProbeResult, homeText: string | null): boolean {
  if (p.status !== 200 || sameAsHome(p, homeText)) return false;
  return /<title>\s*(index of|directory listing for)\s+\//i.test(p.snippet) || /<h1>\s*index of\s+\//i.test(p.snippet);
}

function mk(
  ruleKey: SecurityRuleKey,
  severity: LiveFinding["severity"],
  url: string,
  title: string,
  details: string,
  recommendation: string
): LiveFinding {
  return { ruleKey, area: "seo", severity, category: SECURITY_CATEGORY, url, title, details, recommendation };
}

async function safeGet(url: string, host: string, redirect: RequestRedirect = "follow") {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect,
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; MouraSEOGEOHub-Auditor/2.0)", "Cache-Control": "no-cache" },
    });
    // Se redirecionou para OUTRO domínio, não é o site cadastrado: inconclusivo.
    if (redirect === "follow" && res.url) {
      try {
        if (new URL(res.url).hostname.replace(/^www\./, "") !== host.replace(/^www\./, "")) return null;
      } catch {
        return null;
      }
    }
    const text = await res.text();
    return { status: res.status, headers: res.headers, text: text.slice(0, 400_000), location: res.headers.get("location") };
  } catch {
    return null; // erro de rede/timeout → inconclusivo
  } finally {
    clearTimeout(timer);
  }
}

/** Lê o certificado via TLS (sem enviar nada além do handshake). */
function inspectCertificate(host: string): Promise<{ authorized: boolean; daysLeft: number | null } | null> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v: { authorized: boolean; daysLeft: number | null } | null) => {
      if (done) return;
      done = true;
      resolve(v);
    };
    try {
      const socket = tls.connect({ host, port: 443, servername: host, rejectUnauthorized: false, timeout: TIMEOUT_MS }, () => {
        const cert = socket.getPeerCertificate();
        const validTo = cert && cert.valid_to ? new Date(cert.valid_to).getTime() : NaN;
        const daysLeft = Number.isFinite(validTo) ? Math.floor((validTo - Date.now()) / 86_400_000) : null;
        const authorized = socket.authorized;
        socket.end();
        finish({ authorized, daysLeft });
      });
      socket.on("timeout", () => {
        socket.destroy();
        finish(null);
      });
      socket.on("error", () => finish(null));
    } catch {
      finish(null);
    }
  });
}

/**
 * @param only  se informado, roda só essas regras (usado pelo botão Reverificar).
 */
export async function runBasicSecurityChecks(
  base: string,
  only?: ReadonlySet<string>
): Promise<SecurityOutcome> {
  const findings: LiveFinding[] = [];
  const testedRules = new Set<string>();
  let host: string;
  try {
    host = new URL(base).hostname;
  } catch {
    return { findings, testedRules, platform: UNKNOWN_PLATFORM };
  }
  // `want` = pedida (botão/Reverificar). `run` (abaixo) = pedida E dentro do escopo da plataforma.
  const want = (k: SecurityRuleKey) => !only || only.has(k);
  const wantedKeys = SECURITY_RULE_KEYS.filter(want);
  const needsPlatform = wantedKeys.some((k) => !ruleAppliesTo(k, "wordpress") || !ruleAppliesTo(k, "desconhecido"));
  const isHttps = base.toLowerCase().startsWith("https://");
  const httpsBase = `https://${new URL(base).host}`;
  const httpBase = `http://${new URL(base).host}`;

  // 1) Site cadastrado sem HTTPS (não precisa de rede: é o cadastro)
  if (want("security.https_missing")) {
    testedRules.add("security.https_missing");
    if (!isHttps) {
      findings.push(
        mk(
          "security.https_missing",
          "critico",
          "/",
          "Verificação básica: site cadastrado sem HTTPS",
          `O endereço cadastrado no Hub (${base}) usa http://, sem criptografia.`,
          "Instalar o certificado SSL no servidor e atualizar o endereço do site para https://."
        )
      );
    }
  }

  const HEADER_RULES = [
    "security.hsts_missing",
    "security.csp_missing",
    "security.xfo_missing",
    "security.xcto_missing",
    "security.referrer_policy_missing",
    "security.permissions_policy_missing",
    "security.mixed_content",
  ] as const;
  const FILE_RULES = ["security.env_exposed", "security.git_exposed", "security.dir_listing"] as const;
  const needsHome =
    needsPlatform || HEADER_RULES.some(want) || FILE_RULES.some(want); // Home também serve de comparação (host que devolve index.html p/ tudo)
  const [cert, home, redirectProbe, envProbe, gitProbe, dirProbes] = await Promise.all([
    want("security.cert_invalid") || want("security.cert_expiring") ? inspectCertificate(host) : Promise.resolve(null),
    needsHome ? safeGet(`${httpsBase}/`, host) : Promise.resolve(null),
    want("security.https_redirect_missing") ? safeGet(`${httpBase}/`, host, "manual") : Promise.resolve(null),
    want("security.env_exposed") ? safeProbe(`${base}/.env`, host) : Promise.resolve(null),
    want("security.git_exposed") ? safeProbe(`${base}/.git/HEAD`, host) : Promise.resolve(null),
    want("security.dir_listing")
      ? Promise.all(DIR_LISTING_PATHS.map((p) => safeProbe(`${base}${p}`, host)))
      : Promise.resolve(null),
  ]);

  // Plataforma: detectada a cada verificação (não é salva). Regra fora do escopo = não roda.
  const platform = needsPlatform ? await detectSecurityPlatform(base, host, home) : UNKNOWN_PLATFORM;
  const run = (k: SecurityRuleKey) => want(k) && ruleAppliesTo(k, platform.platform);
  const [xmlrpc, users] = await Promise.all([
    run("security.xmlrpc_exposed") ? safeGet(`${base}/xmlrpc.php`, host) : Promise.resolve(null),
    run("security.users_endpoint_exposed") ? safeGet(`${base}/wp-json/wp/v2/users?per_page=1`, host) : Promise.resolve(null),
  ]);
  const homeText = home ? home.text : null;

  // 2) Certificado
  if (cert) {
    if (want("security.cert_invalid")) {
      testedRules.add("security.cert_invalid");
      if (!cert.authorized || (cert.daysLeft !== null && cert.daysLeft < 0)) {
        findings.push(
          mk(
            "security.cert_invalid",
            "critico",
            "/",
            "Verificação básica: certificado HTTPS inválido ou vencido",
            "O navegador não confia no certificado deste domínio (vencido, de outro domínio ou autoassinado). Visitantes veem um aviso de site inseguro.",
            "Renovar ou reinstalar o certificado SSL no servidor (na Hostinger: SSL → reinstalar/renovar)."
          )
        );
      }
    }
    if (want("security.cert_expiring")) {
      testedRules.add("security.cert_expiring");
      if (cert.authorized && cert.daysLeft !== null && cert.daysLeft >= 0 && cert.daysLeft < CERT_WARN_DAYS) {
        findings.push(
          mk(
            "security.cert_expiring",
            "alto",
            "/",
            `Verificação básica: certificado HTTPS vence em menos de ${CERT_WARN_DAYS} dias`,
            "A renovação automática do certificado pode ter falhado.",
            "Conferir a renovação do SSL no painel da hospedagem antes que o certificado expire."
          )
        );
      }
    }
  }

  // 3) http:// → https:// (só com resposta real; manual = lemos o 3xx sem seguir)
  if (redirectProbe && want("security.https_redirect_missing")) {
    testedRules.add("security.https_redirect_missing");
    const loc = (redirectProbe.location || "").toLowerCase();
    const redirectsToHttps = redirectProbe.status >= 300 && redirectProbe.status < 400 && loc.startsWith("https://");
    if (!redirectsToHttps) {
      findings.push(
        mk(
          "security.https_redirect_missing",
          "alto",
          "/",
          "Verificação básica: http:// não redireciona para https://",
          "Quem digita ou clica no endereço sem HTTPS continua na versão sem criptografia.",
          "Ativar o redirecionamento 301 de http:// para https:// (na Hostinger: 'Forçar HTTPS')."
        )
      );
    }
  }

  // 4) Headers e conteúdo misto da Home
  if (home && home.status < 400) {
    if (want("security.hsts_missing")) {
      testedRules.add("security.hsts_missing");
      if (!home.headers.get("strict-transport-security")) {
        findings.push(
          mk(
            "security.hsts_missing",
            "medio",
            "/",
            "Verificação básica: header HSTS ausente",
            "O servidor não envia Strict-Transport-Security, que obriga o navegador a usar sempre HTTPS.",
            "Ativar o header HSTS (Strict-Transport-Security) no servidor ou em plugin de segurança."
          )
        );
      }
    }
    if (want("security.csp_missing")) {
      testedRules.add("security.csp_missing");
      if (!home.headers.get("content-security-policy")) {
        findings.push(
          mk(
            "security.csp_missing",
            "baixo",
            "/",
            "Verificação básica: header Content-Security-Policy ausente",
            "Sem CSP, o navegador não tem lista do que pode carregar na página. É uma camada extra, comum de faltar em sites WordPress.",
            "Avaliar adicionar Content-Security-Policy (testar antes: um CSP rígido demais quebra scripts e fontes)."
          )
        );
      }
    }
    // Cabeçalhos extras (universais). X-Frame-Options também é coberto por CSP frame-ancestors.
    const csp = (home.headers.get("content-security-policy") || "").toLowerCase();
    const extraHeaders: {
      rule: SecurityRuleKey;
      present: boolean;
      sev: LiveFinding["severity"];
      title: string;
      details: string;
      rec: string;
    }[] = [
      {
        rule: "security.xfo_missing",
        present: Boolean(home.headers.get("x-frame-options")) || csp.includes("frame-ancestors"),
        sev: "baixo",
        title: "Verificação básica: header X-Frame-Options ausente",
        details: "Sem X-Frame-Options (nem frame-ancestors no CSP), outro site pode embutir esta página num iframe e enganar o visitante (clickjacking).",
        rec: "Enviar X-Frame-Options: SAMEORIGIN (ou frame-ancestors no CSP) pelo servidor, pela hospedagem ou pelo framework.",
      },
      {
        rule: "security.xcto_missing",
        present: (home.headers.get("x-content-type-options") || "").toLowerCase().includes("nosniff"),
        sev: "baixo",
        title: "Verificação básica: header X-Content-Type-Options ausente",
        details: "Sem X-Content-Type-Options: nosniff, o navegador pode \"adivinhar\" o tipo de um arquivo e executá-lo de forma inesperada.",
        rec: "Enviar X-Content-Type-Options: nosniff pelo servidor, pela hospedagem ou pelo framework.",
      },
      {
        rule: "security.referrer_policy_missing",
        present: Boolean(home.headers.get("referrer-policy")),
        sev: "baixo",
        title: "Verificação básica: header Referrer-Policy ausente",
        details: "Sem Referrer-Policy, o endereço completo das suas páginas pode ser enviado a outros sites quando o visitante clica num link.",
        rec: "Enviar Referrer-Policy: strict-origin-when-cross-origin (ou mais restrito) pelo servidor, pela hospedagem ou pelo framework.",
      },
      {
        rule: "security.permissions_policy_missing",
        present: Boolean(home.headers.get("permissions-policy")),
        sev: "baixo",
        title: "Verificação básica: header Permissions-Policy ausente",
        details: "Sem Permissions-Policy, a página não declara quais recursos do navegador (câmera, microfone, localização) pode usar.",
        rec: "Enviar Permissions-Policy limitando os recursos que o site não usa (ex.: camera=(), microphone=(), geolocation=()).",
      },
    ];
    for (const h of extraHeaders) {
      if (!want(h.rule)) continue;
      testedRules.add(h.rule);
      if (!h.present) findings.push(mk(h.rule, h.sev, "/", h.title, h.details, h.rec));
    }
    if (want("security.mixed_content")) {
      testedRules.add("security.mixed_content");
      const $ = cheerio.load(home.text);
      const insecure = new Set<string>();
      $("img[src], script[src], iframe[src], source[src], audio[src], video[src], link[rel~='stylesheet'][href]").each(
        (_, el) => {
          const v = ($(el).attr("src") || $(el).attr("href") || "").trim();
          if (/^http:\/\//i.test(v)) insecure.add(v);
        }
      );
      if (insecure.size > 0) {
        findings.push(
          mk(
            "security.mixed_content",
            "medio",
            "/",
            "Verificação básica: conteúdo misto (recursos http:// em página https://)",
            `A Home carrega ${insecure.size} recurso(s) por http://, por exemplo: ${[...insecure].slice(0, 3).join(", ")}.`,
            "Trocar esses endereços por https:// (no WordPress: buscar/substituir a URL antiga no banco ou em plugin de SSL)."
          )
        );
      }
    }
  }

  // 5) xmlrpc.php exposto (GET só: o WordPress responde 405 + frase fixa)
  if (xmlrpc && run("security.xmlrpc_exposed")) {
    testedRules.add("security.xmlrpc_exposed");
    if (/XML-RPC server accepts POST requests only/i.test(xmlrpc.text)) {
      findings.push(
        mk(
          "security.xmlrpc_exposed",
          "medio",
          "/xmlrpc.php",
          "Verificação básica: xmlrpc.php exposto",
          "O arquivo xmlrpc.php do WordPress responde publicamente. É porta comum de ataques de força bruta.",
          "Desativar o XML-RPC (plugin de segurança ou regra no servidor), se nenhum app/Jetpack depender dele."
        )
      );
    }
  }

  // 6) Lista de usuários pública na REST API (não registramos nomes)
  if (users && run("security.users_endpoint_exposed")) {
    testedRules.add("security.users_endpoint_exposed");
    let exposed = false;
    if (users.status === 200) {
      try {
        const json = JSON.parse(users.text);
        exposed = Array.isArray(json) && json.length > 0 && typeof json[0] === "object" && json[0] !== null && "slug" in json[0];
      } catch {
        exposed = false;
      }
    }
    if (exposed) {
      findings.push(
        mk(
          "security.users_endpoint_exposed",
          "medio",
          "/wp-json/wp/v2/users",
          "Verificação básica: lista de usuários pública em /wp-json/wp/v2/users",
          "A REST API do WordPress entrega logins/nomes de usuários sem autenticação, o que facilita ataques de adivinhação de senha.",
          "Bloquear a rota de usuários para visitantes (plugin de segurança ou filtro rest_endpoints)."
        )
      );
    }
  }

  // 7) Arquivos expostos (universal; só GET passivo; valida o CONTEÚDO e compara com a Home).
  //    Nunca guardamos nem exibimos o conteúdo: só confirmamos que o formato bate.
  if (envProbe && want("security.env_exposed")) {
    testedRules.add("security.env_exposed");
    if (looksLikeEnvFile(envProbe, homeText)) {
      findings.push(
        mk(
          "security.env_exposed",
          "critico",
          "/.env",
          "Verificação básica: arquivo .env acessível publicamente",
          "O endereço /.env abre para qualquer visitante e tem formato de arquivo de configuração (CHAVE=valor). Esses arquivos costumam guardar senhas e chaves. O Hub não lê nem guarda o conteúdo.",
          "Bloquear o acesso ao .env no servidor (ou movê-lo para fora da pasta pública) e trocar as senhas e chaves que estavam nele, pois podem já ter sido vistas."
        )
      );
    }
  }
  if (gitProbe && want("security.git_exposed")) {
    testedRules.add("security.git_exposed");
    if (looksLikeGitHead(gitProbe, homeText)) {
      findings.push(
        mk(
          "security.git_exposed",
          "critico",
          "/.git/HEAD",
          "Verificação básica: pasta .git acessível publicamente",
          "O endereço /.git/HEAD abre para qualquer visitante, o que indica que o repositório (código-fonte e histórico) pode ser baixado por terceiros.",
          "Bloquear o acesso à pasta .git no servidor (ou publicar só os arquivos de build, sem a pasta .git) e revisar se há segredos no histórico do repositório."
        )
      );
    }
  }
  if (dirProbes && want("security.dir_listing")) {
    const exposed = DIR_LISTING_PATHS.filter((_, i) => dirProbes[i] && looksLikeDirListing(dirProbes[i]!, homeText));
    // Só conclui "sem listagem" se todas as pastas responderam; achou alguma = conclusivo.
    if (exposed.length > 0 || dirProbes.every((p) => p !== null)) {
      testedRules.add("security.dir_listing");
    }
    if (exposed.length > 0) {
      findings.push(
        mk(
          "security.dir_listing",
          "alto",
          "/",
          "Verificação básica: listagem de diretório ativa",
          `Estas pastas mostram a lista de arquivos para qualquer visitante: ${exposed.join(", ")}.`,
          "Desativar a listagem de pastas no servidor (Apache: Options -Indexes; nginx: autoindex off) ou colocar um arquivo index na pasta."
        )
      );
    }
  }

  return { findings, testedRules, platform };
}

/** Só descobre a plataforma (selo da /seguranca). Não roda nenhuma regra nem grava nada. */
export async function detectSitePlatform(base: string): Promise<PlatformInfo> {
  let host: string;
  try {
    host = new URL(base).hostname;
  } catch {
    return UNKNOWN_PLATFORM;
  }
  const home = await safeGet(`https://${new URL(base).host}/`, host);
  return detectSecurityPlatform(base, host, home);
}
