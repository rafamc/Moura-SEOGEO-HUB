import type {
  AnnotationCategory,
  FindingSeverity,
  Ga4ChecklistItem,
  IntegrationProvider,
  IntegrationSeverity,
  PautaStatus,
  SiloRole,
} from "./types";

export const DEFAULT_GA4_CHECKLIST: Ga4ChecklistItem[] = [
  {
    id: "ga4_firing",
    label: "GA4 (G-8HJYSW6PN6) e GTM (GTM-WBKWC2FQ) disparando para visitantes não logados",
    checked: false,
    note: "Na auditoria de 08/12/2026 apenas o Burst Statistics disparou no carregamento ao vivo.",
  },
  {
    id: "whatsapp_key_event",
    label: "Evento clique_whatsapp marcado como Evento-Chave no GA4",
    checked: false,
    note: "Validar no DebugView o clique no botão flutuante e CTAs de artigos.",
  },
  {
    id: "cf7_lead_events",
    label: "Eventos generate_lead e lead_contato_site configurados para Contact Form 7",
    checked: false,
    note: "Cobrir /contato/, /contato/orcamento/ e /contato/briefing/.",
  },
  {
    id: "hostname_bot_filter",
    label: "Filtro de hostname (rafaelmoura.net) e exclusão de tráfego interno/robôs ativos",
    checked: false,
    note: "Evita distorção por acessos de staging, preview e bots.",
  },
];

export const SEED_SILOS: Array<{
  name: string;
  slug: string;
  role: SiloRole;
  hub_url: string;
  schema_rule: string;
  description: string;
}> = [
  {
    name: "Preço",
    slug: "preco",
    role: "trafego",
    hub_url: "/como-posso-te-ajudar/",
    schema_rule: "FAQPage permitido",
    description: "Consultas de orçamento, faixas de preço e decisão de investimento.",
  },
  {
    name: "Criação de Sites",
    slug: "criacao-de-sites",
    role: "trafego",
    hub_url: "/como-posso-te-ajudar/",
    schema_rule: "BlogPosting padrão (sem FAQPage)",
    description: "Fundo e meio de funil sobre projetos sob medida, briefing, plataformas e conversão.",
  },
  {
    name: "SEO & Google",
    slug: "seo-e-google",
    role: "trafego",
    hub_url: "/como-posso-te-ajudar/google-business-profile/",
    schema_rule: "BlogPosting padrão (sem FAQPage)",
    description: "Visibilidade orgânica, Google Maps, avaliações e fundamentos de SEO.",
  },
  {
    name: "Manutenção",
    slug: "manutencao",
    role: "trafego",
    hub_url: "/manutencao-wordpress/",
    schema_rule: "BlogPosting padrão (sem FAQPage)",
    description: "Planos de cuidado, backup, segurança, remoção de malware e velocidade WordPress.",
  },
  {
    name: "Local",
    slug: "local",
    role: "trafego",
    hub_url: "/web-designer-sul-de-minas-gerais/",
    schema_rule: "BlogPosting padrão (sem FAQPage)",
    description: "Páginas e artigos regionais para Sul de Minas (Varginha, Itajubá, Pouso Alegre) e Florianópolis.",
  },
  {
    name: "Negócios & UX",
    slug: "negocios-e-ux",
    role: "autoridade",
    hub_url: "/eu-faco-sites/",
    schema_rule: "BlogPosting padrão (sem FAQPage)",
    description: "Arquitetura da informação, usabilidade, microcopy e conversão consultiva.",
  },
  {
    name: "Autoridade",
    slug: "autoridade",
    role: "autoridade",
    hub_url: "/eu-faco-sites/",
    schema_rule: "BlogPosting padrão (sem FAQPage)",
    description: "Bastidores reais, cases, diagnóstico sênior e posicionamento de 25 anos de mercado.",
  },
];

export const CONTROLLED_CATEGORIES = new Set([
  "Preço",
  "Criação de Sites",
  "SEO & Google",
  "Manutenção",
  "Local",
  "Negócios & UX",
  "Autoridade",
]);

