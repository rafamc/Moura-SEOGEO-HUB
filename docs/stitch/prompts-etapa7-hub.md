# Etapa 7 — Prompts do Stitch para o Moura SEO/GEO Hub

**Como rodar:** crie UM projeto no Stitch. Rode o **Prompt 01** (cria o design system + a casca + a primeira tela). Depois, NO MESMO PROJETO, rode os prompts 02 a 12, um por vez, na ordem. Cada um gera uma tela nova reaproveitando o design system e a casca da 01.
Se alguma tela sair fora do padrão, peça no próprio Stitch: "refaça seguindo o design system Moura Hub e a casca da tela 01".

| # | Tela | Tipo |
|---|---|---|
| 01 | Painel Principal — Visão Estratégica (+ design system + casca) | existente |
| 02 | Painel Principal — Visão Cliente | existente |
| 03 | Painel Principal — Estado vazio | existente |
| 04 | Silos & Pautas (Conteúdo) | existente |
| 05 | Outbound & Diagnósticos | existente |
| 06 | Auditoria SEO/GEO | existente |
| 07 | Dados, Marcos & Configurações | existente |
| 08 | Onboarding & APIs | existente |
| 09 | Login | nova |
| 10 | Novo site em etapas | nova |
| 11 | Página 404 | nova |
| 12 | Painéis BI (substitui Looker Studio) | nova |

---

## PROMPT 01 — Design system + casca + Painel Principal (Visão Estratégica)

