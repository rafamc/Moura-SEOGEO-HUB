Etapa: Tooltips de ajuda + página "Como usar" (antes de o Hub crescer)

IMPORTANTE: versão inicial, não documentação completa. A página /ajuda é simples: um título por tela e 2 a 4 frases curtas por item. O valor está na estrutura (texto centralizado e link do tooltip para a /ajuda), não no acabamento. Se algo do escopo abaixo ficar grande, corte e me avise.

Objetivo: cada métrica, alerta e botão importante do Hub ganha uma bolinha "?" com uma explicação curta e um link "Saiba mais" que leva à seção certa de uma página /ajuda. Quero montar isso agora, enquanto o sistema é pequeno, e deixar a regra pronta para toda tela nova já nascer com ajuda.

O que já existe (aproveitar, não recriar):
- src/components/HelpTooltip.tsx: tooltip com hover e clique, props text/title/align/side, visual Dark Glass.
- Ele já é usado em parte de page.tsx, outbound, onboarding, AppShell e AddClientModal.
Antes de codar, me diga em 3 a 5 linhas onde ele já é usado e onde falta.

Escopo:
1. Texto centralizado: criar src/lib/help-content.ts com um dicionário { chave: { title, text, anchor } }. Os textos saem das telas e vêm só daqui (como um arquivo de strings/tradução no WordPress). O HelpTooltip passa a aceitar `helpKey` (mantendo text/title por compatibilidade).
2. "Saiba mais →" no rodapé do tooltip, quando houver anchor, apontando para /ajuda#anchor.
3. Página /ajuda no padrão Stitch (Dark Glass Refinado), gerada a partir do mesmo dicionário, agrupada por tela (Painel, Auditoria, Conteúdo, Dados, Outbound, Onboarding), com índice no topo e item "Ajuda" no menu lateral.
4. Cobertura mínima: os KPIs do Painel, as notas e alertas da Auditoria, os silos e pautas de Conteúdo, os cards de Dados (GA4/GSC) e o status dos conectores (etapa saúde dos conectores, se já tiver sido entregue).
5. Acessibilidade: abre com teclado (Enter/Espaço), fecha com Esc, aria-describedby ligando o botão ao tooltip.
6. Regra para o futuro: acrescentar ao CLAUDE.md a linha "Toda métrica, alerta ou botão novo nasce com uma entrada em help-content.ts".

Textos: escreva um rascunho curto (até 2 frases, linguagem de cliente, sem jargão) e marque com // REVISAR. Eu reviso os textos depois, porque sou eu quem conhece o que o cliente entende.

Fora do escopo: tour guiado passo a passo, vídeos, busca dentro da /ajuda.

Regras: uma tela por vez, com print; sem mostrar chaves ou tokens; rodar npx tsc --noEmit e me mostrar o resultado antes de pedir OK de commit e push. Commitar só os arquivos desta etapa.