export interface SeedPostInput {
  date: string; // YYYY-MM-DD
  categories: string[];
  title: string;
  slug: string;
  siloSlug: string;
}

// Todos os 44 artigos reais de rafaelmoura.net (mapeamento-rafaelmoura-net.md)
export const SEED_POSTS: SeedPostInput[] = [
  {
    date: "2026-11-19",
    categories: ["Criação de Sites"],
    title: "Briefing de site: o que o cliente precisa entregar antes do layout",
    slug: "/blog/briefing-de-site-o-que-entregar-antes-do-layout/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-11-10",
    categories: ["SEO & Google"],
    title: "Avaliações no Google: como pedir e responder sem forçar",
    slug: "/blog/avaliacoes-no-google-como-pedir-e-responder/",
    siloSlug: "seo-e-google",
  },
  {
    date: "2026-11-04",
    categories: ["Preço"],
    title: "Orçamento de site: 7 perguntas antes de fechar",
    slug: "/blog/orcamento-de-site-7-perguntas-antes-de-fechar/",
    siloSlug: "preco",
  },
  {
    date: "2026-10-28",
    categories: ["Autoridade"],
    title: "Analisador de SEO: como ler o relatório (o que aprendi rodando o meu)",
    slug: "/blog/analisador-de-seo-como-ler-o-relatorio/",
    siloSlug: "autoridade",
  },
  {
    date: "2026-09-21",
    categories: ["Criação de Sites"],
    title: "Criar site com inteligência artificial: riscos, cuidados e quando vale a pena",
    slug: "/blog/criar-site-com-inteligencia-artificial/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-09-21",
    categories: ["Criação de Sites"],
    title: "Confiança É um Recurso de Design: Credibilidade nos Primeiros Segundos",
    slug: "/blog/sinais-de-confianca-em-site/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-09-14",
    categories: ["Criação de Sites"],
    title: "Lei de Hick: Por Que Menos Opções no Site Fecham Mais Negócio",
    slug: "/blog/lei-de-hick-menos-opcoes-fecham-mais-negocio/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-09-14",
    categories: ["Negócios & UX"],
    title: "Arquitetura da Informação: o Mapa Invisível Que Decide a Conversão",
    slug: "/blog/arquitetura-da-informacao-mapa-invisivel-conversao/",
    siloSlug: "negocios-e-ux",
  },
  {
    date: "2026-09-08",
    categories: ["Negócios & UX"],
    title: "Abandono de Formulário de Contato",
    slug: "/blog/abandono-formulario-de-contato/",
    siloSlug: "negocios-e-ux",
  },
  {
    date: "2026-09-08",
    categories: ["Negócios & UX"],
    title: "Microcopy: O Texto Que Fecha Orçamento",
    slug: "/blog/microcopy-fecha-ou-perde-orcamento/",
    siloSlug: "negocios-e-ux",
  },
  {
    date: "2026-09-04",
    categories: ["Negócios & UX"],
    title: "Heurísticas de Usabilidade",
    slug: "/blog/heuristicas-de-usabilidade/",
    siloSlug: "negocios-e-ux",
  },
  {
    date: "2026-08-22",
    categories: ["Manutenção"],
    title: "Backup Automático: o que Acontece se o Site Cair?",
    slug: "/blog/backup-automatico-o-que-acontece-se-o-site-cair/",
    siloSlug: "manutencao",
  },
  {
    date: "2026-08-18",
    categories: ["Performance"],
    title: "Design Bonito e Site Rápido: É Possível Ter os Dois?",
    slug: "/blog/design-bonito-site-rapido/",
    siloSlug: "manutencao",
  },
  {
    date: "2026-08-16",
    categories: ["Criação de Sites", "Dev Web", "Web Design", "WP"],
    title: "Contratar Desenvolvedor WordPress Sênior vs Agência",
    slug: "/blog/desenvolvedor-senior-vs-agencia-sites/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-08-16",
    categories: ["Criação de Sites", "Dev Web"],
    title: "Redesenhar Site Institucional B2B | Modernize sua Marca",
    slug: "/blog/reformulacao-site-corporativo/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-08-16",
    categories: ["Manutenção WP", "Segurança"],
    title: "Como Remover Malware de Site WordPress com Segurança",
    slug: "/blog/remover-malware-site-wordpress/",
    siloSlug: "manutencao",
  },
  {
    date: "2026-08-16",
    categories: ["Criação de Sites", "Manutenção"],
    title: "Migrar Site Wix para WordPress Profissional: Pare de Perder Vendas",
    slug: "/blog/migrar-wix-para-wordpress-profissional/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-08-16",
    categories: ["Manutenção", "Manutenção WP"],
    title: "Desenvolvedor Sumiu? Como Recuperar Acesso ao WordPress",
    slug: "/blog/recuperar-acesso-painel-wordpress/",
    siloSlug: "manutencao",
  },
  {
    date: "2026-08-13",
    categories: ["SEO & Google"],
    title: "Quanto Tempo Leva Pra Aparecer no Google?",
    slug: "/blog/quanto-tempo-para-aparecer-no-google/",
    siloSlug: "seo-e-google",
  },
  {
    date: "2026-08-11",
    categories: ["Performance"],
    title: "Testei Meu Site e a Nota Veio Baixa?",
    slug: "/blog/testei-meu-site-nota-baixa/",
    siloSlug: "manutencao",
  },
  {
    date: "2026-08-09",
    categories: ["Criação de Sites"],
    title: "Site Institucional Ainda Vale a Pena?",
    slug: "/blog/site-institucional-ainda-vale-a-pena/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-08-08",
    categories: ["Criação de Sites"],
    title: "Quantas Cores um Site Deveria Ter?",
    slug: "/blog/quantas-cores-site-deveria-ter/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-08-05",
    categories: ["Criação de Sites", "Dev Web", "Web Design"],
    title: "Quanto Tempo Leva para Criar um Site Profissional",
    slug: "/blog/quanto-tempo-leva-para-criar-um-site/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-07-28",
    categories: ["Dev Web", "Preço", "Web Design"],
    title: "Site Institucional, Landing Page ou Loja Virtual: o Que Muda no Preço",
    slug: "/blog/tipos-de-site-e-quanto-custa-cada-um/",
    siloSlug: "preco",
  },
  {
    date: "2026-05-20",
    categories: ["Autoridade"],
    title: "Como fui contratado sem mandar currículo — e o que aprendi",
    slug: "/blog/contratado-sem-curriculo-presenca-profissional/",
    siloSlug: "autoridade",
  },
  {
    date: "2026-05-10",
    categories: ["Autoridade"],
    title: "O que acontece quando você para de tentar se destacar",
    slug: "/blog/reconhecimento-profissional-trabalho-bem-feito/",
    siloSlug: "autoridade",
  },
  {
    date: "2026-05-01",
    categories: ["Autoridade"],
    title: "Diagnóstico no Primeiro Dia: O Que Aprendi Sobre Resolver Problemas",
    slug: "/blog/diagnostico-no-primeiro-dia-o-que-aprendi-sobre-resolver-problemas-de-verdade/",
    siloSlug: "autoridade",
  },
  {
    date: "2026-04-20",
    categories: ["Dev Web", "Otimização", "Performance", "Segurança", "WP"],
    title: "Manutenção WordPress: o que está incluso e quanto custa",
    slug: "/blog/manutencao-wordpress-o-que-esta-incluso-quanto-custa/",
    siloSlug: "manutencao",
  },
  {
    date: "2026-02-27",
    categories: ["Performance"],
    title: "O que é velocidade de site e como ela é medida",
    slug: "/blog/o-que-e-velocidade-de-site/",
    siloSlug: "manutencao",
  },
  {
    date: "2026-02-21",
    categories: ["SEO & Google"],
    title: "Como Funciona o SEO: Guia para Quem Está Começando",
    slug: "/blog/como-funciona-o-seo/",
    siloSlug: "seo-e-google",
  },
  {
    date: "2026-02-21",
    categories: ["Local"],
    title: "Por que empresas de Varginha precisam de um site profissional?",
    slug: "/blog/por-que-empresas-de-varginha-precisam-de-um-site-profissional/",
    siloSlug: "local",
  },
  {
    date: "2026-02-06",
    categories: ["Autoridade"],
    title: "Case Você Certificado: de Site Amador a Plataforma de Vendas (Redesign)",
    slug: "/blog/case-aws-redesign-wordpress-hotmart/",
    siloSlug: "autoridade",
  },
  {
    date: "2026-01-21",
    categories: ["Manutenção"],
    title: "Lancei Meu Site, e Agora? Por Que Sites Abandonados Param de Vender",
    slug: "/blog/importancia-manutencao-site-planos-cuidado/",
    siloSlug: "manutencao",
  },
  {
    date: "2026-01-21",
    categories: ["SEO & Google"],
    title: "Como Aparecer no Google Maps na Frente do Concorrente: o Guia de SEO Local",
    slug: "/blog/como-aparecer-google-maps-frente-concorrente/",
    siloSlug: "seo-e-google",
  },
  {
    date: "2026-01-21",
    categories: ["Criação de Sites"],
    title: "Meus anúncios no Google não vendem! O problema pode ser sua Landing Page",
    slug: "/blog/anuncios-google-nao-vendem-landing-page/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-01-21",
    categories: ["Performance"],
    title: "Site Lento é Prejuízo: Quanto Você Perde por Cada Segundo de Espera?",
    slug: "/blog/site-lento-prejuizo-como-resolver/",
    siloSlug: "manutencao",
  },
  {
    date: "2026-01-21",
    categories: ["Criação de Sites"],
    title: "Meu site tem visitas, mas não vende: Onde estou errando?",
    slug: "/blog/site-tem-visitas-mas-nao-vende/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-01-18",
    categories: ["Manutenção"],
    title: "Seu site está seguro? A importância do backup automático e segurança proativa",
    slug: "/blog/importancia-site-seguro-backup-automatico/",
    siloSlug: "manutencao",
  },
  {
    date: "2026-01-18",
    categories: ["SEO & Google"],
    title: "O que é SEO e como colocar seu site na primeira página do Google em 2026",
    slug: "/blog/o-que-e-seo-primeira-pagina-google/",
    siloSlug: "seo-e-google",
  },
  {
    date: "2026-01-18",
    categories: ["Criação de Sites"],
    title: "Por que sua empresa precisa de um site (além do Instagram) em 2026",
    slug: "/blog/por-que-ter-site-alem-do-instagram/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-01-17",
    categories: ["Criação de Sites"],
    title: "Wix ou WordPress: Qual a melhor plataforma para o seu site em 2026?",
    slug: "/blog/wix-ou-wordpress-qual-escolher/",
    siloSlug: "criacao-de-sites",
  },
  {
    date: "2026-01-17",
    categories: ["Web Design"],
    title: "Quanto Custa Criar um Site em 2026? As Faixas de Preço Reais no Brasil",
    slug: "/blog/quanto-custa-criar-site/",
    siloSlug: "preco",
  },
  {
    date: "2026-01-01",
    categories: ["Local"],
    title: "Criação de Sites em Itajubá: o que empresas tecnológicas precisam saber",
    slug: "/blog/criacao-de-sites-em-itajuba/",
    siloSlug: "local",
  },
  {
    date: "2025-10-21",
    categories: ["Local"],
    title: "Web designer em Pouso Alegre: como escolher o certo para a sua empresa",
    slug: "/blog/web-designer-em-pouso-alegre/",
    siloSlug: "local",
  },
];

