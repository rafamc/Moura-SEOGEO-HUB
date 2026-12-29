/**
 * Estrutura da área /seguranca (client-safe: sem imports de servidor).
 * Analogia WP: é o "menu de abas" do Wordfence — cada seção agrupa regras `security.*`.
 * Para criar uma checagem nova: grave o achado com a regra no audit-security.ts e
 * liste a regra numa seção abaixo (ou crie uma seção nova). Regra sem seção cai em "Outras".
 */
import type { HelpKey } from "./help-content";

export interface SecuritySection {
  id: string;
  label: string;
  description: string;
  ruleKeys: string[];
}

export const SECURITY_SECTIONS: SecuritySection[] = [
  {
    id: "plugins",
    label: "Plugins e temas",
    description: "Compara as versões instaladas com uma base pública de falhas conhecidas.",
    ruleKeys: ["security.plugin_vulnerable", "security.theme_vulnerable"],
  },
  {
    id: "https",
    label: "HTTPS e certificado",
    description: "O cadeado do site: abre em https, redireciona de http e o certificado está válido.",
    ruleKeys: [
      "security.https_missing",
      "security.https_redirect_missing",
      "security.cert_invalid",
      "security.cert_expiring",
    ],
  },
  {
    id: "headers",
    label: "Cabeçalhos e conteúdo",
    description: "Regras de proteção que o servidor manda ao navegador e recursos inseguros dentro da página.",
    ruleKeys: [
      "security.hsts_missing",
      "security.csp_missing",
      "security.xfo_missing",
      "security.xcto_missing",
      "security.referrer_policy_missing",
      "security.permissions_policy_missing",
      "security.mixed_content",
    ],
  },
  {
    id: "files",
    label: "Arquivos expostos",
    description: "Arquivos e pastas que nunca deveriam abrir para visitantes (segredos, código-fonte, listagem de pastas).",
    ruleKeys: ["security.env_exposed", "security.git_exposed", "security.dir_listing"],
  },
  {
    id: "wordpress",
    label: "Exposição do WordPress",
    description: "Portas comuns do WordPress abertas a qualquer visitante.",
    ruleKeys: [
      "security.xmlrpc_exposed",
      "security.users_endpoint_exposed",
      "security.wp_readme_exposed",
      "security.wp_backup_exposed",
      "security.wp_debug_log",
    ],
  },
  {
    id: "frontend",
    label: "Código do front-end (React/Next)",
    description: "O que o build do site entrega ao navegador: mapas de código, package.json e segredos esquecidos no bundle.",
    ruleKeys: ["security.sourcemap_exposed", "security.package_json_exposed", "security.bundle_secret"],
  },
  {
    id: "python",
    label: "Aplicação Python",
    description: "Modo debug, consoles e telas administrativas abertas em apps Python (Django, Flask, FastAPI).",
    ruleKeys: [
      "security.py_werkzeug_console",
      "security.py_django_debug",
      "security.py_docs_open",
      "security.py_admin_exposed",
    ],
  },
];

/**
 * Plataforma detectada a cada verificação (nada é salvo no banco).
 * Analogia WP: é o plugin de segurança descobrindo "isto é WordPress?" antes de
 * testar xmlrpc.php. "desconhecido" = sinal fraco ou conflitante → só regras universais.
 */
export type SecurityPlatform = "wordpress" | "nextjs" | "spa" | "python" | "desconhecido";
export type PythonFlavor = "django" | "flask" | "fastapi" | "streamlit" | "dash";

export interface PlatformInfo {
  /**
   * Lista (site híbrido = mais de uma). Analogia WP: um post com duas categorias.
   * Nunca vazia: sem pista = ["desconhecido"].
   */
  platforms: SecurityPlatform[];
  /** Só informativo (selo). Nunca é requisito para uma regra rodar. */
  subtype: PythonFlavor | null;
}

export const PLATFORM_LABEL: Record<SecurityPlatform, string> = {
  wordpress: "WordPress",
  nextjs: "Next.js",
  spa: "React (SPA)",
  python: "Python",
  desconhecido: "Desconhecido",
};

export const PYTHON_FLAVOR_LABEL: Record<PythonFlavor, string> = {
  django: "Django",
  flask: "Flask",
  fastapi: "FastAPI",
  streamlit: "Streamlit",
  dash: "Dash",
};

