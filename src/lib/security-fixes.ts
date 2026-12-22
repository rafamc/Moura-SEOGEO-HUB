/**
 * "Como corrigir" da /seguranca (client-safe, só texto).
 *
 * Analogia WP: é a aba "Como resolver" do Site Health, mas escolhida pela hospedagem/plataforma
 * detectada (cPanel + .htaccess para WordPress, next.config para Next.js, etc.).
 * O texto "Ação recomendada" do alerta continua neutro; este bloco é um extra recolhível.
 */
import type { SecurityPlatform } from "./security-areas";

export type FixGuideId = "cpanel" | "hostinger_node" | "nextjs" | "spa" | "python";

export interface FixGuide {
  id: FixGuideId;
  title: string;
  steps: string[];
  code?: string;
}

export const FIX_GUIDE_TITLE: Record<FixGuideId, string> = {
  cpanel: "HostGator / cPanel (Apache e .htaccess)",
  hostinger_node: "Hostinger (app Node.js)",
  nextjs: "Next.js (next.config.js)",
  spa: "React / Vite (SPA): host, _headers e vercel.json",
  python: "Python (middleware e servidor)",
};

/** Quais guias mostrar para a plataforma detectada (híbrido = soma, sem repetir). */
export function guidesForPlatforms(platforms: SecurityPlatform[]): FixGuideId[] {
  const out: FixGuideId[] = [];
  const add = (...ids: FixGuideId[]) => ids.forEach((id) => !out.includes(id) && out.push(id));
  for (const p of platforms) {
    if (p === "wordpress") add("cpanel");
    else if (p === "nextjs") add("nextjs", "hostinger_node");
    else if (p === "spa") add("spa", "hostinger_node");
    else if (p === "python") add("python");
  }
  if (out.length === 0) add("cpanel"); // desconhecido: o caso mais comum (Apache)
  return out;
}

