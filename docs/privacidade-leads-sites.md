# Textos de privacidade para os sites com registro de leads

Publique **antes** de ligar o registro no Hub. Use a versão do modo em que o site está.
O que está entre `[COLCHETES]` precisa ser preenchido.

## Versão A: modo completo (rafaelmoura.net)

### Frase perto do formulário

Substitui a atual, "Seus dados são usados apenas para responder ao seu contato", que deixa de ser exata.

> Usamos seus dados para responder e acompanhar o seu pedido. Eles chegam por e-mail e ficam registrados no nosso painel de atendimento. Veja a [Política de Privacidade](/politica-de-privacidade/).

### Trecho da política de privacidade

> **Quando você envia o formulário de contato**
>
> Recebemos por e-mail o que você preencheu: nome, WhatsApp, e-mail, empresa e mensagem.
>
> Também registramos esses dados no Moura Hub, o painel que usamos para acompanhar os atendimentos. Nele ficam ainda a página de onde você enviou o formulário, a data, a etapa do atendimento e anotações sobre a conversa. Só o administrador do painel vê esse registro.
>
> Antes de chegar ao painel, os dados ficam guardados neste site até o painel confirmar que recebeu, por no máximo 30 dias. O painel funciona com serviços da Supabase (banco de dados) e da Hostinger (hospedagem).
>
> Depois de 12 meses sem mudança no registro, seus dados pessoais são apagados do painel automaticamente. Ficam só a origem do contato, a etapa e as datas, para contagem. Esse prazo não vale para as mensagens que ficam no nosso e-mail ou no WhatsApp.
>
> Para pedir uma cópia, corrigir ou apagar seus dados, fale conosco por [E-MAIL OU CANAL DE CONTATO]. Ao pedir para apagar, diga se quer apagar também as conversas por e-mail e WhatsApp.

## Versão B: modo mínimo (site de saúde)

### Frase perto do formulário

> Usamos seus dados para dar retorno ao seu contato. A mensagem vai só para o nosso e-mail; no painel de atendimento ficam seu nome e contato. Evite contar detalhes de saúde aqui. Veja a [Política de Privacidade]([ENDEREÇO DA POLÍTICA]).

### Trecho da política de privacidade

> **Quando você envia o formulário de contato**
>
> Recebemos por e-mail o que você preencheu, inclusive a mensagem.
>
> Também registramos seu nome, telefone e e-mail no Moura Hub, painel operado pela Moura Digital, que cuida do nosso site. Nele ficam ainda a origem do contato, a data e a etapa do atendimento. **A mensagem que você escreveu não é enviada a esse painel.** Só o administrador do painel vê o registro.
>
> Antes de chegar ao painel, seu nome e contato ficam guardados neste site até o painel confirmar que recebeu, por no máximo 30 dias. O painel funciona com serviços da Supabase (banco de dados) e da Hostinger (hospedagem).
>
> Depois de 12 meses sem mudança no registro, seus dados pessoais são apagados do painel automaticamente. Ficam só a origem do contato, a etapa e as datas, para contagem. Esse prazo não vale para as mensagens que ficam no nosso e-mail ou no WhatsApp.
>
> Para pedir uma cópia, corrigir ou apagar seus dados, fale conosco por [E-MAIL OU CANAL DE CONTATO].

## Fato técnico (conferido no código)

- No modo mínimo, empresa, mensagem, página e anotação são barradas no plugin, no servidor e no banco.
- Sem confirmação recente do Hub (48 horas), o plugin guarda só o mínimo, mesmo em site no modo completo.
- Se o Hub responder que o registro está desligado, a fila do WordPress é apagada sem enviar.
- A fila é limpa uma vez por dia pelo agendador do WordPress, que depende de visitas ao site.
- **Exceção dos 30 dias:** com o plugin só desativado, a fila fica parada e nada a apaga. Parou de usar? **Apague** o plugin, porque isso apaga a fila.
- O e-mail do formulário não muda, e nenhum desses prazos vale para ele.
- Os 12 meses contam da última mudança no registro, não da data do envio.

## Para confirmar antes de publicar

- O campo de mensagem não pode ser ligado por engano ao campo "nome" ou "telefone" na tela do plugin: aí ela iria para o Hub.
- Outro plugin do site guarda cópia dos envios? O Elementor Pro, por exemplo, pode guardar em "Envios". Se guardar, o texto precisa dizer.
- O formulário do site de saúde usa Elementor, e o Conector 1.4 só lê o Contact Form 7. A versão B vale quando isso existir ou se os contatos forem registrados à mão. Se forem à mão, tire o parágrafo "Antes de chegar ao painel".

## Para o advogado

- Qual é a base legal do registro e se é preciso pedir consentimento (caixa de marcar).
- Quem é controlador e quem é operador entre a Moura Digital e cada cliente, e se falta cláusula no contrato.
- Se é preciso indicar encarregado, e como identificar a empresa no texto (nome e CNPJ).
- Se 12 meses é um prazo adequado, principalmente em site de saúde.
- Se o servidor da Supabase fora do Brasil exige aviso de transferência internacional. Confira a região no painel da Supabase.
- Se o contato com uma clínica já conta como dado de saúde, mesmo sem a mensagem.
- Como tratar as cópias de segurança (backups) da hospedagem e do banco depois de um pedido de exclusão.