export const SEED_ANNOTATIONS: Array<{
  event_date: string;
  category: AnnotationCategory;
  title: string;
  description: string;
  impact_note: string;
}> = [
  {
    event_date: "2026-08-19",
    category: "coleta",
    title: "Bloqueio AIOS no admin-ajax do Burst e purge LiteSpeed",
    description:
      "Bloqueio AIOS sobre admin-ajax do Burst e purge LiteSpeed — checar ruído antes de concluir queda de conteúdo.",
    impact_note: "Possível distorção de coleta local/Burst no período.",
  },
  {
    event_date: "2026-10-26",
    category: "layout",
    title: "Troca proposital do hero da home",
    description: "Troca proposital do hero da home para medir conversão.",
    impact_note: "Comparar cliques no WhatsApp e envios de formulário antes/depois.",
  },
  {
    event_date: "2026-11-16",
    category: "seo",
    title: "Aplicação das 54 regras 301 (/slug/ -> /blog/slug/)",
    description: "Aplicação das 54 regras 301 (/slug/ -> /blog/slug/), teste 54/54 OK.",
    impact_note: "Oscilação temporária de reindexação esperada no Search Console.",
  },
  {
    event_date: "2026-12-20",
    category: "migracao",
    title: "Previsão de lançamento do site novo (Elementor/PixelPierNYC)",
    description:
      "Previsão de lançamento do site novo (Elementor/PixelPierNYC) mantendo /blog/ e 54 regras 301.",
    impact_note: "Validar GA4, JSON-LD, llms.txt e sitemap no dia do go-live.",
  },
];