```
Atue como Diretor de Arte Sênior e Engenheiro Front-end especialista em interfaces de dados premium (dashboards editoriais, padrão Agência Moura Digital, 20+ anos de mercado).

OBJETIVO:
Criar o DESIGN SYSTEM e a PRIMEIRA TELA de alta fidelidade do "Moura SEO/GEO Hub": uma ferramenta interna (SaaS de uso diário) onde a agência acompanha SEO, GEO (visibilidade em IAs), conteúdo e prospecção dos sites de clientes. Não é landing page: é um painel de trabalho, denso de dados, que precisa ser bonito E legível por horas.

[🔴 REGRA CRÍTICA #1 — DESIGN SYSTEM PRIMEIRO]:
ANTES de desenhar, crie o design system "Moura Hub — Dark Glass Refinado" no painel de Design System do Stitch (NUNCA desenhado dentro da tela). Valores escritos, nada "a definir":
- CORES (hex + papel):
  canvas #0F1B1F (fundo da página) · painel sólido rgba(15,27,31,.72) sobre #111E23 · teal profundo #234048 (primária) · teal médio #1A2E36 · teal claro #3E7788 (fios fortes, gráficos) · texto #F4F7F6 · texto secundário #A8B5B3 · fio sutil rgba(255,255,255,.08) · fio de vidro rgba(255,255,255,.14) · ACENTO ÚNICO âmbar #D77E36 (botão principal, destaque, número em alta) · âmbar texto #F0A868 (texto âmbar sobre escuro, AA) · areia #E8D9C4 (só no gradiente do wordmark).
  Estados: alta/positivo = teal claro #7FB8C9; queda/atenção = âmbar #F0A868; crítico = âmbar sólido #D77E36 com texto #141A1C. PROIBIDO vermelho e verde para bom/ruim.
- TIPOGRAFIA: Geist (fallback Plus Jakarta Sans) em toda a UI. Geist Mono SÓ para URLs, slugs, regex e nomes de evento GA4. Pesos: títulos e numerais 300–400, rótulos 500. PROIBIDO font-semibold, font-bold, extrabold, black. Hierarquia só por TAMANHO. Escala: display 40px/300 (clamp 28–40px), H1 28px/400, H2 20px/400, H3 16px/500, corpo 14px/400, pequeno 13px, rótulo 12px/500 caixa-alta com tracking .08em, KPI 44px/300 com tabular-nums e unidade pequena (13px) ao lado.
- FORMA: boxes e cards 24px · controles e inputs 14px · botões, tags, chips e abas em pílula (9999px). Fio 1px. Sombra neutra e difusa 0 12px 40px rgba(0,0,0,.35) — nunca sombra colorida.
- ESPAÇO: grid de 12 colunas, gap 24px, conteúdo max 1280px, padding de página 32px, respiro entre faixas 32–40px.
- COMPONENTES: botão principal (pílula âmbar #D77E36, texto #141A1C, peso 500, seta → à direita), botão secundário (pílula contorno rgba(255,255,255,.18), texto claro), botão redondo com seta (ação terciária), tag/chip em pílula, card sólido, card de vidro 2.0, input escuro (fundo rgba(255,255,255,.04), fio rgba(255,255,255,.12), foco em âmbar), aba em pílula (ativa preenchida teal #234048), item de navegação, tabela com linhas de 48px separadas por fio sutil (sem zebra), tooltip de ajuda (?).

[🔴 REGRA CRÍTICA #2 — LINGUAGEM VISUAL: ENCAPSULADO EM GRID, VERSÃO ESCURA]:
- Grid disciplinado com boxes de cantos grandes e PESOS VISUAIS DESIGUAIS: em cada faixa, um box grande e dois menores; nunca uma grade uniforme de cards idênticos.
- Três materiais, nesta proporção: (a) painel SÓLIDO escuro para tabelas, gráficos e formulários (a maioria); (b) VIDRO 2.0 para os destaques (KPIs, box herói); (c) UM box "de luz" por tela — vidro sobre fotografia editorial com scrim — como protagonista.
- Fundo da página: canvas #0F1B1F com luz radial ESTÁTICA: radial-gradient(60% 50% at 12% 0%, rgba(62,119,136,.35), transparent 70%), radial-gradient(45% 40% at 95% 100%, rgba(215,126,54,.16), transparent 70%). Clima calmo e caloroso, nunca neon.
- No máximo 8 elementos com backdrop-blur por tela (conte!). Sem glow, sem neon, sem orb 3D, sem brilho colorido em volta de nada.
- Interface 100% em português do Brasil. Nomes de produto são permitidos: GA4, Search Console (GSC), Looker, WordPress, AI Overviews, AI Mode, SEO, GEO, CTR.

[🔴 REGRA CRÍTICA #3 — A CASCA (vale para TODAS as telas futuras; desenhe-a com cuidado)]:
- MENU LATERAL fixo, 248px, vidro escuro (rgba(15,27,31,.6) + blur 20px + fio direito rgba(255,255,255,.08)):
  topo: wordmark "MOURA HUB" em caixa-alta, peso 300, tracking .12em, com gradiente no texto (linear 100deg, #F4F7F6 → #E8D9C4 → #D77E36, background-clip:text); abaixo, rótulo pequeno "SEO · GEO · CONTEÚDO".
  bloco "Escopo ativo": nome do site ativo (rafaelmoura.net) com favicon redondo e chip "3 sites autorizados".
  navegação, nesta ordem: Painel Principal · Onboarding & APIs · Outbound & Diagnósticos · Silos & Pautas · Auditoria SEO/GEO · Painéis BI · Dados & Marcos. Cada item: ícone linear 18px + rótulo + ícone (?) de ajuda alinhado à DIREITA, em coluna própria, nunca sobre o texto. Rótulo SEMPRE em uma linha (whitespace-nowrap, reticências se faltar espaço). Item ativo: pílula preenchida teal #234048 com fio âmbar de 2px à esquerda. SEM barra de rolagem horizontal no menu.
  rodapé do menu: botão "Conectar Google" (secundário) e "Sair".
- TOPBAR fixa, 64px: breadcrumb "Hub / Painel Principal" (o último item é SEMPRE o nome da tela atual), seletor de site ativo (pílula com favicon + domínio + chevron), alternador em pílula "Visão Estratégica (10) | Visão Cliente (4)", botão principal "Adicionar cliente +". Sem avatar. No topo é transparente; ao rolar ganha vidro (classe rf-head, ver Regra #5).
- RODAPÉ discreto e CENTRALIZADO no fim do conteúdo: "MOURA HUB" pequeno com o mesmo gradiente e, abaixo, "© 2026 · Moura Digital".

[🔴 REGRA CRÍTICA #4 — CONTEÚDO REAL DA TELA 01: PAINEL PRINCIPAL, VISÃO ESTRATÉGICA]:
Site ativo: rafaelmoura.net. Período: "Últimos 28 dias vs. 28 anteriores". Use números plausíveis e coerentes entre si (são dados de exemplo de um site de agência pequeno, centenas a poucos milhares de cliques — nada de milhões).
Cabeçalho da página: rótulo "RESUMO DE RESULTADOS DO SITE", título display "Painel Principal", linha de apoio com o período e chip "Atualizado há 2 h"; à direita, botões secundários "Importar CSV (GSC / GA4)" e "Limpar dados demo".
FAIXA 1 (box de luz + 2 menores):
  - BOX DE LUZ (grande, 7 colunas): fotografia editorial de fundo (mesa de trabalho de agência, notebook com gráfico de busca, luz natural de fim de tarde, tons teal e âmbar) + scrim teal escuro em gradiente (from #0F1B1F/95 via #0F1B1F/80 to #0F1B1F/50) deixando a foto evidente + grão sutil. Dentro: rótulo "CLIQUES VINDOS DO GOOGLE", numeral KPI grande (ex.: 1.284 cliques, +18% em âmbar texto), divisão em duas pílulas de vidro "Sem marca 71%" e "Com marca 29%", sparkline teal fina de 28 dias.
  - "Contatos gerados pelo site" (vidro 2.0, 5 colunas, metade de cima): KPI total + três mini-linhas WhatsApp · Formulário · Total.
  - "AI Overviews / AI Mode (GSC)" (vidro 2.0, metade de baixo): impressões em respostas de IA + chip "GEO".
FAIXA 2 (2 boxes desiguais):
  - "Páginas que mais cresceram e caíram" (painel sólido, 8 colunas): abas em pílula "Altas | Quedas"; tabela com colunas URL de entrada / Título (URL em Geist Mono), Pos., Delta (seta + valor em teal claro ou âmbar), Impr. — 6 linhas.
  - "Red Flags SEO/GEO" (painel sólido mais escuro #0B1417, 4 colunas): 4 alertas curtos com tag de severidade (Crítico / Atenção) e link "Ver na auditoria →".
FAIXA 3 (3 boxes desiguais):
  - "Oportunidades: consultas na posição 8–20" (painel sólido, 6 colunas): tabela Consulta, Posição, Impressões, Cliques, Silo (chip), Ação (botão redondo com seta).
  - "Páginas novas no Google" (painel sólido, 3 colunas): "URLs recém-visíveis no Google" com 4 URLs em mono e data.
  - "Resumo operacional" (painel sólido, 3 colunas): KPI "posts publicados" no mês, nota "Integrações GA4/GSC: conectadas" com dois chips de status, link "Abrir silos e pautas →".
Gráfico: em "Cliques" mostre também uma área teal suave (linha #3E7788 1.5px, preenchimento degradê teal 25%→0%, grade horizontal em fio sutil, sem grade vertical, rótulos de eixo 12px #A8B5B3).

[🔴 REGRA CRÍTICA #5 — CAMADA REFINADO (versão Hub: acabamento SEM loops)]:
Esta camada só soma acabamento. Use as receitas AO PÉ DA LETRA; descrever em comentário não vale, o código precisa existir.
- VIDRO 2.0 (sobre escuro): bg-gradient-to-br from-white/[.10] to-white/[.03] backdrop-blur-2xl border border-white/15 shadow-[0_12px_40px_rgba(0,0,0,.35),inset_0_1px_0_rgba(255,255,255,.18)] rounded-3xl.
- CSS (uma tag style no componente raiz):
@keyframes rf-up{from{opacity:0;transform:translateY(16px);filter:blur(6px)}}@keyframes rf-in{from{opacity:0}}.rf{opacity:0}.rf.on{opacity:1;animation:rf-up .7s cubic-bezier(.16,1,.3,1) backwards;animation-delay:calc(var(--i,0)*70ms)}.rf-line{transform:scaleX(0);transform-origin:left;transition:transform .9s cubic-bezier(.16,1,.3,1) .2s}.rf-line.on{transform:scaleX(1)}.rf-img{overflow:hidden}.rf-img img{transform:scale(1.08);transition:transform 1.4s cubic-bezier(.16,1,.3,1)}.rf-img.on img{transform:none}.rf-card{position:relative;transition:transform .3s cubic-bezier(.16,1,.3,1),border-color .3s,box-shadow .3s}.rf-card:hover{transform:translateY(-4px);border-color:rgba(255,255,255,.28);box-shadow:0 20px 50px rgba(0,0,0,.45)}.rf-card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .3s;background:radial-gradient(260px circle at var(--mx,50%) var(--my,50%),rgba(255,255,255,.10),transparent 65%)}.rf-card:hover::before{opacity:1}.rf-lnk{background:linear-gradient(currentColor,currentColor) left bottom/0 1px no-repeat;transition:background-size .3s}.rf-lnk:hover{background-size:100% 1px}.rf-grain{position:relative;overflow:hidden}.rf-grain::after{content:"";position:absolute;inset:0;pointer-events:none;opacity:.06;mix-blend-mode:overlay;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}.rf-grad{background:linear-gradient(100deg,#F4F7F6,#E8D9C4 45%,#D77E36);-webkit-background-clip:text;background-clip:text;color:transparent}.rf-head{transition:background-color .3s,backdrop-filter .3s,border-color .3s}.rf-head.solid{background:rgba(15,27,31,.7);backdrop-filter:blur(20px);border-bottom:1px solid rgba(255,255,255,.08)}@media (prefers-reduced-motion:reduce){.rf{opacity:1}.rf.on{animation:none}.rf-line,.rf-img img{transform:none;transition:none}.rf-card,.rf-card:hover{transform:none}}
- HOOK (componente raiz): IntersectionObserver (threshold .15) que adiciona a classe "on" em .rf, .rf-line e .rf-img ao entrarem na tela e para de observar; pointermove em .rf-card atualiza --mx/--my; listener de scroll passivo que põe a classe "solid" na topbar .rf-head quando scrollY > 8. PROIBIDO setTimeout ou setInterval para revelar elementos.
- ONDE APLICAR: cabeçalho da página e cada box com rf (--i de 0 a 5 na ordem de leitura); rf-card em todo box e card; rf-line (h-px w-12 bg-[#D77E36]) sob o título de cada box; rf-img + rf-grain no box de luz; rf-grad no wordmark; rf-lnk em todo link de texto; seta de link com group-hover:translate-x-1 transition-transform.
- NÚMEROS: contadores nos KPIs, de 0 ao valor em 1,2 s com ease-out cúbico (requestAnimationFrame), mantendo sufixo (%, mil). Com prefers-reduced-motion, mostrar o valor final.
- PROIBIDO nesta camada: animação em loop de qualquer tipo, brilho passando em botão, borda girando, aurora em movimento, títulos entrando palavra por palavra, barra de leitura, parallax, sombra colorida (âmbar ou teal) no hover.

[🔴 REGRA CRÍTICA #6 — CSS E OVERFLOW]:
Nenhuma altura fixa em boxes com texto (min-h + padding). Títulos display com clamp(). Nenhum texto, número ou tag ultrapassa o container; tags, chips, abas e itens de menu nunca quebram em 2 linhas. Sem overflow horizontal na página nem no menu. Contraste AA em todo texto (corpo 4,5:1): nunca #A8B5B3 sobre vidro claro.

CHECAGEM FINAL (confirme que EXISTE no código antes de entregar): design system no painel do Stitch e não na tela · casca completa (menu 248px com wordmark em gradiente, topbar com breadcrumb correto) · nenhuma grade de cards idênticos · 1 box de luz com foto + scrim + grão · ≤ 8 elementos com blur · zero font-bold/semibold · a tag style com o CSS da Regra #5 · IntersectionObserver · contadores · zero setTimeout · zero loop · zero vermelho/verde · tudo em português.

CONSTRAINTS TÉCNICOS: um único arquivo React + Tailwind + Lucide Icons; desktop 1440px (o Hub é usado no desktop; no mobile o menu vira uma barra horizontal compacta no topo).
```

