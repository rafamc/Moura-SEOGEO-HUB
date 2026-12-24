# Hub — redesign "Noite" para o Stitch

Projeto: **Moura SEO/GEO Hub Dashboard** (`9194014728569057050`).
Rodar na ordem. Só avance para o 3 depois de aprovar o 2.

---

## Prompt 1 — Design system (paleta Moura Digital, escolhida)

```
Crie um novo design system chamado "Moura Hub — Noite", em tema escuro. Não altere o anterior.

TIPOGRAFIA (Google Fonts)
- Funnel Display 300: display, H1, H2 e números de KPI, tracking -0.03em.
- Onest 400/500: interface, corpo, tabelas, botões e rótulos. Nunca 600 ou mais.
- Fraunces 300 itálico: no máximo UMA palavra de destaque no título de cada tela, na cor de acento. Nunca em tabelas, botões ou menus.
- Geist Mono: só URLs, slugs e nomes de eventos.
- Rótulos (eyebrow): 11px, caixa-alta, tracking .18em, seguidos de um fio curto de 32px na cor de acento.

CORES
- canvas #14112B · painel #181430 · painel fundo #110E24 · elevado/aba ativa #231D45
- texto #FBF7F1 · texto secundário #B9B3D1
- acento: gradiente 115deg #E76296 → #FF8A65, só no botão principal e no fio ativo
- texto sobre o gradiente: #14112B
- acento em texto e crítico: #FF8A65 · atenção: #F2B07B · positivo: #A9B8F5
- fios: rgba(251,247,241,.10)
- fundo: duas luzes radiais suaves, violeta no topo esquerdo e rosa no canto inferior direito
- Nunca usar vermelho ou verde para indicar ruim ou bom.

FORMA
- cards 20px de raio · campos 14px · botões, chips e abas em pílula
- no máximo 8 elementos com backdrop-blur por tela
- item ativo do menu: pílula #231D45 com número ou ícone na cor de acento
```

---

## Prompt 2 — Tela piloto (selecionar "Painel Principal — Visão Estratégica")

```
Aplique o design system "Moura Hub — Noite" nesta tela.
Mude APENAS tipografia, cores, raios, rótulos e fios.
NÃO mude layout, ordem dos blocos, textos, números, menu nem botões. Não invente métricas novas.
Título da página em Funnel Display 300, com uma única palavra em Fraunces itálico.
Gere como nova variante, mantendo a original.
```

---

## Prompt 3 — Demais telas (só depois de aprovar o piloto)

Rodar em lotes de 3 ou 4 telas selecionadas:

```
Aplique o design system "Moura Hub — Noite" nestas telas, seguindo exatamente o tratamento da variante aprovada do Painel Principal (menu, topbar, cards, tabelas, chips e botões).
Mude apenas o visual. Preserve layout, textos e dados.
```

- Lote 1: Visão Cliente, Estado Vazio, Silos & Pautas
- Lote 2: Auditoria SEO/GEO, Outbound & Diagnósticos, Dados, Marcos & Configurações
- Lote 3: Painéis BI, Onboarding & APIs, Adicionar Cliente
- Lote 4: Login, 404

---

## O que trazer de volta
1. Aviso se o Stitch trocou alguma fonte por outra.
2. "Piloto aprovado": eu leio a tela direto do projeto e passo para o código.