const HEADER_FIX: Record<string, { name: string; value: string; note?: string }> = {
  "security.hsts_missing": { name: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  "security.csp_missing": {
    name: "Content-Security-Policy-Report-Only",
    value: "default-src 'self'",
    note: "Comece em modo só-relatório (Report-Only): um CSP rígido demais quebra scripts, fontes e imagens. Ajuste a lista e só então troque pelo cabeçalho Content-Security-Policy.",
  },
  "security.xfo_missing": { name: "X-Frame-Options", value: "SAMEORIGIN" },
  "security.xcto_missing": { name: "X-Content-Type-Options", value: "nosniff" },
  "security.referrer_policy_missing": { name: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  "security.permissions_policy_missing": { name: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
};

/** Arquivos que não podem abrir: padrão Apache (FilesMatch/RedirectMatch). */
const BLOCK_FILE: Record<string, { label: string; apache: string }> = {
  "security.env_exposed": {
    label: ".env",
    apache: `<FilesMatch "^\\.env">\n  Require all denied\n</FilesMatch>`,
  },
  "security.git_exposed": { label: "pasta .git", apache: `RedirectMatch 404 /\\.git` },
  "security.package_json_exposed": {
    label: "package.json",
    apache: `<FilesMatch "^package(-lock)?\\.json$">\n  Require all denied\n</FilesMatch>`,
  },
  "security.wp_backup_exposed": {
    label: "cópias do wp-config e backups",
    apache: `<FilesMatch "^(wp-config\\.(php\\.)?(bak|old|save|orig|txt|zip)|wp-config\\.php~|backup\\.zip)$">\n  Require all denied\n</FilesMatch>`,
  },
  "security.wp_debug_log": {
    label: "debug.log",
    apache: `<FilesMatch "\\.log$">\n  Require all denied\n</FilesMatch>`,
  },
  "security.wp_readme_exposed": {
    label: "readme.html",
    apache: `<Files "readme.html">\n  Require all denied\n</Files>`,
  },
};

const HTACCESS_STEPS = [
  "No cPanel, abra o Gerenciador de Arquivos, entre em public_html e ative \"Mostrar arquivos ocultos\".",
  "Edite o .htaccess (faça uma cópia antes) e cole o bloco abaixo no fim do arquivo, fora do bloco # BEGIN WordPress.",
  "Salve, abra o endereço do alerta no navegador (deve dar erro 403/404) e use Atualizar verificação.",
];

function headerGuide(rule: string, id: FixGuideId): FixGuide | null {
  const h = HEADER_FIX[rule];
  if (!h) return null;
  const note = h.note ? [h.note] : [];
  switch (id) {
    case "cpanel":
      return {
        id,
        title: FIX_GUIDE_TITLE[id],
        steps: [...HTACCESS_STEPS.slice(0, 2), ...note, HTACCESS_STEPS[2]],
        code: `<IfModule mod_headers.c>\n  Header always set ${h.name} "${h.value}"\n</IfModule>`,
      };
    case "nextjs":
    case "hostinger_node":
      return {
        id,
        title: FIX_GUIDE_TITLE[id],
        steps: [
          id === "nextjs"
            ? "Abra o next.config.js (ou .mjs), acrescente a função headers() abaixo e faça um novo deploy."
            : "No app Node.js da Hostinger o servidor roda o código do repositório: o cabeçalho vai no código (next.config.js no Next.js, ou um middleware no Express) e o deploy é refeito pelo push na main.",
          ...note,
          "Depois do deploy, use Atualizar verificação.",
        ],
        code:
          id === "nextjs"
            ? `// next.config.js\nmodule.exports = {\n  async headers() {\n    return [\n      { source: "/(.*)", headers: [{ key: "${h.name}", value: "${h.value}" }] },\n    ];\n  },\n};`
            : `// Express\napp.use((req, res, next) => {\n  res.setHeader("${h.name}", "${h.value}");\n  next();\n});`,
      };
    case "spa":
      return {
        id,
        title: FIX_GUIDE_TITLE[id],
        steps: [
          "O app React é só arquivos estáticos: o cabeçalho é configurado no host que serve o build (Netlify/Cloudflare Pages: arquivo _headers; Vercel: vercel.json; Apache: o bloco .htaccess).",
          ...note,
          "Faça o deploy e use Atualizar verificação.",
        ],
        code: `# public/_headers (Netlify / Cloudflare Pages)\n/*\n  ${h.name}: ${h.value}\n\n# vercel.json (Vercel)\n{ "headers": [{ "source": "/(.*)", "headers": [{ "key": "${h.name}", "value": "${h.value}" }] }] }`,
      };
    case "python":
      return {
        id,
        title: FIX_GUIDE_TITLE[id],
        steps: [
          "Adicione o cabeçalho num middleware do app (Django: classe em MIDDLEWARE; FastAPI/Flask: middleware/after_request) ou no servidor na frente (nginx: add_header).",
          ...note,
          "Faça o deploy e use Atualizar verificação.",
        ],
        code: `# Django (settings.py → MIDDLEWARE)\nclass SecurityHeadersMiddleware:\n    def __init__(self, get_response):\n        self.get_response = get_response\n\n    def __call__(self, request):\n        response = self.get_response(request)\n        response["${h.name}"] = "${h.value}"\n        return response\n\n# nginx\nadd_header ${h.name} "${h.value}" always;`,
      };
  }
}

function blockFileGuide(rule: string, id: FixGuideId): FixGuide | null {
  const b = BLOCK_FILE[rule];
  if (!b) return null;
  if (id === "cpanel") {
    return { id, title: FIX_GUIDE_TITLE[id], steps: HTACCESS_STEPS, code: b.apache };
  }
  if (id === "python") {
    return {
      id,
      title: FIX_GUIDE_TITLE[id],
      steps: [
        `Não sirva a pasta do projeto: ${b.label} só deve existir fora da pasta pública (ou fora da imagem/deploy).`,
        "Se há nginx na frente, bloqueie arquivos ocultos e de configuração e recarregue o nginx.",
        "Use Atualizar verificação.",
      ],
      code: `# nginx\nlocation ~ /\\.(?!well-known) { deny all; }\nlocation ~* (package(-lock)?\\.json|\\.log)$ { deny all; }`,
    };
  }
  return {
    id,
    title: FIX_GUIDE_TITLE[id],
    steps: [
      `Publique só a pasta de build (dist, out ou public): ${b.label} nunca deve ir junto no deploy.`,
      "Confira o .gitignore e a pasta que o host realmente serve; apague o arquivo do servidor e refaça o deploy.",
      "Se o arquivo tinha senhas ou chaves, troque todas: podem já ter sido vistas.",
    ],
  };
}

function guideFor(rule: string, id: FixGuideId): FixGuide | null {
  if (HEADER_FIX[rule]) return headerGuide(rule, id);
  if (BLOCK_FILE[rule]) return blockFileGuide(rule, id);

  switch (rule) {
    case "security.dir_listing":
      if (id === "cpanel")
        return { id, title: FIX_GUIDE_TITLE[id], steps: HTACCESS_STEPS, code: "Options -Indexes" };
      if (id === "python")
        return { id, title: FIX_GUIDE_TITLE[id], steps: ["Desligue a listagem no servidor que serve os arquivos estáticos."], code: "# nginx\nautoindex off;" };
      return {
        id,
        title: FIX_GUIDE_TITLE[id],
        steps: ["Num app Node/React a listagem vem do servidor de arquivos: use um host de estáticos que não liste pastas ou crie um index.html na pasta."],
      };
    case "security.sourcemap_exposed":
      if (id === "nextjs" || id === "hostinger_node")
        return {
          id,
          title: FIX_GUIDE_TITLE[id],
          steps: ["No Next.js o padrão já é sem source maps no navegador: confirme que a opção abaixo não está ligada, refaça o build e o deploy."],
          code: "// next.config.js\nmodule.exports = {\n  productionBrowserSourceMaps: false,\n};",
        };
      return {
        id,
        title: FIX_GUIDE_TITLE[id],
        steps: ["No Vite, desligue os mapas no build de produção, refaça o build e apague os arquivos .map já publicados."],
        code: "// vite.config.ts\nexport default defineConfig({\n  build: { sourcemap: false },\n});",
      };
    case "security.bundle_secret":
      return {
        id,
        title: FIX_GUIDE_TITLE[id],
        steps: [
          "Gere uma chave nova no serviço de origem e revogue a antiga (a antiga já deve ser tratada como vazada).",
          id === "nextjs"
            ? "Use a chave só no servidor (rota de API ou Server Action). Variáveis com prefixo NEXT_PUBLIC_ vão para o navegador."
            : "Mova o uso da chave para um backend ou função serverless. Variáveis VITE_* e REACT_APP_* vão para o navegador.",
          "Refaça o build e o deploy e use Atualizar verificação.",
        ],
      };
    case "security.xmlrpc_exposed":
      if (id !== "cpanel") return null;
      return {
        id,
        title: FIX_GUIDE_TITLE[id],
        steps: HTACCESS_STEPS,
        code: `<Files "xmlrpc.php">\n  Require all denied\n</Files>`,
      };
    case "security.py_werkzeug_console":
    case "security.py_django_debug":
      if (id !== "python") return null;
      return {
        id,
        title: FIX_GUIDE_TITLE[id],
        steps: [
          "Em produção o modo debug precisa estar desligado e o app servido por Gunicorn/uWSGI (nunca pelo runserver ou app.run).",
          "Troque a SECRET_KEY e senhas se a tela de erro já foi pública.",
        ],
        code: rule === "security.py_django_debug" ? "# settings.py\nDEBUG = False\nALLOWED_HOSTS = [\"seudominio.com\"]" : "# Flask\napp.run(debug=False)  # ou: FLASK_DEBUG=0",
      };
    case "security.py_docs_open":
      if (id !== "python") return null;
      return {
        id,
        title: FIX_GUIDE_TITLE[id],
        steps: ["Se a API não é pública, desligue a documentação em produção ou proteja com login."],
        code: "# FastAPI\napp = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)",
      };
    case "security.py_admin_exposed":
      if (id !== "python") return null;
      return {
        id,
        title: FIX_GUIDE_TITLE[id],
        steps: ["Mude o endereço do admin e restrinja por IP/VPN (ou autenticação extra no nginx)."],
        code: "# urls.py\npath(\"painel-interno-x7/\", admin.site.urls),",
      };
    case "security.https_redirect_missing":
      if (id === "cpanel")
        return {
          id,
          title: FIX_GUIDE_TITLE[id],
          steps: HTACCESS_STEPS,
          code: `RewriteEngine On\nRewriteCond %{HTTPS} off\nRewriteRule ^(.*)$ https://%{HTTP_HOST}/$1 [L,R=301]`,
        };
      if (id === "hostinger_node")
        return { id, title: FIX_GUIDE_TITLE[id], steps: ["No hPanel, abra o domínio e ative \"Forçar HTTPS\" em SSL."] };
      return null;
    default:
      return null;
  }
}

/** Guias de "Como corrigir" para uma regra, na ordem da plataforma detectada. Vazio = sem bloco. */
export function getFixGuides(ruleKey: string, platforms: SecurityPlatform[]): FixGuide[] {
  return guidesForPlatforms(platforms)
    .map((id) => guideFor(ruleKey, id))
    .filter((g): g is FixGuide => g !== null);
}