export const SEED_AUDIT_FINDINGS: Array<{
  severity: FindingSeverity;
  category: string;
  url: string;
  title: string;
  details: string;
  recommendation: string;
}> = [
  {
    severity: "critico",
    category: "JSON-LD",
    url: "/blog/briefing-de-site-o-que-entregar-antes-do-layout/",
    title: "Rascunho editorial interno vazado em application/ld+json + link claudeusercontent.com",
    details:
      "Tag application/ld+json contém rascunho editorial interno (status: rascunho, prompts_imagem), link vazado para claudeusercontent.com/contato/orcamento/ e CTA com texto trocado ('Pedir a análise do meu perfil').",
    recommendation:
      "Remover o bloco JSON de rascunho, corrigir o link para https://rafaelmoura.net/contato/orcamento/ e ajustar o texto do CTA para o contexto de briefing.",
  },
  {
    severity: "critico",
    category: "JSON-LD",
    url: "/blog/quanto-custa-criar-site/",
    title: "Bloco JSON-LD inválido misturando BlogPosting, texto plano e FAQPage",
    details:
      "Bloco application/ld+json inválido misturando BlogPosting, texto plano ('Bloco FAQPage adicional...') e FAQPage na mesma tag, além de mainEntityOfPage sem /blog/.",
    recommendation:
      "Separar BlogPosting e FAQPage (permitido no silo Preço) em tags <script type=\"application/ld+json\"> distintas e corrigir mainEntityOfPage para incluir /blog/.",
  },
  {
    severity: "critico",
    category: "Coleta GA4",
    url: "/",
    title: "GA4 e GTM não dispararam no carregamento ao vivo",
    details:
      "No carregamento ao vivo apenas Burst Statistics disparou; GA4 (G-8HJYSW6PN6) e GTM (GTM-WBKWC2FQ) não dispararam e clique_whatsapp como evento-chave + filtro de robô/hostname ainda não foram confirmados.",
    recommendation:
      "Revisar Site Kit / GTM para visitantes não logados, testar clique_whatsapp no DebugView e ativar filtro de hostname.",
  },
  {
    severity: "alto",
    category: "GEO / llms.txt",
    url: "/llms.txt",
    title: "Yoast prioriza 4 páginas jurídicas em ## Páginas no llms.txt",
    details:
      "Yoast exibe 4 páginas jurídicas (Privacidade, Termos, Cancelamento, Condições) em ## Páginas em vez das páginas comerciais e /diagnostico-de-site-gratis/.",
    recommendation:
      "Curar /llms.txt priorizando /eu-faco-sites/, /como-posso-te-ajudar/, /manutencao-wordpress/, /diagnostico-de-site-gratis/ e /contato/orcamento/.",
  },
  {
    severity: "alto",
    category: "Indexação",
    url: "/sitemap_index.xml",
    title: "attachment-sitemap.xml expõe 365 páginas rasas de mídia (64% do sitemap)",
    details:
      "365 páginas de anexo de mídia estão indexáveis no sitemap, gerando bloat de rastreamento.",
    recommendation:
      "Desabilitar páginas de anexo no Yoast SEO (redirecionando anexos para o arquivo/post) e regenerar o sitemap.",
  },
  {
    severity: "medio",
    category: "SEO Técnico",
    url: "/como-posso-te-ajudar/",
    title: "H1 ausente/vazio no DOM inicial e #footer-widgets vazio",
    details:
      "A página comercial principal /como-posso-te-ajudar/ apresentou <h1> ausente ou vazio no DOM inicial e #footer-widgets sem conteúdo.",
    recommendation:
      "Definir um único <h1> claro com a proposta de valor da página e revisar a estrutura de rodapé na migração.",
  },
  {
    severity: "medio",
    category: "Taxonomia",
    url: "/blog/",
    title: "Categorias sobrepostas e 74 tags para 44 artigos",
    details:
      "Categorias sobrepostas (Manutenção vs Manutenção WordPress; Segurança vs Segurança de Site; Performance/Dev Web/WP) e 74 tags para 44 posts.",
    recommendation:
      "Consolidar todas as categorias nos 7 silos controlados e podar tags sem volume editorial.",
  },
  {
    severity: "medio",
    category: "Comercial",
    url: "/manutencao-wordpress/",
    title: "Preço no ar diverge das faixas vigentes de manutenção",
    details:
      "Preço no ar em /manutencao-wordpress/ (R$ 297/mês) diverge das faixas vigentes (R$ 650 / R$ 1.180 / R$ 1.600).",
    recommendation:
      "Atualizar a tabela de planos para as faixas vigentes antes de impulsionar artigos do silo Manutenção.",
  },
];

