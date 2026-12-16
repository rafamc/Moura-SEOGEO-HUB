# Moura SEO/GEO Hub — regras fixas

## Comunicação
- Sempre em **português**.
- Explicar com **analogias de WordPress**: o Rafael é web designer/WordPress há 20 anos e está aprendendo React, SQL e APIs (ex.: componente React ≈ template part; rota de API ≈ endpoint da REST API do WP; Supabase ≈ banco do WP com `wp_options`/`wp_postmeta`).
- **Economizar tokens**: ler só o trecho necessário dos arquivos, respostas objetivas, sem repetir o que já foi dito.

## Segurança
- **Nunca mostrar valores de chaves**, tokens, senhas ou o conteúdo de `.env*`. Pode citar o *nome* da variável, nunca o valor.

## Git e deploy
- **Commit e push só com o OK explícito do Rafael**, a cada vez.
- Deploy é automático: push na `main` → **hub.rafaelmoura.net** (Hostinger, Node.js). Ou seja, push = produção.
- Antes de pedir o OK: rodar o typecheck (`npx tsc --noEmit`) e mostrar o resultado.

## Forma de trabalhar
- **Uma etapa por chat.** Ao fechar a etapa, entregar o **prompt pronto da próxima etapa**.
- Em tarefas visuais: uma tela por vez, com print/preview antes de seguir.
- Toda métrica, alerta ou botão novo nasce com uma entrada em `src/lib/help-content.ts` (e usa `<HelpTooltip helpKey="..." />`).

## Sites piloto (IDs)
| Site | ID |
|---|---|
| Aline | `fa770846-5145-431e-a22a-efb3624a8224` |
| Calibratec | `c1c1b50f-bb67-4ff8-98f3-1cba5b386c1d` |
| rafaelmoura.net | `a5b45490-a4b1-4435-8308-ae44b019d2ec` |
