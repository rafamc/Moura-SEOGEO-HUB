# Moura SEO/GEO Hub

Aplicação web (produção: **https://hub.rafaelmoura.net**) para monitoramento editorial, SEO técnico, GEO (buscas em IAs), segurança básica e prospecção de **rafaelmoura.net** e dos clientes piloto (Aline Francis, Calibratec). Regras de trabalho e IDs dos sites piloto: [`CLAUDE.md`](CLAUDE.md).

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | **Next.js 15** (App Router) + **React 19** + **TypeScript** |
| Estilo | **Tailwind CSS 4** (`@tailwindcss/postcss`) |
| Banco, login e permissões | **Supabase** (Postgres + Auth + RLS) via `@supabase/ssr` e `@supabase/supabase-js` |
| Gráficos / ícones | `recharts` / `lucide-react` |
| Leitura de HTML e CSV | `cheerio` / `papaparse` |
| Integrações | Google OAuth (GA4 e Search Console), WordPress REST API, ponte com o Claude |
| Hospedagem | **Hostinger (Node.js)** — push na `main` = deploy automático |
| Design | Google Stitch (prompts e design system em [`docs/`](docs/)) |

> Histórico: o MVP inicial usava SQLite local (`node:sqlite`). Foi substituído por Supabase; não existe mais `data/moura.db`.

## Como rodar localmente (Windows PowerShell)

> Se a `ExecutionPolicy` bloquear `npm.ps1`, use `npm.cmd`.

```powershell
cd C:\Users\rafam\.gemini\antigravity\scratch\moura-content-hub
npm.cmd install
npm.cmd run dev
```

Acesse [http://localhost:3000](http://localhost:3000) (o preview do Claude Code usa a porta 3001, definida em `.claude/launch.json`).

Typecheck antes de qualquer commit: `npx tsc --noEmit`.

## Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha. Nomes (nunca commitar valores):
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`, `OAUTH_ENCRYPTION_KEY`, `TOKEN_ENCRYPTION_KEY`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `BOOTSTRAP_ADMIN_EMAIL`.
Em produção, ficam nas variáveis de ambiente do Node.js na Hostinger.

## Estrutura do código

- `src/app/` — páginas e rotas de API (`src/app/api/*`, equivalentes aos endpoints da REST API do WP).
- `src/components/` — componentes React reutilizáveis (≈ template parts).
- `src/lib/` — regras de negócio: `auditor.ts`, `google-apis.ts`, `wp-sync.ts`, `claude-bridge.ts`, `csv-importers.ts`, `dashboard.ts`, `help-content.ts`, `verticals/` (modelos de conteúdo por tipo de negócio), `supabase/` (clientes do banco).
- `src/middleware.ts` — protege rotas por login; `/outbound`, `/conteudo` e `/dados` são só para admin.
- `supabase/migrations/` — esquema do banco, numerado (`0001` … `0008`). Rodar novas migrations no Supabase antes do deploy que dependa delas.
- `docs/` — cronograma, backlog, prompts de etapas e material do Stitch.

## Telas principais

`/` Painel · `/conteudo` Silos, inventário, gerador multicanal e pautas · `/outbound` CRM de prospecção e diagnósticos · `/auditoria` auditoria SEO/GEO contínua · `/seguranca` verificação básica de segurança · `/servicos` serviços e silos por site · `/looker` Looker Studio embutido · `/dados` importação CSV e configurações · `/usuarios` membros e acessos · `/onboarding` novo site · `/ajuda` central de ajuda.

## Princípios

1. **Nada de dado inventado:** métricas vêm de fontes reais (GSC, GA4, auditoria); dados de demonstração são sempre sinalizados.
2. **Visão Estratégica ↔ Visão Cliente:** alternador que reduz a interface a poucos indicadores em português simples para clientes.
3. **Toda métrica, alerta ou botão novo** nasce com uma entrada em `src/lib/help-content.ts` e usa `<HelpTooltip helpKey="..." />`.
4. **Segurança:** valores de chaves e tokens nunca aparecem em código, logs ou conversas.

## Roadmap e decisões

Cronograma: [`docs/cronograma-hub.md`](docs/cronograma-hub.md) · Backlog: [`docs/backlog-brainstorm-2026-12-16.md`](docs/backlog-brainstorm-2026-12-16.md).
