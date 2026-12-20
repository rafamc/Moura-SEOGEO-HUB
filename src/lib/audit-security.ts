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

export const SECURITY_CATEGORY = "Segurança (verificação básica)";
const TIMEOUT_MS = 6000;
const CERT_WARN_DAYS = 14;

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
] as const;
export type SecurityRuleKey = (typeof SECURITY_RULE_KEYS)[number];

export interface SecurityOutcome {
  findings: LiveFinding[];
  /** Regras que realmente foram testadas (resposta recebida). Erro de rede = fora daqui. */
  testedRules: Set<string>;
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
    return { findings, testedRules };
  }
  const want = (k: SecurityRuleKey) => !only || only.has(k);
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

  const needsHome = want("security.hsts_missing") || want("security.csp_missing") || want("security.mixed_content");
  const [cert, home, redirectProbe, xmlrpc, users] = await Promise.all([
    want("security.cert_invalid") || want("security.cert_expiring") ? inspectCertificate(host) : Promise.resolve(null),
    needsHome ? safeGet(`${httpsBase}/`, host) : Promise.resolve(null),
    want("security.https_redirect_missing") ? safeGet(`${httpBase}/`, host, "manual") : Promise.resolve(null),
    want("security.xmlrpc_exposed") ? safeGet(`${base}/xmlrpc.php`, host) : Promise.resolve(null),
    want("security.users_endpoint_exposed") ? safeGet(`${base}/wp-json/wp/v2/users?per_page=1`, host) : Promise.resolve(null),
  ]);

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
  if (xmlrpc && want("security.xmlrpc_exposed")) {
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
  if (users && want("security.users_endpoint_exposed")) {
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

  return { findings, testedRules };
}