/**
 * Escopo de cada regra: "universal" roda em qualquer site; lista = só nessas plataformas.
 * Regra fora do escopo não roda, não entra em testedRules e nunca cria nem fecha alerta.
 * Site híbrido (ex.: WordPress + React): a regra roda se QUALQUER plataforma da lista estiver no escopo.
 */
export const SECURITY_RULE_SCOPE: Record<string, "universal" | SecurityPlatform[]> = {
  "security.plugin_vulnerable": ["wordpress"],
  "security.theme_vulnerable": ["wordpress"],
  "security.xmlrpc_exposed": ["wordpress"],
  "security.users_endpoint_exposed": ["wordpress"],
  "security.wp_readme_exposed": ["wordpress"],
  "security.wp_backup_exposed": ["wordpress"],
  "security.wp_debug_log": ["wordpress"],
  "security.sourcemap_exposed": ["nextjs", "spa"],
  "security.package_json_exposed": ["nextjs", "spa"],
  "security.bundle_secret": ["nextjs", "spa"],
  "security.py_werkzeug_console": ["python"],
  "security.py_django_debug": ["python"],
  "security.py_docs_open": ["python"],
  "security.py_admin_exposed": ["python"],
};

export function ruleAppliesTo(ruleKey: string, platforms: SecurityPlatform[]): boolean {
  const scope = SECURITY_RULE_SCOPE[ruleKey] ?? "universal";
  return scope === "universal" || platforms.some((p) => scope.includes(p));
}

/** Texto do selo: "WordPress + React (SPA)", "Python (Django)"... */
export function platformLabel(info: PlatformInfo): string {
  const base = info.platforms.map((p) => PLATFORM_LABEL[p]).join(" + ");
  return info.subtype ? `${base} (${PYTHON_FLAVOR_LABEL[info.subtype]})` : base;
}

export const SECURITY_OTHER_SECTION: SecuritySection = {
  id: "outras",
  label: "Outras checagens",
  description: "Alertas de segurança que ainda não pertencem a uma seção.",
  ruleKeys: [],
};

export const SECURITY_HELP_BY_RULE: Record<string, HelpKey> = {
  "security.plugin_vulnerable": "seguranca.falha-conhecida",
  "security.theme_vulnerable": "seguranca.falha-conhecida",
  "security.https_missing": "auditoria.seg-https",
  "security.https_redirect_missing": "auditoria.seg-https",
  "security.cert_invalid": "auditoria.seg-certificado",
  "security.cert_expiring": "auditoria.seg-certificado",
  "security.hsts_missing": "auditoria.seg-hsts",
  "security.csp_missing": "auditoria.seg-csp",
  "security.mixed_content": "auditoria.seg-conteudo-misto",
  "security.xmlrpc_exposed": "auditoria.seg-xmlrpc",
  "security.users_endpoint_exposed": "auditoria.seg-usuarios",
  "security.xfo_missing": "auditoria.seg-xfo",
  "security.xcto_missing": "auditoria.seg-nosniff",
  "security.referrer_policy_missing": "auditoria.seg-referrer",
  "security.permissions_policy_missing": "auditoria.seg-permissions",
  "security.env_exposed": "auditoria.seg-env",
  "security.git_exposed": "auditoria.seg-git",
  "security.dir_listing": "auditoria.seg-listagem",
  "security.wp_readme_exposed": "auditoria.seg-wp-readme",
  "security.wp_backup_exposed": "auditoria.seg-wp-backup",
  "security.wp_debug_log": "auditoria.seg-wp-debuglog",
  "security.sourcemap_exposed": "auditoria.seg-sourcemap",
  "security.package_json_exposed": "auditoria.seg-package-json",
  "security.bundle_secret": "auditoria.seg-bundle-segredo",
  "security.py_werkzeug_console": "auditoria.seg-werkzeug",
  "security.py_django_debug": "auditoria.seg-django-debug",
  "security.py_docs_open": "auditoria.seg-py-docs",
  "security.py_admin_exposed": "auditoria.seg-py-admin",
};

/** Achado de segurança = regra `security.*` ou categoria "Segurança (...)". */
export function isSecurityFinding(f: { vertical_rule_key?: string | null; category: string }): boolean {
  return Boolean(f.vertical_rule_key?.startsWith("security.")) || f.category.startsWith("Segurança");
}
