# Moura Content Hub (v1 MVP)

Aplicação web local (Next.js App Router + SQLite embutido via `node:sqlite`) construída para o monitoramento editorial, SEO técnico, GEO (buscas em IAs) e geração de contatos de **rafaelmoura.net** e clientes piloto (**alinefrancis.com.br**).

## Princípios do Projeto

1. **Nada de dado inventado:** o banco já nasce populado com os dados reais verificados (2 sites, 7 silos, 44 artigos publicados, 4 marcos históricos, alias de URL com `merge_metrics = 0`, 8 achados reais da auditoria de 08/12/2026, pautas e consultas-alvo). As tabelas de métricas do GSC e GA4 começam **vazias** até a importação de CSVs reais — com opção explícita de carregar/limpar um **dataset de demonstração fictício** sinalizado no topo da tela.
2. **Escopo estrito da Ficha SITE (10 métricas):** apenas os 7 sinais do Search Console e 3 sinais de contato/IA do GA4 (sem métricas de vaidade como sessões totais, taxa de rejeição, posição média global, CWV ou backlinks).
3. **Visão Estratégica (10 métricas) ↔ Visão Cliente (4 métricas):** alternador global no topo que reduz a interface a 4 indicadores em português simples para clientes.

## Como rodar localmente (Windows PowerShell)

> Em ambientes Windows onde a `ExecutionPolicy` bloqueia `npm.ps1`, use `npm.cmd`.

```powershell
cd C:\Users\rafam\.gemini\antigravity\scratch\moura-content-hub
npm.cmd install
npm.cmd run dev
```

Acesse [http://localhost:3000](http://localhost:3000).

O banco SQLite é criado e populado automaticamente em `data/moura.db` na primeira requisição.

## Estrutura de Páginas

- `/` — **Painel Principal:** alterna entre Visão Estratégica (10 métricas) e Visão Cliente (4 métricas), cadência editorial (Ter/Qui), alarme comercial, marcos na série temporal, oportunidades GSC (Pos 8–20 padrão + toggle 4–15) com botão **Gerar Pauta** e modo demonstração opcional.
- `/conteudo` — **Silos, Inventário, Motor Multicanal & Pautas:** distribuição Tráfego vs. Autoridade, **Motor de Conteúdo Multicanal** em 2 colunas (Briefing + abas Blog SEO+GEO / LinkedIn Nativo / Carrossel com contador de palavras e Copiar Markdown), tabela dos 44 artigos, sincronização ao vivo via WordPress REST API (`POST /api/wp/sync`) e gestão de pautas (*sem data = Caixa de Ideias, com data = Tarefa Planejada*).
- `/outbound` — **Hub Outbound & Diagnósticos:** CRM enxuto em SQLite (`outbound_leads`) para prospecção ativa com link do `/analisador/`, status (`Mapeado`, `Diagnóstico Enviado`, `Em Negociação`, `Fechado`, `Pausado`), próximo passo com data e modal para visualizar/colar/editar o diagnóstico completo em Markdown.
- `/auditoria` — **Auditoria Contínua SEO/GEO:** quadro de red flags (`aberta`, `em_correcao`, `resolvida`) e auditor ao vivo (`POST /api/audit/run`) com bypass de cache para JSON-LD, regra de `FAQPage` apenas no silo Preço, links vazados (`claudeusercontent.com`), `H1`, `/robots.txt`, `/llms.txt` e `/sitemap_index.xml`.
- `/looker` — **Looker Studio:** incorporação configurável por site, guia expansível dos 3 conectores nativos (`GA4`, `GSC Site Impression`, `GSC URL Impression`) + blend `SEO + Conversão (Páginas)` (Left Outer Join), e painel lateral com marcos históricos e alertas de coleta.
- `/dados` — **Importação CSV, Marcos & Configurações:** importadores de CSV do GSC e GA4 (PT-BR e EN) com normalização `/slug/` → `/blog/slug/` respeitando `url_aliases`, checklist de confiabilidade GA4, marcos históricos, consultas-alvo, objeções do WhatsApp e taxonomia controlada.

## Prontidão para Google Cloud APIs

O arquivo [`.env.example`](.env.example) já está pré-configurado com `GOOGLE_SERVICE_ACCOUNT_JSON`, `GA4_PROPERTY_ID=G-8HJYSW6PN6` e `GSC_SITE_URL=https://rafaelmoura.net/` para a evolução futura de ingestão direta via APIs do Google.

## Prompt para Google Stitch

O prompt pronto para refino visual das 5 telas está em [`docs/STITCH-UI-PROMPT.md`](docs/STITCH-UI-PROMPT.md).