export const SEED_PAUTAS: Array<{
  title: string;
  siloSlug: string;
  target_query: string;
  status: PautaStatus;
  scheduled_date: string | null;
  notes: string;
}> = [
  {
    title: "Quanto custa manter um site WordPress profissional em 2026 (e o que entra nos planos)",
    siloSlug: "preco",
    target_query: "quanto custa manutencao wordpress",
    status: "planejada",
    scheduled_date: "2026-12-10",
    notes: "Alinhar às novas faixas vigentes (R$ 650 / R$ 1.180 / R$ 1.600). Silo Preço: FAQPage permitido.",
  },
  {
    title: "Checklist de migração de site sem perder posições no Google (caso real das 54 regras 301)",
    siloSlug: "autoridade",
    target_query: "migracao de site sem perder seo",
    status: "planejada",
    scheduled_date: "2026-12-15",
    notes: "Bastidor real da migração Salient -> Elementor/PixelPierNYC preservando /blog/ e 301s.",
  },
  {
    title: "Criação de sites em Florianópolis: o que avaliar antes de fechar contrato",
    siloSlug: "local",
    target_query: "criacao de sites em florianopolis",
    status: "planejada",
    scheduled_date: "2026-12-17",
    notes: "Expandir cobertura regional para SC além do Sul de Minas.",
  },
  {
    title: "Como saber se o seu Google Analytics 4 está coletando leads de verdade",
    siloSlug: "seo-e-google",
    target_query: "como verificar ga4 funcionando",
    status: "ideia",
    scheduled_date: null,
    notes: "Sem data = caixa de ideias. Nasce do achado real do Site Kit / Burst.",
  },
  {
    title: "Por que sites lentos perdem pedidos no WhatsApp mesmo com tráfego pago",
    siloSlug: "negocios-e-ux",
    target_query: "site lento perde clientes",
    status: "ideia",
    scheduled_date: null,
    notes: "Sem data = caixa de ideias. Conectar com Diagnóstico de Site Grátis.",
  },
  {
    title: "Site sob medida vs template pronto: quando o barato sai caro no B2B",
    siloSlug: "criacao-de-sites",
    target_query: "site sob medida ou template",
    status: "ideia",
    scheduled_date: null,
    notes: "Sem data = caixa de ideias. Responder objeção recorrente de orçamento no WhatsApp.",
  },
  {
    title: "Como preparar seu site para ser citado pelo ChatGPT e Perplexity (GEO na prática)",
    siloSlug: "seo-e-google",
    target_query: "como aparecer no chatgpt geo",
    status: "ideia",
    scheduled_date: null,
    notes: "Sem data = caixa de ideias. Usar aprendizados de llms.txt e JSON-LD válido.",
  },
];