---

## PROMPT 02 — Painel Principal, Visão Cliente

```
No MESMO projeto, gere uma NOVA tela usando EXATAMENTE o design system "Moura Hub — Dark Glass Refinado" e a casca da tela "Painel Principal — Visão Estratégica" (menu lateral, topbar, rodapé, Camada Refinado, CSS e hooks iguais). Não altere a casca; mude só o conteúdo.

TELA: Painel Principal — Visão Cliente. É a versão enxuta que a agência mostra ao CLIENTE em reunião: 4 blocos, linguagem simples, nada de jargão técnico.
- Topbar: o alternador mostra "Visão Cliente (4)" ativo; breadcrumb "Hub / Painel Principal".
- Cabeçalho: rótulo "RESULTADOS DO SEU SITE", título display "Como o site foi neste mês", apoio "Últimos 28 dias comparados aos 28 anteriores".
- Composição (pesos desiguais, mais respiro que a Visão Estratégica):
  1. BOX DE LUZ grande (8 colunas, alto): foto editorial de fundo + scrim teal + grão; "Pessoas que chegaram pelo Google" com KPI gigante e variação, frase em linguagem de negócio ("18% mais visitas vindas de busca que no mês passado").
  2. "Contatos gerados pelo site" (vidro 2.0, 4 colunas): KPI + WhatsApp e Formulário como barras horizontais finas (teal e âmbar).
  3. "Páginas novas no Google" (painel sólido, 6 colunas): 3 páginas com título legível (não URL) e data em que apareceram.
  4. "Seu site nas respostas de IA" (painel sólido, 6 colunas): AI Overviews / AI Mode com KPI e explicação de uma linha.
- Sem tabelas densas, sem Red Flags, sem botões de importação.
CHECAGEM: mesma casca da tela 01 · 4 blocos · 1 box de luz · ≤ 8 blurs · contadores · zero loop · zero bold · português.
```

