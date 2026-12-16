# Backlog do Moura Hub — brainstorm de 16/12/2026

Ideias para pensar. Nada aqui está agendado, a não ser o item 6.

**Regra de arquitetura:** a inteligência própria do Hub fica só no que é diferencial dele (ser encontrado, converter, conteúdo). Todo o resto entra como conector via API: o Hub não coleta dado, ele cruza dados.

| # | Item | Notas | Status |
|---|---|---|---|
| 1 | Tooltips (bolinha "?") e aba de instruções de uso | Começar agora, antes de o Hub crescer | Ideia |
| 2 | Auditoria em duas camadas | (a) qualidade do trabalho feito por cliente; (b) auditoria do próprio Hub. Tudo ancorado em resultado real: posição, tráfego, menções em IA, contatos. Se a nota do Hub sobe e o resultado não, o erro está no Hub | Ideia |
| 3 | Medição de conversão | (a) Alertas de instrumentação: CTA sem ID ou evento, formulário sem conversão, WhatsApp ou telefone sem rastreio; (b) painel com o funil por cliente via GA4 (visita → clique no CTA → contato), comparando mês contra mês | Ideia |
| 4 | Módulo WhatsApp | API oficial da Meta mais agente de autoresposta, para medir as conversas. Pode virar serviço pago (implantação + mensalidade). Antes, pesquisar custo, provedor e LGPD e perguntar às clientes piloto se pagariam | Ideia, risco alto |
| 5 | Conector de e-mail marketing (só leitura) | Puxar cliques via API e UTM da ferramenta do cliente (RD, Mailchimp). O Hub não envia e-mail. Só entra quando algum cliente usar e-mail de verdade | Baixa prioridade |
| 6 | Saúde dos conectores | Status por conector, aviso de "dado desatualizado" em vez de zero, botão Reconectar | **Rodando em 16/12** |
| 7 | Conector Google PageSpeed | API gratuita. Guardar nota e Core Web Vitals por página com histórico e alerta de queda. Precisa de fila por causa da cota | Ideia |
| 8 | Sugestão de pauta por dados cruzados | GA4 (o que a pessoa leu e como chegou) + Search Console (a busca exata) + silos, gerando a próxima pauta com o motivo. Ex.: muita impressão e pouco clique vira pauta. Keyword Planner fica para depois (exige conta de Ads) | Ideia, é o diferencial |

## Perguntas abertas
- **SaaS ou ferramenta da agência?** Ainda sem resposta (Rafael, 16/12). Por padrão, o Hub é um asset da Moura Digital dentro do plano "sistema de presença digital" (site + cuidado contínuo). Só vira SaaS se aparecerem os sinais abaixo. Revisar em **março/2027**.
  - Sinal 1: clientes no Hub têm resultado mensurável melhor (item 2, auditoria de negócio).
  - Sinal 2: testadores de fora (amigos) usam sozinhos, sem o Rafael operar por eles.
  - Sinal 3: alguém pergunta "posso pagar só pelo painel, sem a agência?".
  - Para manter a porta aberta sem custo: cada dado amarrado ao seu site/cliente, visão de cliente separada, nada de "só o Rafael entende".
  - Testadores grátis pagam com contrapartida: acesso aos dados, 15 min de feedback por mês e depoimento se funcionar.
- **Duas pastas do Hub.** A oficial é `C:\...\moura-content-hub`: tem o remote do GitHub e os commits do Stitch. `D:\xamppp\htdocs\MouraHub SEO` não tem remote e está parada no commit inicial. Aposentar a pasta do D:.
- **Outbound:** como funciona hoje no Hub? Ler o cronograma antes de opinar.
- **Venda fechada fora do site:** precisa de registro manual (contato → proposta → fechou) com cobrança automática de desfecho.
