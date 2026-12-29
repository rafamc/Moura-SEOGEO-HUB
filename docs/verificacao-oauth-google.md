# Verificação OAuth no Google: pacote do Moura Content Hub

Escrito em 28/12/2026. **Nada foi enviado ao Google e nada foi alterado no Google Cloud.**
Projeto: "Moura SEOGEO HUB".

Analogia WP: publicar o app foi colocar o plugin no ar. Verificar é passar pela revisão do repositório WordPress.org: alguém confere se o que o plugin faz bate com o que ele declara.

## 0. Resumo

- **A marca já está verificada.** Falta só a verificação de **acesso a dados**.
- **Só um escopo pede verificação:** `analytics.readonly`. Sem escopo restrito, **não há auditoria de segurança paga (CASA)**.
- **Não envie ainda.** Há pontos que tendem a gerar reprovação (seção 4, itens 🔴).
- Prazo estimado pelo Google: até 10 dias úteis depois do envio, sem garantia.

Ordem sugerida: corrigir 🔴 → publicar → gravar o vídeo → preencher o formulário → enviar.

**Alternativa:** ficar sem verificar. Funciona até **100 usuários na vida do projeto** (não zera), e todo cliente vê o aviso de app não verificado.

## 1. Situação hoje (lida no Console em 28/12/2026)

| Item | Valor |
|---|---|
| Tipo / status | Externo, Em produção, 2 de 100 usuários |
| Marca | ✅ Verificada |
| Acesso a dados | ❌ Não verificado |
| Nome do app | Moura Content Hub |
| Logotipo | Enviado |
| Página inicial | `https://hub.rafaelmoura.net/login` ⚠️ |
| Política de privacidade | `https://hub.rafaelmoura.net/privacidade` |
| Termos | `https://hub.rafaelmoura.net/termos` |
| Domínio autorizado | `rafaelmoura.net` |
| Clientes OAuth | 1 ("Hub Web") |

## 2. Escopos pedidos (`src/lib/google-apis.ts`, `GOOGLE_OAUTH_SCOPES`)

| Escopo | Classe no Console | Precisa justificar? | Onde o Hub usa |
|---|---|---|---|
| `openid`, `email`, `profile` | Não confidencial | Não | Mostrar qual conta está conectada |
| `webmasters.readonly` | **Não confidencial** | Não | Lista de sites; cliques, impressões, posição, páginas, consultas, aparência na busca |
| `analytics.readonly` | **Confidencial** | **Sim** | Admin API (lista de contas e propriedades); Data API (eventos de contato por data e página de entrada, total de sessões, sessões e eventos-chave vindos de IAs) |

Os dois de dados são somente leitura, os mais estreitos para o que o Hub faz.

## 3. Requisitos (documentação oficial, lida em 28/12/2026)

