# Vigia diário da Segurança: prompt do Stitch

- O vigia roda 1 vez por dia, às 6h de Brasília, e só manda e-mail quando algo mudou.
- Os avisos vão só para o admin; o cliente não vê a faixa do vigia.
- Nome obrigatório: "verificação básica". Nunca "site seguro" nem "site protegido".

## Prompt único (3 telas)

```
Crie 3 telas em português do Brasil para o "Moura Hub" (painel de SEO). Frases curtas, sem jargão. Use exatamente os textos e dados abaixo: não inventar números, gráficos, notas nem selos. Nunca escrever "site seguro" ou "protegido".

Visual "Noite" nas 3: fundo #14112B, cartão #181430 com borda branca 8% e cantos 20px, destaque coral #FF8A65 (botão principal, texto do botão #14112B), texto #FBF7F1, texto secundário #B9B3D1, informação e boas notícias em #A9B8F5, atenção em pêssego #F2B07B. Sem verde e sem vermelho. Títulos em Funnel Display, uma palavra de destaque em Fraunces itálico, corpo em Onest. Botões em pílula. Ícones de linha fina.

TELA 1: página "Segurança", desktop 1366x650, com o mínimo de rolagem.
Menu lateral escuro à esquerda, com "Segurança" ativo.
Topo: título "Segurança", texto "Verificação básica do site, olhando de fora como um visitante." e, à direita, o botão "Atualizar verificação".
Faixa fina em coral translúcido com ícone de atenção: "Verificação básica, não garantia. Esta tela só mostra o que estas checagens simples encontraram."
Logo abaixo, uma linha com 3 cartões:
- Cartão largo (metade da largura), "Vigia diário": ícone de relógio, selo "Ativo" em #A9B8F5, frase "Última verificação automática: hoje, 6h02" e, menor, "Roda todo dia às 6h. Você recebe um e-mail só quando algo muda."
- Cartão "Abertos": 4
- Cartão "Resolvidos": 9
Abaixo, os filtros em pílula: Abertos, Resolvidos, Todos.
Depois, um cartão "HTTPS e certificado" com 1 alerta: selo "Alto", título "Certificado HTTPS vence em menos de 14 dias", botões "Como corrigir" e "Reverificar".

TELA 2: só o cartão "Vigia diário", ampliado, em 4 estados lado a lado (grade 2x2), cada um com um rótulo pequeno em cima:
- "Ativo": igual ao da Tela 1.
- "Site fora do ar": selo "Fora do ar" em #F2B07B, frase "Sem resposta desde 28/12, 6h02", menor "Os alertas antigos continuam como estavam."
- "Atrasado": selo "Atrasado" em #F2B07B, frase "Última verificação automática: há 3 dias", menor "O agendamento pode ter parado. Confira o Cron Job na Hostinger."
- "Ainda não rodou": selo neutro "Aguardando", frase "O vigia ainda não verificou este site", menor "A primeira verificação só registra a situação atual."

TELA 3: e-mail de aviso, largura 600px, coluna única, simples o bastante para abrir no Gmail e no Outlook: sem vidro, sem sombra, sem imagem de fundo, cores chapadas.
- Topo: logo "Moura Hub" e a data "28/12/2026".
- Título: "O que mudou nos seus sites"
- Bloco "Site Exemplo A" (exemplo-a.com.br), 2 linhas, cada uma com selo e frase:
  - Selo "Fora do ar" em #F2B07B: "O site não respondeu em duas tentativas"
  - Selo "Novo" em #F2B07B, com "crítico" ao lado: "Certificado HTTPS inválido ou vencido"
- Bloco "Site Exemplo B" (exemplo-b.com.br), 1 linha:
  - Selo "Resolvido" em #A9B8F5: "http:// não redireciona para https://"
- Botão coral: "Ver como corrigir"
- Rodapé pequeno: "Esta é uma verificação básica, feita de fora do site. Não é garantia de site seguro."
```
