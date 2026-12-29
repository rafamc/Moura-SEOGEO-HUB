# Menu lateral agrupado: prompt do Stitch

- O menu do admin tem 17 itens e rola em 1366x650. A meta é caber inteiro, com qualquer grupo aberto.
- Funciona como o menu do WordPress: o grupo abre e mostra as telas de dentro. Só um grupo fica aberto por vez.
- Os endereços das páginas não mudam. O menu do cliente continua sem grupos. No celular, fica como está.

## Prompt único (4 telas)

```
Crie 4 telas em português do Brasil para o menu lateral do "Moura Hub" (painel de SEO). O foco é só o menu. Use exatamente os textos abaixo: não inventar itens, números, contadores, selos nem avisos.

Visual "Noite" nas 4: fundo #14112B, menu #181430 com borda direita branca 8%, destaque coral #FF8A65, texto #FBF7F1, texto secundário #B9B3D1, detalhe em #A9B8F5. Sem verde e sem vermelho. Títulos em Funnel Display, uma palavra de destaque em Fraunces itálico, corpo em Onest. Itens em pílula. Ícones de linha fina.

REGRAS DO MENU (telas 1, 2 e 4):
- Largura de 248px, altura de 650px, SEM barra de rolagem. Tudo precisa aparecer, com folga embaixo.
- Todo nome fica em uma linha só, com letra de 13px. Itens soltos e nomes de grupo com cerca de 36px de altura; itens de dentro com cerca de 30px.
- Item solto: ícone, nome e um "?" discreto dentro de um círculo fino, à direita.
- Nome de grupo: ícone, nome, "?" discreto e uma seta pequena à direita. Seta para baixo quando fechado, para cima quando aberto.
- Item de dentro: sem ícone, recuado para alinhar com o nome do grupo, com uma linha vertical fina à esquerda ligando os itens, e "?" discreto à direita.
- Só um grupo aberto por vez.
- Página atual: pílula roxa #2A2450, texto #FBF7F1 e filete coral à esquerda. O nome do grupo dela fica em #FBF7F1, sem pílula.

PARTES DO MENU, de cima para baixo (telas 1 e 2):
1. Marca "MOURA HUB", com "SEO · GEO · CONTEÚDO" pequeno embaixo.
2. Uma linha compacta com o site atual: círculo com a letra "S" e "site-exemplo.com.br". Sem cartão grande e sem outros textos.
3. Itens soltos: "Painel Principal" e "Alertas".
4. Grupos, nesta ordem:
   - "Resultados": Relatório, Retrospectiva 2026, Visitas de IA, Painéis BI
   - "Conteúdo": Silos & Pautas, Serviços & Páginas
   - "Saúde do site": Auditoria SEO/GEO, Erros 404, Segurança
   - "Administração": Checklist, Onboarding & APIs, Dados & Marcos, Usuários, Outbound
5. Rodapé fixo, separado por linha fina, com "Ajuda" e "Sair" lado a lado, cada um com ícone.

TELA 1: página do administrador, desktop 1366x650.
Menu completo, com o grupo "Saúde do site" aberto e "Segurança" como página atual. Os outros 3 grupos fechados.
Área da direita bem simples: caminho "Hub / Segurança", título "Verificação básica de segurança" (destaque em "segurança") e 3 cartões vazios, sem texto.

TELA 2: a mesma página, desktop 1366x650, no caso mais apertado.
Menu completo, com o grupo "Administração" aberto, mostrando os 5 itens, e "Usuários" como página atual. Os outros 3 grupos fechados. Continua sem barra de rolagem.
Área da direita: caminho "Hub / Usuários", título "Usuários do Hub" (destaque em "Hub") e 3 cartões vazios, sem texto.

TELA 3: só as peças do menu, ampliadas, numa grade de 3 colunas, cada uma com um rótulo pequeno em cima:
- "Grupo fechado": "Resultados", texto em #B9B3D1, seta para baixo
- "Mouse em cima": o mesmo grupo, com fundo branco 4% e texto #FBF7F1
- "Grupo aberto": "Resultados" com os 4 itens de dentro, seta para cima
- "Fechado, com a página atual dentro": "Saúde do site" fechado, texto #FBF7F1 e um ponto coral ao lado do nome
- "Página atual": "Segurança" dentro de "Saúde do site" aberto, em pílula roxa com filete coral
- "Foco pelo teclado": "Conteúdo" com contorno de 2px em #A9B8F5

TELA 4: página do cliente, desktop 1366x650, com menu SEM grupos.
Mesma marca, mesma linha do site e mesmo rodapé com "Ajuda" e "Sair". Itens soltos, nesta ordem: Painel Principal, Retrospectiva 2026, Visitas de IA, Conectar Google, Auditoria SEO/GEO, Segurança, Painéis BI. "Painel Principal" é a página atual.
Área da direita: caminho "Hub / Painel Principal", título "Visão geral do site" (destaque em "site") e 3 cartões vazios, sem texto.
```

## Conferir no resultado

- Nas telas 1, 2 e 4, o menu cabe inteiro em 650px, sem barra de rolagem. A tela 2 é a mais importante.
- Estão lá os 17 itens do admin: 2 soltos, 14 dentro dos grupos e "Ajuda" no rodapé.
- Nenhum nome quebrou em duas linhas nem foi cortado com "...".
- Dá para saber em que página se está mesmo com o grupo fechado (ponto coral).
- Não apareceu contador, selo "novo" nem item inventado.

## Para o código (não vai no Stitch)

- O grupo da página atual abre sozinho ao carregar. Abrir outro fecha o anterior.
- O botão "Conectar Google" sai do rodapé do admin: a mesma tela está em Administração > Onboarding & APIs. O cliente já tem o item no menu.
- O texto "7 sites autorizados" sai do menu, porque o seletor do topo já lista os sites.
- Cada grupo é um botão com `aria-expanded` e funciona pelo teclado.
- Os 4 grupos ganham entrada no `help-content.ts`, para o "?".
- Tela nova entra num grupo existente: conferir de novo a altura em 1366x650.