export const SEED_TARGET_QUERIES: Array<{
  query: string;
  siloSlug: string;
  target_url: string;
}> = [
  {
    query: "quanto custa criar um site",
    siloSlug: "preco",
    target_url: "/blog/quanto-custa-criar-site/",
  },
  {
    query: "orcamento de site",
    siloSlug: "preco",
    target_url: "/blog/orcamento-de-site-7-perguntas-antes-de-fechar/",
  },
  {
    query: "manutencao wordpress",
    siloSlug: "manutencao",
    target_url: "/manutencao-wordpress/",
  },
  {
    query: "briefing de site",
    siloSlug: "criacao-de-sites",
    target_url: "/blog/briefing-de-site-o-que-entregar-antes-do-layout/",
  },
  {
    query: "como aparecer no google maps",
    siloSlug: "seo-e-google",
    target_url: "/blog/como-aparecer-google-maps-frente-concorrente/",
  },
  {
    query: "web designer sul de minas",
    siloSlug: "local",
    target_url: "/web-designer-sul-de-minas-gerais/",
  },
  {
    query: "diagnostico de site gratis",
    siloSlug: "criacao-de-sites",
    target_url: "/diagnostico-de-site-gratis/",
  },
  {
    query: "desenvolvedor wordpress senior",
    siloSlug: "criacao-de-sites",
    target_url: "/blog/desenvolvedor-senior-vs-agencia-sites/",
  },
];

