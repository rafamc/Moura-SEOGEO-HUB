# Setup inicial guiado: prompts do Stitch

## Decisões (28/12/2026)

- Fluxo do cliente primeiro: Começo > Conta Google > Seus dados > Pronto. O "Adicionar cliente" do admin fica para depois.
- "Sair do setup" visível em todas as telas.
- Quem sai sem conectar: o setup **não reabre sozinho**. Fica um aviso fixo de "não conectado", com botão para retomar.
- "Já saiu do setup" fica no `user_metadata` do login (sem migration).
- Sem nada conectado, o Hub nunca pode parecer conectado.
- Tela 1 e aviso fixo aprovados. No desktop, as telas do setup usam 2 colunas para não ter rolagem.
- Abre sozinho só para cliente que ainda não saiu do setup daquele site e não tem nada ligado (nunca conectou o Google, ou conectou sem escolher nenhum dado).
- Conferido em 28/12/2026: o app do Google está "Em produção", ainda sem verificação. O prazo de 7 dias continua no código até o teste de um site piloto em 30/12/2026.

## Teste real em produção (28/12/2026)

Conta Google real, site `2027.rafaelmoura.net`, que nunca tinha sido conectado.

- Telas 1 a 4 concluídas. A tela 4 mostrou "Tudo certo", com os dois dados confirmados pelo Google.
- **Falha:** as duas listas já vieram marcadas ("Parece ser este") e não há como desmarcar. Não dá para salvar só um dado. Corrigida no código com "Não conectar agora" em cada lista. Retestada em produção em 28/12: as visitas ficaram de fora, a tela 4 mostrou "Ligamos uma parte" e a escolha salva do Analytics foi apagada.
- **Falha:** a tela 2 mandava clicar em "Continuar". O Google mostra o link "Acessar Moura Content Hub (não seguro)".
- O aviso de app não verificado mostra ao cliente o e-mail pessoal do desenvolvedor.
- Ainda não testado: abertura automática com login de cliente.

## Tela 2 (Conta Google)

- Stitch aprovado em 28/12/2026 (telas `noite_04` a `noite_07`).
- Permissão parcial no Google não grava a conexão (`google_error=missing_scopes`).
- O passo da tela 2 fica em `/comecar?passo=google`.

## Tela 3 (Seus dados)

- Stitch aprovado em 28/12/2026 (telas `noite_08` a `noite_11`); preview do código aprovado em seguida.
- Abre em `/comecar?passo=dados`. Dá para salvar só as visitas ou só a busca; o outro fica "Não conectado".
- "Salvar e conferir" grava e sincroniza; "Funcionando" só com o ok do Google.
- Search Console só conta como configurado se foi salvo ou se já sincronizou (o domínio preenchido por padrão não conta).

## Tela 4 (Pronto)

- O resultado "Conferimos os seus dados" saiu do passo 3 e virou o passo 4 (28/12/2026).
- Stitch em 28/12/2026 (telas `noite_12` a `noite_15`); preview do código aprovado em seguida.
- Três estados: tudo confirmado, só uma parte, nada confirmado. Sem o ok do Google, nada de verde.
- O prazo no rodapé usa os dias reais da conexão, não um "7" fixo.

## Prompt 1: Boas-vindas e aviso fixo (um só, 3 telas)

```
Crie 3 telas em português do Brasil para o "Moura Hub" (painel de SEO). O público é leigo, dono de um pequeno negócio: sem jargão, muito respiro. Não inventar números, gráficos nem depoimentos.

Visual "Noite" nas 3: fundo #14112B, cartão #181430 com borda branca 8% e cantos 20px, destaque coral #FF8A65 (botão principal, texto do botão #14112B), texto #FBF7F1, texto secundário #B9B3D1, informação em #A9B8F5, atenção em pêssego #F2B07B. Títulos em Funnel Display, uma palavra de destaque em Fraunces itálico, corpo em Onest. Botões em pílula.

TELA 1: Boas-vindas do assistente de configuração, desktop. Estilo onboarding de aplicativo, sem menu lateral.
Topo: logo "Moura Hub" à esquerda; à direita o botão "Sair do setup", sempre visível.
Abaixo: barra de progresso com 4 passos, "Começo" ativo: Começo, Conta Google, Seus dados, Pronto.
Cartão central (máx. 640px):
- Rótulo: "Seu site: exemplo.com.br"
- Título: "Vamos ligar os números do seu site"
- Texto: "São 3 passos, cerca de 3 minutos. O Hub só lê os dados. Ele não muda nada no seu site nem na sua conta Google."
- Aviso em destaque: "Este site ainda não está conectado a nada. Enquanto isso, o painel não mostra visitas nem contatos."
- Lista com status, cada item com nome, frase simples e selo "Não conectado":
  1. Conta Google: "A chave que libera a leitura dos dados"
  2. Google Analytics: "Quantas pessoas visitam e entram em contato"
  3. Search Console: "Como o seu site aparece na busca do Google"
- Botão principal: "Começar"
- Link discreto: "Pular por agora"
- Rodapé do cartão: "Você pode voltar a este passo a passo quando quiser."

TELA 2: a Tela 1 em mobile (390px).
Logo e "Sair do setup" na mesma linha. Progresso compacto: 4 traços, o primeiro em coral, com "Passo 1 de 4: Começo". Cartão em largura total com margem de 16px, título em até 3 linhas. Itens de status empilhados, selo sem quebrar em duas linhas. "Começar" em largura total e "Pular por agora" centralizado abaixo. Áreas de toque de no mínimo 44px.

TELA 3: Painel Principal em desktop, para quem saiu da configuração sem conectar nada.
Menu lateral de 248px e barra superior de 64px. Logo abaixo da barra, antes de qualquer conteúdo, um aviso fixo em faixa na largura do conteúdo, cartão com borda pêssego:
- Ícone de tomada desconectada em pêssego
- Título: "Este site ainda não está conectado"
- Texto: "O painel não mostra visitas nem contatos até você ligar a sua conta Google."
- Ícone pequeno de ajuda "?"
- Botão coral: "Retomar configuração"
O aviso não tem botão de fechar.
Abaixo, só 3 cartões vazios, com "—" no lugar do número e a legenda "Sem conexão". Nada de zero, gráfico ou selo positivo: a tela não pode parecer conectada.
```