---

## PROMPT 03 — Painel Principal, Estado vazio

```
No MESMO projeto, gere uma NOVA tela com o design system "Moura Hub — Dark Glass Refinado" e a casca da tela 01, sem alterá-la.

TELA: Painel Principal — Estado vazio (site recém-adicionado, ainda sem dados).
- Site ativo: um site novo (ex.: "clinicaexemplo.com.br"). Breadcrumb "Hub / Painel Principal".
- BOX DE LUZ grande centralizado (10 colunas): foto editorial calma + scrim + grão; rótulo "AGUARDANDO DADOS", título "Vamos conectar as fontes deste site", texto "Aguardando conexão das APIs (GA4 / Search Console) ou CSVs". Botão principal "Conectar Google →" e secundário "Importar CSVs manuais".
- Abaixo, 3 passos numerados em boxes de pesos desiguais (01 maior, 02 e 03 menores), com numeral grande peso 300 em âmbar texto: 01 Conectar Conta Google · 02 Escolher propriedades GA4 e Search Console · 03 Sincronizar as 10 métricas. Cada um com status (chip "Pendente" ou "Concluído") e link.
- Uma faixa fina de "pré-visualização" com os 4 KPIs da Visão Cliente em estado esqueleto (shimmer PROIBIDO; use blocos estáticos com fio tracejado e o texto "—").
Nenhum espaço vazio sem propósito: toda área diz o que fazer a seguir.
CHECAGEM: mesma casca · passos 01–03 · ≤ 8 blurs · zero loop · português.
```

