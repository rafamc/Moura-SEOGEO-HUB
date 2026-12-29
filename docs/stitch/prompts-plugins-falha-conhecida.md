# Plugins com falha conhecida: prompt do Stitch

- A lista de plugins e temas vem do miniplugin "Moura Conector", que só envia dados ao Hub e não aceita comandos.
- O cartão do conector e a tela de instalação são só do admin. O cliente vê apenas os alertas.
- Nome obrigatório: "verificação básica". "Nenhuma falha conhecida" nunca vira "site seguro".
- Plugin que não consta na base nunca aparece como "ok".

## Prompt único (4 telas)

```
Crie 4 telas em português do Brasil para o "Moura Hub" (painel de SEO). Frases curtas, sem jargão. Use exatamente os textos e dados abaixo: não inventar números, gráficos, notas nem selos. Nunca escrever "site seguro", "protegido" ou "tudo certo".

Visual "Noite" nas 4: fundo #14112B, cartão #181430 com borda branca 8% e cantos 20px, destaque coral #FF8A65 (botão principal, texto do botão #14112B), texto #FBF7F1, texto secundário #B9B3D1, informação e boas notícias em #A9B8F5, atenção em pêssego #F2B07B. Sem verde e sem vermelho. Títulos em Funnel Display, uma palavra de destaque em Fraunces itálico, corpo em Onest. Botões em pílula. Ícones de linha fina.

TELA 1: página "Segurança", desktop 1366x650, com o mínimo de rolagem.
Menu lateral escuro à esquerda, com "Segurança" ativo.
Topo: título "Verificação básica de segurança" (destaque em "segurança") e, à direita, o botão "Atualizar verificação".
Faixa fina em coral translúcido com ícone de atenção: "Verificação básica, não garantia. Esta tela só mostra o que estas checagens simples encontraram."
Uma linha com 4 cartões de mesma altura:
- "Vigia diário": selo "Ativo" em #A9B8F5, frase "Última verificação automática: hoje, 6h02"
- "Moura Conector": ícone de tomada, selo "Em dia" em #A9B8F5, frase "Lista recebida hoje, 5h40", menor "18 plugins e 2 temas"
- "Abertos": 3
- "Resolvidos": 9
Filtros em pílula: Abertos, Resolvidos, Todos.
Cartão largo "Plugins e temas", com a frase "Compara as versões instaladas com uma base pública de falhas conhecidas." Dentro, 3 alertas em linhas compactas, separadas por linha fina. Cada linha: selo de gravidade à esquerda, título e frase no meio, versão à direita no formato "instalada → corrigida":
- Selo "Crítico": "Plugin Exemplo A tem falha conhecida", frase "Atualize para a versão 5.3.2 ou mais nova.", à direita "5.3.1 → 5.3.2"
- Selo "Médio": "Plugin Exemplo B tem falha conhecida", frase "Está desativado, mas os arquivos continuam no site. Atualize ou apague.", à direita "2.0.4 → 2.1.0"
- Selo "Alto": "Plugin Exemplo C tem falha conhecida", frase "Ainda não há correção publicada. Desative e procure um substituto.", à direita "1.8.0 → sem correção"
Rodapé do cartão, em texto secundário: "15 itens sem falha conhecida na base" e, ao lado, o link "2 não constam na base". Este link aberto mostra: "Plugin Exemplo D 3.2.0" e "Plugin Exemplo E 1.0.5", com a frase "Não dá para avaliar: a base não tem dados deles. Confira com o fabricante."

TELA 2: só o cartão "Moura Conector", ampliado, em 5 estados numa grade de 3 colunas, cada um com um rótulo pequeno em cima:
- "Sem conector": selo neutro "Não instalado", frase "Plugins não verificados", menor "Instale o Moura Conector para comparar as versões.", botão coral "Instalar conector"
- "Aguardando": selo neutro "Aguardando", frase "Chave criada, nenhuma lista recebida", menor "No WordPress, cole a chave e clique em Enviar agora.", link "Ver passo a passo"
- "Em dia": selo "Em dia" em #A9B8F5, frase "Lista recebida hoje, 5h40", menor "18 plugins e 2 temas", links discretos "Gerar outra chave" e "Revogar"
- "Desatualizada": selo "Desatualizada" em #F2B07B, frase "Última lista recebida há 5 dias", menor "Os alertas podem não refletir o site de hoje. Confira se o conector está ativo."
- "Chave revogada": selo "Revogada" em #F2B07B, frase "O Hub não aceita mais listas deste site", menor "Os alertas antigos continuam como estavam.", botão "Gerar nova chave"

TELA 3: página "Instalar o Moura Conector", desktop 1366x650, SEM rolagem, em 2 colunas.
Topo: link "Voltar para Segurança", título "Instalar o Moura Conector" (destaque em "Conector") e o nome do site: "Site Exemplo A".
Coluna esquerda (60%), 4 passos numerados e compactos:
1. "Baixe o plugin", botão "Baixar moura-conector.zip"
2. "Envie ao WordPress", texto "Plugins > Adicionar plugin > Enviar plugin. Depois, ative."
3. "Cole a chave", texto "Configurações > Moura Conector.", campo com a chave de exemplo "chave-de-exemplo-aparece-aqui", botão "Copiar" e aviso em #F2B07B "Copie agora: ela aparece só uma vez."
4. "Clique em Enviar agora", texto "A lista chega ao Hub em alguns segundos."
Embaixo dos passos, uma linha de situação com ícone de relógio: "Aguardando a primeira lista..."
Coluna direita (40%), cartão "O que ele faz", com duas listas curtas:
- "Envia": "Nome e versão dos plugins e temas", "Se cada um está ativo", "Versão do WordPress"
- "Não faz": "Não recebe comandos do Hub", "Não pede senha de administrador", "Não altera nada no site"
E a frase menor: "A chave só permite enviar esta lista e pode ser revogada quando você quiser."

TELA 4: e-mail de aviso, largura 600px, coluna única, simples o bastante para abrir no Gmail e no Outlook: sem vidro, sem sombra, sem imagem de fundo, cores chapadas.
- Topo: "Moura Hub" e a data "29/12/2026".
- Título: "O que mudou nos seus sites" (destaque em "mudou")
- Bloco "Site Exemplo A" (exemplo-a.com.br, em #B9B3D1, sem sublinhado), 2 linhas, cada uma com selo e frase:
  - Selo "Novo" em #F2B07B, com "crítico" ao lado: "Plugin Exemplo A, versão 5.3.1, tem falha conhecida. Atualize para a 5.3.2."
  - Selo "Resolvido" em #A9B8F5: "Plugin Exemplo F não tem mais a falha avisada"
- Bloco "Site Exemplo B" (exemplo-b.com.br, em #B9B3D1, sem sublinhado), 1 linha:
  - Selo "Conector parado" em #F2B07B: "Nenhuma lista de plugins recebida há 7 dias"
- Botão coral: "Ver como corrigir"
- Rodapé pequeno: "Esta é uma verificação básica. Não encontrar falha conhecida não é garantia de site seguro."
```

## Conferir no resultado

- Tela 3 cabe em 1366x650 sem rolar.
- Nenhum verde, vermelho, nota ou selo inventado.
- "Sem falha conhecida" e "não constam na base" aparecem separados.
- O domínio no e-mail está em #B9B3D1.