export const SEED_OBJECTIONS: Array<{
  objection: string;
  siloSlug: string;
  frequency: number;
  pauta_idea: string;
}> = [
  {
    objection: "Por que pagar manutenção mensal se o site já está no ar?",
    siloSlug: "manutencao",
    frequency: 6,
    pauta_idea: "O que quebra em um WordPress sem cuidado em 90 dias (com exemplos reais)",
  },
  {
    objection: "Recebi um orçamento de site muito mais barato de agência ou freelancer",
    siloSlug: "preco",
    frequency: 5,
    pauta_idea: "Comparativo transparente: o que muda entre site de R$ 1.500 e projeto sob medida",
  },
  {
    objection: "Já vendo pelo Instagram, preciso mesmo investir em site agora?",
    siloSlug: "criacao-de-sites",
    frequency: 4,
    pauta_idea: "Atualizar post /blog/por-que-ter-site-alem-do-instagram/ com dados de busca no Google e IA",
  },
  {
    objection: "Quanto tempo depois do lançamento o site começa a trazer clientes no Google?",
    siloSlug: "seo-e-google",
    frequency: 4,
    pauta_idea: "Reforçar link interno entre /blog/quanto-tempo-para-aparecer-no-google/ e /diagnostico-de-site-gratis/",
  },
];

export interface IntegrationTaskSeed {
  task_key: string;
  provider: IntegrationProvider;
  severity: IntegrationSeverity;
  title: string;
  description: string;
  recommended_action: string;
}

