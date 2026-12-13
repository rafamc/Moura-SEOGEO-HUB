# Prompt Pronto para Google Stitch — Moura Content Hub

Cole este prompt diretamente no **Google Stitch** para gerar e refinar visualmente as 5 telas do **Moura Content Hub** preservando exatamente a identidade editorial da marca de Rafael Moura e o escopo estrito da Ficha SITE.

---

```text
Create a high-craft, senior editorial SaaS web application in Brazilian Portuguese (pt-BR) named "Moura Content Hub" for a senior UX/UI and WordPress specialist (Rafael Moura Digital — rafaelmoura.net) who monitors organic search performance (Google Search Console), lead conversions (GA4), AI search visibility (GEO), editorial silos, and technical SEO audits for his own site and pilot clients.

VISUAL IDENTITY & DESIGN TOKENS (STRICT):
- Primary color (Mar Fundo): #234048 — left navigation sidebar, primary headings, primary chart series, key badges.
- Accent color (Âmbar): #D77E36 — primary CTA buttons, critical alert accents, active nav indicator, conversion highlights.
- Canvas background (Céu Alto): #FBF7F1 — warm editorial paper canvas across the entire workspace.
- Card surface: #FFFFFF with crisp 1px subtle border rgba(35, 64, 72, 0.14), 12px border radius, ultra-subtle elevation.
- Typography:
  - Headings / Page Titles / Brand Wordmark: Fraunces (editorial optical serif, semibold, tight tracking).
  - UI, Tables, Controls, Tabular Numbers: Geist Sans with `font-variant-numeric: tabular-nums`.
  - Slugs, URLs, Regex, Event Names: Geist Mono.
- Aesthetic tone: calm, authoritative, senior editorial workbench — zero marketing fluff, zero neon gradients, zero vanity KPI clutter, high data legibility, generous breathing room.

GLOBAL LAYOUT & SHELL:
- Fixed 240px left sidebar in Mar Fundo (#234048) with:
  - Wordmark "Moura Content Hub" + subtitle "Ficha SITE · SEO & GEO".
  - Site Selector dropdown: "rafaelmoura.net" and "alinefrancis.com.br".
  - 6 navigation items:
    1. Painel Principal (/)
    2. Silos & Pautas (/conteudo)
    3. Outbound & Diagnósticos (/outbound)
    4. Auditoria SEO/GEO (/auditoria)
    5. Looker Studio (/looker)
    6. Dados & Marcos (/dados)
- Sticky top bar on #FBF7F1 with active site breadcrumb and a prominent segmented View Mode Switcher:
  - "Visão Estratégica (10)" vs "Visão Cliente (4)".

SCREEN 1 — Painel Principal (/):
- Top operational strip (3 cards):
  1. Cadência Editorial (Terça e Quinta): posts in last 30 days, last published article date/title, scheduled pautas vs Caixa de Ideias count.
  2. Red Flags SEO/GEO: open Critical / High / Medium counts linking to /auditoria.
  3. Marcos Históricos: compact list of real dates (19/08 AIOS/Burst, 26/10 Hero Home, 16/11 54 regras 301, 20/12 Site novo).
- Commercial & Collection Alarm banner (subtle #D77E36 accent border) warning about pricing divergence on /manutencao-wordpress/ and GA4 live firing verification.
- Empty-state card when no real CSV is imported: "Aguardando importação dos CSVs do Search Console e GA4" with two actions: "Importar CSVs do GSC e GA4" (#234048) and "Carregar dataset de demonstração (fictício)" (#D77E36 outline). When demo is active, show an unmistakable top banner "DADOS FICTÍCIOS DE DEMO" with a "Limpar dados demo" button.
- STRICTLY 10 METRICS ONLY in Visão Estratégica (never include total sessions, bounce rate, avg site-wide position, CWV, or backlinks):
  1. Cliques orgânicos: area chart with vertical dashed timeline milestone lines (site_annotations) and an automatic data-noise callout for collection events.
  2. Cliques sem marca vs. com marca: split KPI cards + proportional horizontal stacked bar + active regex pill (/rafael\s*moura|moura\s*digital/i).
  3. Consultas em posição 8 a 20 (oportunidades, com toggle rápido Pos 8–20 / Pos 4–15): compact table (Consulta, Posição badge, Impressões, Cliques, botão "Gerar Pauta" que leva ao Motor Multicanal em /conteudo).
  4. Posição das consultas-alvo: tracked keyword table with Silo, current position, delta vs previous period, and clicks.
  5. CTR em páginas com alta impressão: table highlighting low-CTR title opportunities in amber.
  6. Maiores altas e quedas por página: side-by-side two-column card comparing top risers (+delta) and top fallers (-delta).
  7. Páginas com primeira impressão: clean list of newly indexed/visible URLs with clicks and impressions.
  8. Eventos de contato (GA4): big total + GA4 Reliability Checklist Banner (X/4 confirmed) + 3 clean cards for clique_whatsapp, generate_lead, lead_contato_site.
  9. Contato por página de entrada: table mapping landing page URL + post title to WhatsApp & form conversions.
  10. Sessões vindas de IAs (GEO): horizontal bar chart (chatgpt.com, perplexity.ai, claude.ai, gemini.google.com) + explicit measurement note that mobile app traffic falls into Direct + optional AI Overviews / AI Mode GSC sub-panel.
- When switched to "Visão Cliente (4)", hide all SEO jargon and render ONLY 4 clean executive cards: Cliques vindos do Google, Páginas que mais cresceram e caíram, Páginas novas no Google, and Contatos gerados pelo site.

SCREEN 2 — Silos, Motor Multicanal, Inventário & Pautas (/conteudo):
- Top action button in Âmbar (#D77E36): "Sincronizar WordPress".
- Silo cards grid split by role badge ("Tráfego" in #234048 vs "Autoridade" in soft #D77E36): Preço (highlight "FAQPage permitido"), Criação de Sites, SEO & Google, Manutenção, Local, Negócios & UX (hub /eu-faco-sites/), Autoridade.
- 2-Column Multichannel Content Engine (pre-filled from GSC Opportunity "Gerar Pauta"):
  - Left column: Briefing form (Tema/Keyword, URL de referência, Silo with schema rule hint, CTA principal: Diagnóstico Grátis / WhatsApp / Orçamento, "Gerar Estrutura" + "Salvar em Ideias").
  - Right column: Tabbed Markdown preview/editor (Blog SEO+GEO, LinkedIn Nativo, Carrossel), live word/char counter, and "Copiar Markdown" button.
- Two-column Pautas board obeying "sem data = ideia, com data = tarefa":
  - Left: Tarefas Planejadas (with scheduled Ter/Qui dates and status dropdown).
  - Right: Caixa de Ideias (undated ideas with quick inline date picker to promote to task).
- Full searchable 44-post inventory table with Silo selector, WordPress category chips, and amber "revisar taxonomia" badge for out-of-vocabulary categories.

SCREEN 3 — Hub Outbound & Diagnósticos (/outbound):
- 5 pipeline counter cards: Mapeado, Diagnóstico Enviado, Em Negociação, Fechado, Pausado.
- Inline lead creation form (Empresa/Lead, Segmento/Canal, Dor Identificada, Link do Diagnóstico /analisador/, Status, Próximo Passo + Data, Markdown opcional).
- Interactive prospecting table with inline status pill dropdown, clickable /analisador/ link, "Ver MD / Colar MD" button opening a clean modal to view, edit, copy, and save the full diagnostic Markdown.

SCREEN 3 — Auditoria Contínua SEO/GEO (/auditoria):
- Primary Âmbar CTA: "Auditar Site Agora" + inline URL input bar "Auditar URL específica" + "Validar URL" button.
- 4 summary counter cards: Críticos abertos, Altos abertos, Médios abertos, Resolvidos.
- Filter tabs (Pendentes, Abertas, Em correção, Resolvidas, Todas) + Severity filter.
- Editorial findings cards with severity pill, category tag, clickable monospace URL, clear description, "Ação recomendada" callout box, and 3-state workflow switcher (Aberta / Em correção / Resolvida).

SCREEN 4 — Looker Studio (/looker):
- Single-line configuration bar to save the per-site Looker Studio Embed URL.
- Collapsible setup guide summarizing the 3 native Looker connectors (GA4, GSC Site Impression, GSC URL Impression) and the "SEO + Conversão (Páginas)" Left Outer Join blend.
- Asymmetric 8/4 desktop split:
  - Left (8 cols): crisp framed Looker Studio iframe (or guided empty state explaining File -> Embed Report).
  - Right (4 cols): persistent Context Rail with "Alertas de Qualidade de Dados" (GA4 checklist status + commercial alarm) and vertical Timeline of site_annotations so the viewer never misreads chart shifts.

SCREEN 5 — Dados, Marcos & Configurações (/dados):
- Clean stacked workbench sections:
  1. Importador CSV (GSC Datas, GSC Páginas, GSC Consultas, GSC Aspecto da Pesquisa, GA4 Contatos, GA4 Sessões IA) with period selector, file upload + paste textarea, and normalization summary.
  2. Checklist de Confiabilidade GA4 (interactive checkboxes) + Brand Regex & WP REST endpoint inputs.
  3. Side-by-side CRUD cards for Marcos Históricos (site_annotations) and Aliases de URL (url_aliases clearly highlighting merge_metrics = 0 vs 1).
  4. 3-column CRUD row for Consultas-Alvo, Objeções do WhatsApp, and Taxonomia Controlada.
```