---

## PROMPT 04 — Silos & Pautas (Conteúdo)

```
No MESMO projeto, gere uma NOVA tela com o design system "Moura Hub — Dark Glass Refinado" e a casca da tela 01, sem alterá-la. Item ativo no menu: "Silos & Pautas"; breadcrumb "Hub / Silos & Pautas".

TELA: Silos & Pautas — planejamento editorial do site ativo.
- Cabeçalho: rótulo "CONTEÚDO", título "Silos & Pautas", apoio "Organize os temas do site em silos e transforme ideias em pautas prontas para o WordPress". Ações: botão secundário "Sincronizar WordPress", principal "Nova pauta +".
- FAIXA 1: "Silos do site" como chips grandes em pílula com contagem de posts (ex.: Web Design · 12, SEO Local · 8, GEO · 5, WordPress · 9) e uma barra fina mostrando a distribuição; um box de vidro 2.0 menor com o KPI "posts publicados no mês".
- FAIXA 2 (box grande, painel sólido): "Pautas & Caixa de Ideias" — abas em pílula "Pautas | Caixa de ideias"; tabela com Data, Título e Slug (slug em Geist Mono, menor, abaixo do título), Silo (chip), Categoria WP, Taxonomia, status (chip: Ideia / Em produção / Publicado). 7 linhas.
- FAIXA 3 (dois boxes desiguais):
  - "Gerador multicanal" (vidro 2.0, 7 colunas): a partir de uma pauta, gerar versões para Blog SEO+GEO, LinkedIn nativo e Carrossel; CTAs de destino (WhatsApp direto, Formulário de orçamento, Diagnóstico de site grátis) como chips selecionáveis; botão principal "Gerar versões →".
  - "Ponte com o Claude" (painel sólido escuro #0B1417, 5 colunas): fila de sugestões com status (Aberta / Em andamento / Concluída) e botões de avaliação em chip "Útil · Já sabia · Ruído · Falso".
CHECAGEM: mesma casca · nenhuma grade uniforme · ≤ 8 blurs · Mono só em slug/URL · zero loop · português.
```

---

## PROMPT 05 — Outbound & Diagnósticos

```
No MESMO projeto, gere uma NOVA tela com o design system "Moura Hub — Dark Glass Refinado" e a casca da tela 01, sem alterá-la. Item ativo: "Outbound & Diagnósticos" (o rótulo inteiro em UMA linha, com o (?) à direita, sem sobrepor); breadcrumb "Hub / Outbound & Diagnósticos".

TELA: Outbound & Diagnósticos — prospecção ativa da agência.
- Cabeçalho: rótulo "PROSPECÇÃO", título "Outbound & Diagnósticos", apoio "Leads, dores identificadas e diagnósticos enviados". Botão principal "Registrar lead +".
- FAIXA 1 (pesos desiguais): BOX DE LUZ (6 colunas) com foto editorial (reunião de negócios, mãos sobre relatório impresso, luz natural) + scrim + grão, KPI "Diagnósticos enviados no mês"; dois boxes de vidro 2.0 menores: "Em negociação" e "Taxa de resposta".
- FAIXA 2: funil horizontal em 4 etapas como pílulas conectadas por fio fino (Lead → Diagnóstico enviado → Em negociação → Fechado), cada uma com contagem; a etapa atual preenchida em teal.
- FAIXA 3 (painel sólido, largura total): abas em pílula "Todos | Diagnóstico enviado | Em negociação"; tabela Empresa / Segmento, Dor identificada, Diagnóstico (chip com link), Status (chip), Próximo passo, Ações (botão redondo com seta). 7 linhas, empresas fictícias de segmentos reais (clínica, indústria, escritório de advocacia).
- Exemplo de modal "Registrar lead" NÃO precisa aparecer.
CHECAGEM: mesma casca · rótulo do menu em 1 linha sem sobrepor o (?) · ≤ 8 blurs · zero vermelho/verde · zero loop · português.
```