export const DEFAULT_INTEGRATION_TASKS: IntegrationTaskSeed[] = [
  {
    task_key: "gcp_apis",
    provider: "Google Cloud",
    severity: "critico",
    title: "Ativar GA4 Data API e Search Console API no projeto GCP",
    description:
      "As duas APIs precisam estar habilitadas no projeto do Google Cloud para permitir coleta automatizada de sessões, eventos de contato e cliques orgânicos.",
    recommended_action:
      "Acesse console.cloud.google.com → APIs e serviços → Biblioteca → ativar Google Analytics Data API e Google Search Console API.",
  },
  {
    task_key: "gcp_service_account",
    provider: "Google Cloud",
    severity: "critico",
    title: "Conectar Conta Google via OAuth 2.0 (GA4 + Search Console)",
    description:
      "A conexão OAuth 2.0 autoriza a leitura segura e criptografada (AES-256-GCM) do GA4 e do Google Search Console para este site sem subir arquivos de chave.",
    recommended_action:
      "Acesse /onboarding e clique em Conectar Conta Google para autorizar leitura (analytics.readonly + webmasters.readonly).",
  },
  {
    task_key: "ga4_access",
    provider: "GA4",
    severity: "critico",
    title: "Liberar Visualizador no GA4 e configurar Property ID numérico",
    description:
      "A Data API do GA4 exige o Property ID numérico (aprox. 9 dígitos) e permissão mínima de Visualizador para o client_email da Service Account.",
    recommended_action:
      "GA4 → Administrador → Gerenciamento de acesso à propriedade → Adicionar usuários (desmarcar notificação) com o client_email do JSON + preencher GA4_PROPERTY_ID (9 dígitos numéricos, não o G-...).",
  },
  {
    task_key: "ga4_quality",
    provider: "GA4",
    severity: "critico",
    title: "Confirmar clique_whatsapp como evento-chave, filtro robô/hostname e disparo na Home",
    description:
      "Garante que os eventos de conversão e sessões orgânicas coletados pelo GA4 são confiáveis para tomada de decisão e relatórios ao cliente.",
    recommended_action:
      "Validar no GTM (GTM-WBKWC2FQ) / Site Kit se o GA4 dispara para visitantes deslogados e confirmar os 4 itens no checklist de confiabilidade em /dados.",
  },
  {
    task_key: "gsc_access",
    provider: "Search Console",
    severity: "critico",
    title: "Conceder acesso ao client_email no Search Console",
    description:
      "Permite ler desempenho de consultas, páginas, CTR e comparativos de período diretamente da propriedade do site no Search Console.",
    recommended_action:
      "Search Console → Configurações → Usuários e permissões → Adicionar usuário com o client_email exato do JSON (se der 'não pertence a uma conta Google', conferir espaços e aguardar 2–5 min de propagação) e definir GSC_SITE_URL em .env.local.",
  },
  {
    task_key: "gsc_ai_overviews",
    provider: "Search Console",
    severity: "alto",
    title: "Validar coleta de AI Overviews / AI Mode (searchAppearance)",
    description:
      "Monitora aparições do site em recursos generativos e aspectos especiais da SERP para acompanhar evolução de GEO além do tráfego tradicional.",
    recommended_action:
      "Testar probe dimensions: [\"searchAppearance\"] após OAuth/Service Account ou importar o CSV do filtro Aspecto da Pesquisa em /dados.",
  },
  {
    task_key: "looker_embed",
    provider: "Looker Studio",
    severity: "medio",
    title: "Configurar URL de Embed e Blend SEO + Conversão no Looker Studio",
    description:
      "Centraliza o painel executivo compartilhável combinando impressões/cliques do GSC com eventos de contato do GA4 por Landing Page.",
    recommended_action:
      "Conectar GA4 + GSC Site Impression + GSC URL Impression, criar Left Outer Join por Landing Page e salvar a URL de embed em /looker.",
  },
  {
    task_key: "wp_rest_sync",
    provider: "WordPress",
    severity: "medio",
    title: "Validar sincronização WordPress REST API (wp-json/wp/v2)",
    description:
      "Mantém o inventário de artigos publicados, categorias, tags e a auditoria de vocabulário controlado sempre alinhados ao WordPress.",
    recommended_action:
      "Rodar 'Sincronizar WordPress' em /conteudo para atualizar o inventário de posts e a auditoria de taxonomia.",
  },
];
