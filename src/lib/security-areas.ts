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
    ruleKeys: ["security.hsts_missing", "security.csp_missing", "security.mixed_content"],
  },
  {
    id: "wordpress",
    label: "Exposição do WordPress",
    description: "Portas comuns do WordPress abertas a qualquer visitante.",
    ruleKeys: ["security.xmlrpc_exposed", "security.users_endpoint_exposed"],
  },
];

export const SECURITY_OTHER_SECTION: SecuritySection = {
  id: "outras",
  label: "Outras checagens",
  description: "Alertas de segurança que ainda não pertencem a uma seção.",
  ruleKeys: [],
};

export const SECURITY_HELP_BY_RULE: Record<string, HelpKey> = {
  "security.https_missing": "auditoria.seg-https",
  "security.https_redirect_missing": "auditoria.seg-https",
  "security.cert_invalid": "auditoria.seg-certificado",
  "security.cert_expiring": "auditoria.seg-certificado",
  "security.hsts_missing": "auditoria.seg-hsts",
  "security.csp_missing": "auditoria.seg-csp",
  "security.mixed_content": "auditoria.seg-conteudo-misto",
  "security.xmlrpc_exposed": "auditoria.seg-xmlrpc",
  "security.users_endpoint_exposed": "auditoria.seg-usuarios",
};

/** Achado de segurança = regra `security.*` ou categoria "Segurança (...)". */
export function isSecurityFinding(f: { vertical_rule_key?: string | null; category: string }): boolean {
  return Boolean(f.vertical_rule_key?.startsWith("security.")) || f.category.startsWith("Segurança");
}
