# Achados para os prompts do painel-moura-digital (rascunho, Etapa 7 do Hub)

Coletados ao comparar o prompt do Técnico-industrial (EXSTO) sem e com o botão Refinar.
Vira o prompt final para abrir no chat do projeto do painel ao fim da Etapa 7.

## Bugs e dados
1. **PDF de outro site entrou no diagnóstico**: o bloco ANTES do card EXSTO trouxe "O relatório é de leucotron.com.br". Sugestão: validar se o domínio do PDF bate com o site do card antes de montar o prompt, e bloquear ou avisar quando não bater, para que esse texto nunca chegue ao conceito do cliente.
2. **Numeração das regras pula a #7** (ela só aparece com o Playful ligado). Confuso para o modelo e para quem lê: renumerar dinamicamente ou deixar a #7 como "não se aplica".

## Conflitos internos do Refinar (#12)
3. **"Sem glow" vs. sombra âmbar no hover**: a #12 mantém "sem glow por cima", mas a receita de rollover usa `hover:shadow-[0_20px_50px_rgba(ACENTO,.25)]`, que em fundo escuro vira glow colorido. Sugestão: sombra neutra (preto/azul-escuro) no hover.
4. **Borda cônica âmbar girando** (`rf-spin`) também lê como neon em fundo escuro. Avaliar trocar por uma borda estática que só clareia.
5. **Precedência implícita**: a #12 passa por cima do "PROIBIDO brilho ou orb radial" do Técnico-industrial, mas o texto da linguagem continua dizendo "proibido". Sugestão: quando o Refinar estiver ligado, reescrever ou omitir essa linha da linguagem, em vez de deixar duas ordens contraditórias para o modelo resolver.

## Boas práticas que funcionaram (manter e replicar)
6. **Código pronto + checagem final** ("descrever em comentário não vale"): o Stitch obedeceu quase literalmente. Vale levar o mesmo padrão para as regras de linguagem mais desobedecidas.
7. `prefers-reduced-motion` e "zero setTimeout" bem especificados.

8. **Dizer o que NÃO existe**: ao montar os prompts do Hub, o Login quase ganhou "Entrar com Google" e "Esqueci minha senha", que não existem. Nos prompts do painel, vale uma linha "NÃO inclua: …" por seção com os recursos que o site do prospect não tem (loja, área do cliente, blog), em vez de só "não invente".
9. **Prompt-mestre + prompts curtos por tela**: no Hub, o design system e a casca nascem no prompt 01 e os demais só dizem "mesmo projeto, mesma casca, mude o conteúdo". Se o painel algum dia gerar mais de uma página por prospect (ex.: página de serviço), o mesmo padrão evita repetir o prompt inteiro.

10. **Checagem final funciona**: nas 12 telas do Hub, zero bold, zero loop, zero setTimeout e zero vermelho/verde, com no máximo 5 elementos com blur. As proibições com número e "confira antes de entregar" foram 100% obedecidas.
11. **Imagens do Stitch expiram**: as fotos vêm hospedadas no Google e não carregaram na revisão. Confirma o valor do comando de "canvas separado por imagem" e sugere deixá-lo automático no empacotamento.
12. **Textos de ajuda podem carregar termos antigos**: o tooltip de "Painéis BI" saiu como "Relatórios executivos Looker", embora o prompt pedisse "nenhuma referência ao Looker". Proibições de termo precisam citar também tooltips e textos alternativos.

## (continua — mais achados durante as telas)