---

## PROMPT 06 — Auditoria SEO/GEO

```
No MESMO projeto, gere uma NOVA tela com o design system "Moura Hub — Dark Glass Refinado" e a casca da tela 01, sem alterá-la. Item ativo: "Auditoria SEO/GEO"; breadcrumb "Hub / Auditoria SEO/GEO".

TELA: Auditoria SEO/GEO do site ativo.
- Cabeçalho: rótulo "AUDITORIA", título "Auditoria SEO/GEO", abas em pílula "Auditoria | Integrações & Coleta". Botão principal "Rodar auditoria →".
- FAIXA 1 — três scores com PESOS DESIGUAIS (nunca 3 cards iguais): "Score SEO" grande (6 colunas, box de luz com foto editorial de código/tela + scrim) com anel de progresso fino teal e numeral 300 gigante, legenda "HTTP, H1, canonical, indexabilidade, sitemap e meta tags"; "Score GEO" e "Score Conversão" (vidro 2.0, 3 colunas cada) com legenda "CTAs da vertical, formulários/WhatsApp e coleta GA4/GTM" no de Conversão. Estado de cada score em chip: Saudável (teal) · Atenção (âmbar contorno) · Crítico (âmbar sólido) · Sem medição (cinza contorno).
- FAIXA 2 (painel sólido, 8 colunas): lista de achados com filtros em pílula "Pendentes · Abertas · Em correção · Resolvidas · Todas" e seletor "Todos os pilares". Cada achado: título, pilar (SEO/GEO/Conversão), severidade, status e avaliação em chips "Útil · Já sabia · Ruído · Falso".
- FAIXA 3 (painel sólido escuro #0B1417, 4 colunas, ao lado da lista): "Histórico do score" — mini gráfico de linha teal das últimas 6 auditorias.
CHECAGEM: mesma casca · scores com pesos desiguais · zero vermelho/verde · ≤ 8 blurs · zero loop · português.
```

---

## PROMPT 07 — Dados, Marcos & Configurações

```
No MESMO projeto, gere uma NOVA tela com o design system "Moura Hub — Dark Glass Refinado" e a casca da tela 01, sem alterá-la. Item ativo: "Dados & Marcos"; breadcrumb "Hub / Dados & Marcos".

TELA: Dados, Marcos & Configurações — de onde vêm os números do Hub.
- Cabeçalho: rótulo "DADOS", título "Dados, Marcos & Configurações", abas em pílula "Importações | Marcos | Configurações".
- FAIXA 1 — "Importar CSV": 6 cartões de fonte com pesos desiguais (2 maiores em cima, 4 menores embaixo), cada um com nome, descrição curta, data da última carga e botão redondo de upload:
  GSC — Datas (cliques orgânicos diários) · GSC — Páginas (CTR, altas/quedas, 1ª impressão) · GSC — Consultas (sem marca vs. marca, posição 8–20) · GSC — Aspecto da pesquisa (AI Overviews / AI Mode) · GA4 — Eventos de contato (por página de entrada) · GA4 — Sessões vindas de IAs (GEO).
- FAIXA 2 (dois boxes desiguais):
  - "Histórico recente de cargas" (painel sólido, 7 colunas): tabela com fonte, arquivo (Mono), linhas importadas, data, status (chip).
  - "Regex de marca & WP REST" (vidro 2.0, 5 colunas): campo com a regex em Geist Mono (ex.: (rafael ?moura|moura digital)), botão "Testar", campo URL do WordPress e status da conexão; abaixo, "Taxonomias" como chips com botão "+".
- FAIXA 3: "Checklist GA4" (painel sólido): 5 itens com marcador redondo (feito / pendente) e link para a documentação.
CHECAGEM: mesma casca · Mono só em regex/arquivo/URL · ≤ 8 blurs · zero loop · português.
```

---

## PROMPT 08 — Onboarding & APIs

