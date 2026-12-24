# Prompt de contexto — colar no chat do Cowork

Copie tudo abaixo da linha.

---

Atualize seu contexto sobre o **Moura SEO/GEO Hub** (meu painel de SEO/GEO). Use isto como verdade; se algo seu conflitar, o que está aqui vence.

**O que é:** app web em produção em hub.rafaelmoura.net. Monitora SEO técnico, GEO (buscas em IAs), conteúdo/pautas, segurança básica e prospecção da rafaelmoura.net e dos pilotos Aline Francis e Calibratec.

**Stack:**
- Next.js 15 (App Router) + React 19 + TypeScript
- Tailwind CSS 4
- Supabase (Postgres + Auth + RLS) — NÃO usamos mais SQLite; foi só no MVP
- Recharts, lucide-react, cheerio (ler HTML), papaparse (CSV)
- Integrações: Google OAuth (GA4 e Search Console), WordPress REST API, ponte com o Claude
- Hospedagem: Hostinger (Node.js). Push na `main` = deploy automático em produção
- Design: Google Stitch (eu rodo os prompts manualmente)

**Onde está cada coisa (repo local `C:\Users\rafam\.gemini\antigravity\scratch\moura-content-hub`):**
- `CLAUDE.md` — regras fixas e IDs dos 3 sites piloto
- `README.md` — visão geral e stack (atualizado)
- `supabase/migrations/` — esquema do banco (0001–0008)
- `src/lib/` — regras de negócio; `src/app/api/` — endpoints; `src/lib/help-content.ts` — textos de ajuda
- `docs/` — cronograma, backlog, prompts de etapas, material do Stitch

**Regras de trabalho:**
- Responda em português, com analogias de WordPress (sou web designer WP há 20 anos, aprendendo React, SQL e APIs).
- Seja econômico em tokens: objetivo, sem repetir.
- Nunca mostre valores de chaves, tokens, senhas ou `.env*`; só os nomes das variáveis.
- Commit e push só com meu OK explícito (push = produção). Antes, rodar `npx tsc --noEmit`.
- Uma etapa por chat; ao fechar, entregar o prompt pronto da próxima etapa.
- Toda métrica, alerta ou botão novo nasce com entrada em `help-content.ts` + `<HelpTooltip>`.

**Roadmap próximo:** reverificador da Auditoria, verificador de segurança e e-mails/SMTP (depois de 22/12/2026).

Confirme em 3 linhas o que entendeu da stack e me diga o que mais precisa saber antes de continuarmos.