**Verificação de escopo confidencial** ([guia](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification), [requisitos](https://support.google.com/cloud/answer/13464321), [envio](https://support.google.com/cloud/answer/13461325))
- App em produção e marca verificada.
- Justificativa por escopo, explicando por que um escopo mais estreito não serve.
- Nada de pedir escopo para "recurso futuro".

**Vídeo** ([demo video](https://support.google.com/cloud/answer/13804565))
- Fluxo completo, incluindo a autorização OAuth.
- Tela de consentimento **em inglês**, com os mesmos escopos do pedido.
- Nome e marca iguais aos cadastrados.
- Cada escopo sendo usado de verdade no app.
- Barra de endereço mostrando o **client ID**.
- YouTube como **Não listado**.

**Página inicial** ([App Homepage](https://support.google.com/cloud/answer/13807376), [marca](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification))
- Pública, em domínio seu, **sem ser só uma tela de login**.
- Sem redirecionamento, explicando o app e o uso dos dados.
- Com link para a mesma política de privacidade cadastrada.

**Política de privacidade** ([App Privacy Policy](https://support.google.com/cloud/answer/13806988))
- Como o app **acessa, usa, armazena e compartilha** dados do Google.
- Como **protege**, por quanto tempo **guarda** e como se **apaga**.
- Mesmo domínio da página inicial; página própria (não PDF nem iframe).

**Uso Limitado** ([User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), [FAQ](https://support.google.com/cloud/answer/13463817))
- Só para recursos visíveis no app.
- Transferir a terceiros só para prestar o recurso e com consentimento (ou segurança, lei, venda da empresa).
- **Pessoas não leem os dados** sem concordância do usuário (exceções: segurança, lei, operação interna com dados agregados).
- Proibido: anúncios, venda, corretores de dados, análise de crédito, treinar modelos de IA genéricos.
- Vale também para dados **agregados ou derivados**.

**Termos de uso:** não encontrei exigência específica de conteúdo.

**Avaliação de segurança (CASA):** [só para escopos restritos](https://support.google.com/cloud/answer/13465431). Não se aplica.

## 4. Lacunas

🔴 provável reprovação · 🟡 recomendado

**Situação em 28/12/2026:** itens 1 a 5 corrigidos no código local; **falta publicar** e trocar a URL no Branding. O relógio de 7 dias segue ligado até o teste de 30/12 (só os textos saíram).

| # | | Lacuna | O que fazer |
|---|---|---|---|
| 1 | 🔴 | Página inicial é a `/login`: tela de acesso, `/` redireciona para ela e o HTML sai **vazio** do servidor (é desenhado pelo JavaScript, sem o link de privacidade) | Criar `/sobre`, pública e renderizada no servidor; liberar em `src/middleware.ts` (`PUBLIC_PATHS`); trocar a URL no Branding |
| 2 | 🔴 | A política diz "não compartilhamos com terceiros", mas há Supabase (banco), Hostinger (servidor) e a **exportação da Ponte Claude**, que leva números derivados do GA4 e do Search Console para uma IA | Declarar (texto na seção 5) **ou** tirar essas métricas da exportação |
| 3 | 🔴 | Não há prazo de **retenção** | Definir e escrever (decisão sua, seção 5) |
| 4 | 🔴 | Não diz que a **Moura Digital (admin) vê os números** dos clientes | Declarar e pedir concordância ao conectar |
| 5 | 🔴 | Textos do app dizem "fase de teste" e "vale 7 dias", o contrário de "Em produção". Apareceriam no vídeo | Corrigir `SetupGoogle.tsx`, `connector-health.ts`, `ConnectorHealthBadges.tsx` e `help-content.ts` |
| 6 | 🟡 | "Dados que acessamos" não cita a lista de propriedades e cita "usuários", que o Hub não busca | Ajustar o texto |
| 7 | 🟡 | Exclusão de métricas é só por e-mail e não há rotina no app | Ter o procedimento pronto (apagar no Supabase) ou criar o botão |
| 8 | 🟡 | Sem frase sobre IA/treinamento, sem aviso de mudanças na política, sem a frase de Uso Limitado em inglês | Incluir (seção 5) |
| 9 | 🟡 | Página só em português | Acrescentar um resumo em inglês no fim |
| 10 | 🟡 | Botão "Conectar com o Google" não segue as [diretrizes de marca](https://developers.google.com/identity/branding-guidelines); o app se chama "Moura Hub" em algumas telas | Unificar para "Moura Content Hub" |

Já atende: HTTPS, domínio próprio, política e termos públicos e no mesmo domínio, tokens criptografados (AES-256-GCM), desconexão que revoga e apaga o token, menção ao Uso Limitado.

## 5. Textos sugeridos para `/privacidade`

Revise antes de publicar. Não sou advogado.

**Acesso.** "Do Google Analytics lemos os nomes das suas contas e propriedades, sessões, origens de tráfego, páginas de entrada e eventos de contato. Do Search Console lemos a lista dos seus sites, consultas, páginas, cliques, impressões, posição e aparência na busca."

**Quem vê.** "Ao conectar sua conta, você concorda que a equipe da Moura Digital veja esses números para prestar o serviço de SEO/GEO contratado."

**Compartilhamento.** "Não vendemos seus dados nem os usamos em publicidade. Eles passam apenas por fornecedores que fazem o Hub funcionar: Supabase (banco de dados) e Hostinger (hospedagem)."

Se mantiver a Ponte Claude: "Para preparar recomendações, a Moura Digital pode enviar totais resumidos das suas métricas a um assistente de IA (Claude, da Anthropic), com o treinamento de modelos desativado." ⚠️ Antes de publicar essa frase, confirme nas configurações da conta Claude que o uso para treinamento está **desligado**.

**IA.** "Não usamos dados das APIs do Google para desenvolver ou treinar modelos de inteligência artificial."

**Mudanças.** "Se mudarmos a forma de usar seus dados, avisaremos por e-mail antes."

**Uso Limitado (em inglês).** "Moura Content Hub's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements."

### ✍️ Sua decisão 1: retenção e exclusão

Escreva aqui a regra que você **consegue cumprir**:

> **Decidido em 28/12/2026:** guardamos enquanto o contrato durar; depois que desconecta ou encerra, apagamos em até 90 dias; pedidos de exclusão atendidos em até 15 dias. A exclusão é feita por botão do admin em Dados → Exclusão de dados (precisa da migração 0011).

Pense em: a comparação "antes e depois" e a retrospectiva precisam de histórico longo (o Search Console só guarda cerca de 16 meses, então o que apagar pode não voltar).

### ✍️ Sua decisão 2: Ponte Claude

- **Declarar** (mantém seu fluxo; mais texto para o revisor questionar).
- **Tirar as métricas do Google da exportação** (aprovação mais simples; o Claude perde esse contexto).

> **Decidido em 28/12/2026:** tirar. A exportação leva só achados, total de posts e achados abertos.

## 6. Roteiro do vídeo

### Preparação
- [ ] Itens 🔴 publicados em produção.
- [ ] **Site de demonstração** no Hub (conectar grava por cima da conexão do site escolhido).
- [ ] **Segunda conta Google**, em inglês, com leitura no GA4 e no Search Console do rafaelmoura.net. Motivo: desconectar revoga a autorização no Google e pode derrubar outros sites ligados à mesma conta.
- [ ] Usuário do Hub com **perfil de cliente** que só vê o site de demonstração (não aparecem nomes de clientes reais).
- [ ] Ensaiar uma vez. O perfil de cliente tem "Sincronizar Dados Reais Agora" e "Desconectar" no Onboarding (conferido no código).
- [ ] Janela limpa, sem favoritos, outras abas ou notificações. Nunca mostrar `.env`, Supabase ou o client secret.

### Cenas (3 a 5 minutos, legendas em inglês)

| # | Tela e ação | Legenda / narração em inglês | O que prova |
|---|---|---|---|
| 1 | Abrir `/sobre`, rolar, clicar em Privacy Policy | "Moura Content Hub is an SEO dashboard for Moura Digital clients. This is its public home page and privacy policy." | Marca, página, política |
| 2 | Login com o usuário de demonstração | "Access is by invitation. The client signs in to their own dashboard." | Contexto |
| 3 | Tela "Conecte a sua conta Google", clicar no botão | "The client chooses to connect their Google account. The Hub only reads data." | Início do consentimento |
| 4 | Tela do Google em inglês. Ampliar a barra de endereço e **parar 5 s** no `client_id` | "Here is our OAuth client ID in the address bar." | Client ID |
| 5 | Escolher a conta; no aviso, Advanced → Go to Moura Content Hub | "The app is not verified yet, so Google shows this warning." | Fluxo real |
| 6 | Tela de permissões: mostrar **todas**, marcar as duas e Continue | "We request read-only access to Google Analytics and Search Console, plus basic profile to identify the account." | Escopos |
| 7 | Volta ao Hub: e-mail conectado | "The email shows which Google account is connected." | `email`, `profile` |
| 8 | Escolher a propriedade GA4 e o site do Search Console | "analytics.readonly lists the user's Analytics properties. webmasters.readonly lists their verified sites." | Os dois escopos |
| 9 | "Sincronizar Dados Reais Agora" e abrir o painel: cliques, impressões, consultas, páginas | "Search Console data: clicks, impressions, position, queries and pages." | `webmasters.readonly` |
| 10 | Mostrar contatos e sessões vindas de IAs | "Analytics data: contact events by landing page, sessions, and visits from AI assistants." | `analytics.readonly` |
| 11 | Onboarding → Desconectar | "The user can disconnect at any time. The token is revoked and deleted." | Controle do usuário |
| 12 | `myaccount.google.com/permissions` | "Access can also be removed from the Google account." | Revogação |

## 7. Justificativas

O campo do formulário aceita **até 1.000 caracteres**. Envie em inglês.

### `analytics.readonly` (obrigatória)

```text
Moura Content Hub is an SEO dashboard for Moura Digital clients, who connect their own Google account. We use analytics.readonly to: (1) list the user's GA4 accounts and properties (Admin API) so they can pick their site instead of typing an ID; (2) run Data API reports on the selected property: total sessions, contact events (such as WhatsApp clicks and form submissions) by date and landing page, and sessions and key events from AI assistants. The results appear on the client's dashboard, showing which pages generate contacts. Access is read-only; we never change the Analytics account. This is the narrowest scope that allows both listing properties and reading reports. We do not sell the data, use it for ads, or use it to train AI models.
```

Em português (para você conferir): lista suas propriedades para escolher em um menu, lê sessões, eventos de contato e visitas vindas de IAs, mostra no painel, não altera nada, não vende, não anuncia, não treina IA.

### Os demais (o formulário não pede; guardar para se o revisor perguntar)

- **`webmasters.readonly`:** "Lists the user's verified Search Console sites and reads clicks, impressions, position, pages, queries and search appearance to show organic search performance on their dashboard. Read-only; we never submit or remove anything."
- **`openid`, `email`, `profile`:** "Identifies which Google account is connected, so the user can confirm or change it."

Se o item 2 for resolvido **declarando** a Ponte Claude, acrescente ao revisor: "Aggregated totals may be processed by an AI assistant, with user consent and model training disabled, to prepare recommendations shown to the client."

## 8. Checklist da Central de verificação

**Antes**
- [ ] Decisões 1 e 2 tomadas.
- [ ] Itens 🔴 (1 a 5) no ar.
- [ ] `rafaelmoura.net` verificado no Search Console por um dono ou editor do projeto.
- [ ] E-mails de suporte e de contato do desenvolvedor corretos (o Google avisa por eles; olhar também o spam).

**Branding** (terminar antes; mudanças ficam travadas durante a análise)
- [ ] Página inicial → `https://hub.rafaelmoura.net/sobre`
- [ ] Privacidade e termos: conferir as URLs
- [ ] "Verify Branding" e publicar de novo, se o Console pedir (o resultado vale 7 dias)

**Acesso a dados**
- [ ] Os 5 escopos listados, nenhum a mais
- [ ] Colar a justificativa de `analytics.readonly`
- [ ] Colar o link do vídeo (Não listado)
- [ ] Salvar

**Central de verificação**
- [ ] "Prepare for verification" → revisar → enviar
- [ ] Responder os e-mails do Google

**Depois de aprovado**
- [ ] Trocar o texto "Aviso de app não verificado" em `SetupGoogle.tsx`
- [ ] Escopo novo no futuro exige nova verificação

## 9. Achados à parte (não bloqueiam a verificação)

- **Client secret duplicado:** o cliente "Hub Web" tem mais de um. O Console recomenda desativar e excluir o antigo, **depois** de confirmar qual o app usa. Excluir o errado derruba a conexão com o Google.
- **Conexões antigas:** as autorizadas enquanto o app estava em teste provavelmente ainda vencem em 7 dias. Reconecte cada uma uma vez.
- **Desconectar um site** pode derrubar outros ligados à mesma conta Google (a revogação vale para a autorização inteira). Vale testar e tratar no código.

## Fontes e limites

- Escopos e status: Console, projeto Moura SEOGEO HUB, somente leitura.
- Requisitos: links da seção 3, lidos via ferramenta de busca de páginas. Confira o texto oficial antes de enviar.
- Lacunas: leitura do código local e das páginas em produção. Não testei o fluxo de consentimento nem o formulário "Prepare for verification".