```
No MESMO projeto, gere uma NOVA tela com o design system "Moura Hub — Dark Glass Refinado" e a casca da tela 01, sem alterá-la. Item ativo: "Onboarding & APIs"; breadcrumb "Hub / Onboarding & APIs".

TELA: Onboarding & APIs — conexões do site ativo.
- Cabeçalho: rótulo "INTEGRAÇÕES", título "Onboarding & APIs", apoio "Conexão Google OAuth 2.0 (GA4 + Search Console) e WordPress REST para o site ativo".
- FAIXA 1: BOX DE LUZ (7 colunas) com foto editorial (cabos/rack discreto ou mesa com notebook, nada de ilustração) + scrim + grão: "Conectar Conta Google", estado da conta (e-mail mascarado, ex.: r•••@gmail.com) e botão principal "Conectar Google →". Ao lado, vidro 2.0 (5 colunas): "Saúde das integrações" com 4 linhas GA4 · Search Console · WordPress · Coleta de IA, cada uma com chip de status.
- FAIXA 2 — Assistente em 5 passos (painel sólido, largura total), passos numerados 01–05 numa linha do tempo horizontal com fio fino; o passo atual destacado em teal e os concluídos com marcador âmbar:
  01 Conectar Conta Google via OAuth 2.0 · 02 Selecionar propriedade Google Analytics 4 · 03 Selecionar propriedade Search Console · 04 WordPress REST API · 05 Testar conexões e sincronizar as 10 métricas reais.
  Abaixo da linha do tempo, o conteúdo do passo 02: lista de propriedades GA4 em linhas selecionáveis (rádio redondo), botão "Continuar →".
- FAIXA 3: "Membros do site" (painel sólido, 6 colunas) com 3 pessoas (iniciais em círculo, papel em chip) e "Biblioteca de APIs (GCP)" (painel sólido, 6 colunas) com links úteis.
CHECAGEM: mesma casca · nunca mostrar chave, token ou senha (só mascarado) · ≤ 8 blurs · zero loop · português.
```

---

## PROMPT 09 — Login (nova)

```
No MESMO projeto, gere uma NOVA tela com o design system "Moura Hub — Dark Glass Refinado". ESTA TELA NÃO USA A CASCA (sem menu lateral e sem topbar): é a porta de entrada.

TELA: Login do Moura SEO/GEO Hub.
- Página inteira em duas zonas de pesos desiguais:
  - ESQUERDA (7 colunas): BOX DE LUZ alto, cantos 24px, foto editorial de fundo (mesa de trabalho de agência ao entardecer, tons teal e âmbar, luz natural) ocupando o quadro, scrim teal só no lado do texto (máx. 45% sobre a área calma da foto) + grão. Dentro: wordmark "MOURA HUB" grande com gradiente rf-grad, título display (clamp) "Inteligência editorial, SEO & GEO", apoio "Painel de Inteligência Editorial, SEO & GEO da Moura Digital". Embaixo, 3 pílulas de vidro com provas de uso (ex.: "3 sites monitorados", "10 métricas reais", "GA4 + Search Console").
  - DIREITA (5 colunas): cartão de vidro 2.0 centralizado verticalmente: rótulo "ACESSO", título "Entrar no painel", alternador em pílula "Senha | Link por e-mail" (Senha ativo), campos E-mail e Senha (input escuro, ícone de olho), botão principal largo "Entrar no painel →" (com classe rf-mag: puxado de leve pelo cursor). Abaixo, nota pequena "Acesso restrito a membros autorizados". NÃO inclua login com Google, cadastro nem "esqueci minha senha": o Hub não tem esses recursos.
- Fundo: canvas com a luz radial estática do design system.
- Nesta tela (só nela) vale parallax leve na foto (wrapper com transform translateY(scrollY*.08), desligado em prefers-reduced-motion) e o botão magnético rf-mag.
- Rodapé centralizado "© 2026 · Moura Digital".
CHECAGEM: ≤ 6 blurs · foto reconhecível · contraste AA · zero loop · português.
```

---

## PROMPT 10 — Novo site em etapas (nova)

```
No MESMO projeto, gere uma NOVA tela com o design system "Moura Hub — Dark Glass Refinado" e a casca da tela 01, sem alterá-la. Breadcrumb "Hub / Adicionar cliente".

TELA: Onboarding de novo site em etapas (substitui o modal "Adicionar cliente" por uma página).
- Cabeçalho: rótulo "NOVO SITE", título "Adicionar um site ao Hub", apoio "Três etapas, uns 5 minutos".
- Coluna esquerda (4 colunas, vidro 2.0, sticky): linha do tempo vertical com fio fino e 3 etapas numeradas: 01 Identidade & vertical · 02 Propriedades (GA4 / GSC) · 03 Automação & disparo. Etapa atual em teal, concluída com marcador âmbar, futura em contorno. Abaixo, um resumo vivo do que já foi preenchido.
- Coluna direita (8 colunas, painel sólido): conteúdo da etapa 01:
  campos Nome do site, Domínio (Geist Mono), Tipo (pílulas selecionáveis "Cliente | Próprio"), Vertical (chips selecionáveis: Saúde, Indústria, Jurídico, Serviços, Varejo, Educação), Regex de marca (Mono, opcional, com ajuda (?)), Responsável.
  Rodapé da coluna: botão secundário "Voltar", principal "Continuar para propriedades →".
- Abaixo, faixa fina com a prévia das etapas 02 e 03 em estado bloqueado (contorno tracejado, ícone de cadeado), sem conteúdo inventado.
CHECAGEM: mesma casca · etapas 01–03 · ≤ 8 blurs · zero loop · português.
```

---

## PROMPT 11 — Página 404 (nova)

```
No MESMO projeto, gere uma NOVA tela com o design system "Moura Hub — Dark Glass Refinado" e a casca da tela 01 (menu lateral e topbar continuam visíveis: o usuário não sai do Hub). Breadcrumb "Hub / Página não encontrada" (NUNCA "Painel Principal"). Nenhum item do menu fica ativo.

TELA: 404 dentro do Hub.
- BOX DE LUZ central (8 colunas, min-h 420px): foto editorial calma (mesa vazia, cadeira afastada, luz de fim de tarde) + scrim + grão. Dentro: numeral "404" gigante em peso 200–300 com gradiente rf-grad, rótulo "PÁGINA NÃO ENCONTRADA", título "Esse caminho não existe no Hub", apoio "O endereço pode ter mudado ou o link estava incompleto".
- Botão principal "Voltar ao Painel Principal →", secundário "Ver Silos & Pautas".
- Ao lado (4 colunas, vidro 2.0): "Talvez você procure" com 4 atalhos (Auditoria SEO/GEO, Outbound & Diagnósticos, Dados & Marcos, Painéis BI), cada um com ícone, nome e seta.
CHECAGEM: casca presente · breadcrumb correto · ≤ 8 blurs · zero loop · português.
```

---

## PROMPT 12 — Painéis BI (nova, substitui Looker Studio)

```
No MESMO projeto, gere uma NOVA tela com o design system "Moura Hub — Dark Glass Refinado" e a casca da tela 01, sem alterá-la. No menu, o item "Painéis BI" (antes "Looker Studio") está ativo; breadcrumb "Hub / Painéis BI".

TELA: Painéis BI nativos — relatório executivo do site, desenhado no próprio Hub (sem iframe do Looker).
- Cabeçalho: rótulo "RELATÓRIO EXECUTIVO", título "Painéis BI", seletor de período em pílulas "7 d | 28 d | 3 m | 12 m" (28 d ativo), botões secundários "Exportar PDF" e "Copiar link".
- FAIXA 1 — 4 KPIs com pesos desiguais (1 grande de vidro 2.0 + 3 menores sólidos): Cliques orgânicos · Impressões · CTR médio · Posição média, cada um com variação e sparkline.
- FAIXA 2 (8 + 4 colunas):
  - "Cliques e impressões no tempo" (painel sólido): gráfico de área duplo, cliques em teal claro #7FB8C9 e impressões em teal #3E7788 com eixo à direita; marcos do projeto como linhas verticais pontilhadas âmbar com rótulo pequeno (ex.: "Novo silo GEO", "Migração de tema").
  - "De onde vêm as visitas" (vidro 2.0): barras horizontais finas: Orgânico, Direto, IAs (GEO), Social, Referência.
- FAIXA 3 (4 + 4 + 4 colunas, alturas diferentes):
  - "Sem marca vs. com marca" (barra empilhada única + legenda);
  - "Sessões vindas de IAs" (lista ChatGPT, Perplexity, Gemini, Copilot com contagem);
  - "Alertas de qualidade de dados" (painel escuro #0B1417): 3 alertas com chip de severidade (ex.: "GA4 sem evento de formulário há 7 dias").
- Gráficos: linhas 1.5px, áreas em degradê 25%→0%, grade horizontal em fio sutil, sem grade vertical, rótulos 12px #A8B5B3, tooltip em vidro escuro, números tabular-nums. Sem 3D, sem pizza.
CHECAGEM: mesma casca · nenhuma referência visual ao Looker · ≤ 8 blurs · contadores nos KPIs · zero loop · zero vermelho/verde · português.
```

---

## Fotos do box de luz (public/images/hub/)

| Arquivo | Telas |
|---|---|
| `notebook-grafico.jpg` | Painel Principal — Visão Estratégica · Visão Cliente |
| `escritorio-entardecer.jpg` | Login · 404 · Painel — Estado vazio |
| `monitor-auditoria.jpg` | Auditoria SEO/GEO |
| `reuniao-diagnostico.jpg` | Outbound & Diagnósticos |
| `notebook-conexoes.jpg` | Onboarding & APIs |

Obs.: as fotos de auditoria e reunião têm texto em inglês nas telas/papéis ("SITE AUDIT", "SEO DIAGNOSTIC REPORT"). Sob o scrim fica ilegível; se incomodar, gerar de novo no Stitch pedindo "telas e papéis sem texto legível".
