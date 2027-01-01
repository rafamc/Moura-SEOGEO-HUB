/**
 * Dicionário central de ajuda do Hub.
 *
 * Todo texto de tooltip "?" e da página /ajuda sai DAQUI (como um arquivo de
 * strings/tradução no WordPress). As telas só passam a chave: <HelpTooltip helpKey="painel.cliques" />.
 *
 * Regra: toda métrica, alerta ou botão novo nasce com uma entrada aqui.
 * Textos marcados // REVISAR são rascunho: o Rafael revisa a linguagem de cliente.
 */

export type HelpScreen = "painel" | "auditoria" | "conteudo" | "servicos" | "dados" | "outbound" | "onboarding" | "usuarios" | "seguranca" | "retrospectiva" | "ia" | "erros404" | "robos" | "alertas" | "relatorio" | "checklist" | "perguntas" | "concorrentes" | "leitura" | "leads";

export interface HelpEntry {
  screen: HelpScreen;
  title: string;
  text: string;
  /** id da seção na /ajuda (vira /ajuda#anchor no "Saiba mais"). */
  anchor: string;
}

/** Ordem e títulos das seções da /ajuda. */
export const HELP_SCREENS: { id: HelpScreen; label: string; intro: string }[] = [
  { id: "painel", label: "Painel", intro: "Os números principais do site, num lugar só." }, // REVISAR
  { id: "alertas", label: "Alertas", intro: "Quedas, contatos parados e conexões caídas em todos os sites (só o administrador vê)." }, // REVISAR
  { id: "checklist", label: "Checklist", intro: "O que conferir para os números do site serem confiáveis e a entrega do WordPress ficar completa (só o administrador vê)." }, // REVISAR
  { id: "relatorio", label: "Relatório", intro: "O e-mail de resultados para o cliente: você revisa e envia (só o administrador vê)." }, // REVISAR
  { id: "leads", label: "Leads", intro: "Quem procurou o site e em que etapa cada contato está (só o administrador vê)." }, // REVISAR
  { id: "retrospectiva", label: "Retrospectiva", intro: "O ano do site no Google, para rever e mostrar." }, // REVISAR
  { id: "ia", label: "Visitas de IA", intro: "Quem chegou pelo ChatGPT e outras IAs, e em quais páginas." }, // REVISAR
  { id: "auditoria", label: "Auditoria", intro: "Problemas técnicos que atrapalham o site no Google e nas IAs." }, // REVISAR
  { id: "erros404", label: "Erros 404", intro: "Endereços que o Google ainda mostra e que não abrem mais." }, // REVISAR
  { id: "robos", label: "Robôs de IA", intro: "Quais robôs do ChatGPT, Claude e outras IAs visitam o site, e o que leem (só o administrador vê)." }, // REVISAR
  { id: "conteudo", label: "Conteúdo", intro: "Os artigos do blog organizados por assunto e as próximas pautas." }, // REVISAR
  { id: "perguntas", label: "Perguntas", intro: "As dúvidas que as pessoas digitam no Google e em quais o site ainda não responde com clareza." }, // REVISAR
  { id: "concorrentes", label: "Páginas concorrentes", intro: "Páginas do próprio site que aparecem no Google para a mesma busca e podem atrapalhar uma à outra." }, // REVISAR
  { id: "leitura", label: "Rolagem e cliques", intro: "Até onde as pessoas descem em cada página e em que tipo de botão clicam (só o administrador vê)." }, // REVISAR
  { id: "servicos", label: "Serviços & Páginas", intro: "Serviços e páginas do site (tudo que não é post do blog) e como cada uma aparece no Google." }, // REVISAR
  { id: "dados", label: "Dados", intro: "De onde vêm os números do Hub e como mantê-los em dia." }, // REVISAR
  { id: "outbound", label: "Outbound", intro: "Prospecção de novos clientes a partir de diagnósticos gratuitos." }, // REVISAR
  { id: "onboarding", label: "Onboarding", intro: "Como conectar o Google e o WordPress ao Hub." }, // REVISAR
  { id: "usuarios", label: "Usuários", intro: "Quem tem acesso ao Hub e a quais sites (só o administrador vê)." }, // REVISAR
  { id: "seguranca", label: "Segurança", intro: "Verificação básica do site, olhando de fora como um visitante e, com o Moura Conector, conferindo as versões dos plugins. Não é garantia de site seguro." }, // REVISAR
];

// Mesmo texto no Painel e em Dados.
const TEXTO_ANTES_DEPOIS =
  "Compara os 28 dias antes com os 28 dias depois do marco (o dia dele fica de fora): cliques, impressões e posição média no Google, do site inteiro. Marco ligado a uma página compara só aquela página. Na posição, número menor é melhor. O selo Melhorou ou Piorou aparece quando os cliques mudam 15% ou mais, ou a posição anda 1 ou mais; abaixo disso é Estável. Sem selo: menos de 20 cliques nos dois períodos, ou cliques e posição em direções opostas. Mostra o que mudou depois, não prova que foi o marco: época do ano e mudanças do Google também mexem nesses números.";

export const HELP = {
  "menu.resultados": {
    screen: "painel",
    anchor: "menu-resultados",
    title: "Menu: Resultados",
    // REVISAR
    text: "Telas que mostram o que o site conquistou: os contatos que chegaram, o relatório para o cliente, a retrospectiva do ano, as visitas vindas de IAs e os painéis do Looker Studio.",
  },
  "menu.conteudo": {
    screen: "painel",
    anchor: "menu-conteudo",
    title: "Menu: Conteúdo",
    // REVISAR
    text: "Telas sobre as páginas do site: os artigos do blog com as próximas pautas, as perguntas que as pessoas fazem no Google, as páginas que competem entre si, até onde as pessoas rolam e onde clicam, e os serviços e outras páginas.",
  },
  "menu.saude": {
    screen: "painel",
    anchor: "menu-saude",
    title: "Menu: Saúde do site",
    // REVISAR
    text: "Telas que apontam o que corrigir: a auditoria de SEO e GEO, os endereços que não abrem mais, os robôs de IA que visitam o site e a verificação básica de segurança.",
  },
  "menu.administracao": {
    screen: "painel",
    anchor: "menu-administracao",
    title: "Menu: Administração",
    // REVISAR
    text: "Telas de bastidor: checklist de medição, conexões com o Google e o WordPress, importação de dados, usuários e prospecção. Este grupo só aparece para o administrador.",
  },
  "checklist.favicon": {
    screen: "checklist",
    anchor: "checklist",
    title: "Ícone do site",
    text: "É o desenho pequeno na aba do navegador e nos favoritos. No WordPress: Configurações > Geral > Ícone do site.",
  },
  "checklist.erro404": {
    screen: "checklist",
    anchor: "checklist",
    title: "Erro 404 de verdade",
    text: "Quando alguém abre um endereço que não existe, o site precisa avisar ao Google que a página não foi encontrada. Se responder como página normal, o Google pode listar endereços errados.",
  },
  "checklist.linksAmigaveis": {
    screen: "checklist",
    anchor: "checklist",
    title: "Endereços legíveis",
    text: "Endereço como /contato/ é mais fácil de ler e compartilhar do que /?p=123. No WordPress: Configurações > Links permanentes > Nome do post.",
  },
  "checklist.conteudoExemplo": {
    screen: "checklist",
    anchor: "checklist",
    title: "Conteúdo de exemplo",
    text: "Todo WordPress novo vem com o post “Olá, mundo!” e uma “Página de exemplo”. Se ficarem no ar, o site parece inacabado.",
  },
  "checklist.wpVersao": {
    screen: "checklist",
    anchor: "checklist",
    title: "Versão do WordPress",
    text: "Versões antigas acumulam falhas. O Hub compara a versão informada pelo Moura Conector com a mais nova do wordpress.org. Faça backup antes de atualizar.",
  },
  "checklist.smtp": {
    screen: "checklist",
    anchor: "checklist",
    title: "Envio de e-mail autenticado",
    text: "Sem SMTP, o e-mail do formulário costuma cair no spam ou nem chegar. Instale um plugin de SMTP, ligue a uma caixa de e-mail do domínio e envie um teste.",
  },
  "checklist.backupExterno": {
    screen: "checklist",
    anchor: "checklist",
    title: "Backup fora do servidor",
    text: "Se o servidor falhar ou for invadido, uma cópia guardada nele se perde junto. Confira se há backup automático indo para outro lugar (nuvem) e a data do último.",
  },
  "checklist.backupRestauracao": {
    screen: "checklist",
    anchor: "checklist",
    title: "Restauração testada",
    text: "Backup que nunca foi restaurado é só uma esperança. Restaure uma cópia num ambiente de teste e veja se o site abre inteiro.",
  },
  "checklist.atualizacoes": {
    screen: "checklist",
    anchor: "checklist",
    title: "Plugins e tema atualizados",
    text: "Atualizações corrigem falhas e erros. No painel do WordPress, abra Painel > Atualizações: não deve sobrar nada pendente.",
  },
  "checklist.licencas": {
    screen: "checklist",
    anchor: "checklist",
    title: "Licenças pagas",
    text: "Plugin ou tema pago com licença vencida para de receber atualização. Confira cada um no painel. Se o site só usa gratuitos, marque “Não se aplica”.",
  },
  "checklist.logins": {
    screen: "checklist",
    anchor: "checklist",
    title: "Um login por pessoa",
    text: "Login compartilhado não mostra quem mudou o quê, e usuário de teste esquecido é uma porta aberta. Confira em Usuários e apague o que sobrou.",
  },
  "checklist.dominio": {
    screen: "checklist",
    anchor: "checklist",
    title: "Domínio e renovação",
    text: "O domínio é o endereço do site. Se vencer, o site e os e-mails param. Confira no registrador (ex.: Registro.br) se está no CPF ou CNPJ do cliente, a data de vencimento e se o aviso de cobrança chega a alguém.",
  },
  "checklist.imagemCompartilhamento": {
    screen: "checklist",
    anchor: "checklist",
    title: "Imagem de compartilhamento",
    text: "É a foto que aparece quando alguém manda o link do site no WhatsApp, Facebook ou LinkedIn. Sem ela, o link chega sem graça. No WordPress, o plugin de SEO tem esse campo (Yoast ou Rank Math: aba Social). Tamanho recomendado: 1200 x 630.",
  },
  "checklist.imagensAlt": {
    screen: "checklist",
    anchor: "checklist",
    title: "Texto alternativo",
    text: "É a descrição da imagem, lida em voz alta para quem não enxerga e usada pelo Google Imagens. No WordPress: Mídia > clique na imagem > Texto alternativo. Imagem só de enfeite pode ter o campo vazio no código (alt=\"\"); o Hub aponta as que nem têm o campo.",
  },
  "checklist.imagensLeves": {
    screen: "checklist",
    anchor: "checklist",
    title: "Peso das imagens",
    text: "Imagem pesada demora a abrir e gasta o pacote de dados do visitante. O Hub mede até 24 imagens da página inicial e aponta as que passam de 500 KB. Reduza o tamanho antes de enviar ou use um plugin que converta para WebP. Fotos de fundo feitas por CSS não entram na conta.",
  },
  "checklist.viewport": {
    screen: "checklist",
    anchor: "checklist",
    title: "Página preparada para celular",
    text: "Uma linha no código (viewport) avisa o celular para ajustar a página à tela. Sem ela, tudo abre minúsculo. O zoom também precisa estar liberado, para quem tem dificuldade de ler. Quem cuida disso é o tema do WordPress.",
  },
  "checklist.idioma": {
    screen: "checklist",
    anchor: "checklist",
    title: "Idioma da página",
    text: "Avisa ao navegador, ao Google e aos leitores de tela em que língua o texto está. Se estiver errado, o navegador pode oferecer tradução sem necessidade. No WordPress: Configurações > Geral > Idioma do site. Para português do Brasil, o certo é pt-BR.",
  },
  "checklist.velocidade": {
    screen: "checklist",
    anchor: "checklist",
    title: "Velocidade no celular",
    text: "Página lenta perde visitante antes de abrir. Entre em pagespeed.web.dev, cole o endereço do site, abra a aba Celular e veja a nota de Desempenho: 70 ou mais está bom para este checklist. A nota varia um pouco a cada teste, então repita se ficar perto do limite.",
  },
  "checklist.layoutCelular": {
    screen: "checklist",
    anchor: "checklist",
    title: "Layout no celular",
    text: "A maioria das pessoas chega pelo celular. Abra as páginas principais num aparelho de verdade e role até o fim: nada pode ficar cortado, sobreposto ou fazer a tela andar para os lados.",
  },
  "checklist.menuCelular": {
    screen: "checklist",
    anchor: "checklist",
    title: "Menu e botões no celular",
    text: "No celular, abra e feche o menu e toque em cada botão importante com o polegar. O menu precisa fechar ao escolher um item, e os botões não podem ficar pequenos nem grudados uns nos outros.",
  },
  "checklist.previaWhatsapp": {
    screen: "checklist",
    anchor: "checklist",
    title: "Prévia no WhatsApp",
    text: "Mande o link do site para você mesmo e veja se aparecem a imagem, o título e o texto certos, sem corte ruim. O WhatsApp guarda a prévia antiga por um tempo: depois de trocar, teste com ?v=2 no fim do endereço.",
  },
  "checklist.leituraFacil": {
    screen: "checklist",
    anchor: "checklist",
    title: "Leitura fácil",
    text: "Letra clara em fundo claro, texto pequeno ou frase em cima de foto cansam e afastam. Leia as páginas principais no celular com o brilho baixo: se precisar forçar a vista, aumente a letra ou o contraste.",
  },
  "checklist.textosRevisados": {
    screen: "checklist",
    anchor: "checklist",
    title: "Textos revisados",
    text: "Erro de português ou telefone antigo tira a confiança. Leia as páginas principais e confira telefone, endereço, horário, preços e o ano no rodapé.",
  },
  "checklist.contatoClicavel": {
    screen: "checklist",
    anchor: "checklist",
    title: "Telefone ou WhatsApp clicável",
    text: "No celular, a pessoa quer tocar e falar. Número só escrito obriga a copiar. No WordPress, crie um link com tel: e o número, ou um link wa.me.",
  },
  "checklist.telefoneIgual": {
    screen: "checklist",
    anchor: "checklist",
    title: "Telefone igual para o Google",
    text: "O site tem um cartão de visita que só o Google lê (dados estruturados). Se o telefone de lá for outro, o Google fica em dúvida. Corrija no plugin de SEO, nos dados da empresa.",
  },
  "checklist.enderecoVisivel": {
    screen: "checklist",
    anchor: "checklist",
    title: "Endereço escrito no site",
    text: "O endereço no site confirma para o Google e para o cliente que a empresa existe naquele lugar. O Hub procura o CEP na página inicial e na de contato. Se atende só online ou na casa do cliente, marque Não se aplica.",
  },
  "checklist.mapa": {
    screen: "checklist",
    anchor: "checklist",
    title: "Mapa ou Como chegar",
    text: "Com um toque, a pessoa traça a rota até você. Coloque o mapa do Google ou um link Como chegar na página de contato. Um mapa que só aparece depois de um clique pode não ser visto pelo Hub.",
  },
  "checklist.enderecoDados": {
    screen: "checklist",
    anchor: "checklist",
    title: "Endereço e horário para o Google",
    text: "É a parte do cartão de visita que só o Google lê: rua, cidade e horário. Ajuda na busca de quem está perto. Preencha em Yoast, Rank Math ou no plugin de SEO que você usa, nos dados da empresa local.",
  },
  "checklist.perfilGoogle": {
    screen: "checklist",
    anchor: "checklist",
    title: "Perfil da Empresa no Google",
    text: "É a ficha que aparece no Maps e ao lado da busca. Procure o nome da empresa no Google: a ficha precisa estar verificada, com o cliente como proprietário e você como administrador.",
  },
  "checklist.perfilDados": {
    screen: "checklist",
    anchor: "checklist",
    title: "Mesmos dados no perfil e no site",
    text: "Nome, endereço, telefone e site escritos iguais mostram ao Google que é a mesma empresa. Abra a ficha e o site lado a lado e compare, inclusive número da sala e telefone.",
  },
  "checklist.perfilCategoria": {
    screen: "checklist",
    anchor: "checklist",
    title: "Categoria e serviços",
    text: "A categoria principal é um dos dados que mais pesam para aparecer no Maps. Escolha a mais específica (Psicólogo, não Saúde) e liste os serviços que a empresa oferece de verdade.",
  },
  "checklist.perfilHorario": {
    screen: "checklist",
    anchor: "checklist",
    title: "Horário no perfil",
    text: "Dar com a porta fechada rende avaliação ruim. Confira o horário normal da ficha e cadastre os próximos feriados em horário especial.",
  },
  "checklist.avaliacoes": {
    screen: "checklist",
    anchor: "checklist",
    title: "Avaliações respondidas",
    text: "Quem pesquisa lê as respostas antes de ligar. Responda todas, boas e ruins, com educação e sem expor dados do cliente. Aproveite e peça avaliação a quem ficou satisfeito, sem oferecer nada em troca.",
  },
  "checklist.perfilFotos": {
    screen: "checklist",
    anchor: "checklist",
    title: "Fotos no perfil",
    text: "Fotos reais da fachada, do espaço e da equipe ajudam a pessoa a reconhecer o lugar e confiar. Veja se há fotos dos últimos meses e se as antigas ainda mostram a empresa como ela é.",
  },
  "checklist.perfilDuplicado": {
    screen: "checklist",
    anchor: "checklist",
    title: "Perfil duplicado",
    text: "Duas fichas da mesma empresa dividem as avaliações e confundem o cliente. Procure no Maps pelo nome, pelo telefone e pelo endereço antigo. Se achar outra, peça ao Google para unir ou remover.",
  },
  "checklist.semLocal": {
    screen: "checklist",
    anchor: "checklist",
    title: "Site sem atendimento local",
    text: "Use quando a empresa não recebe clientes nem vai até eles, como uma loja só online ou um portal. A aba inteira sai da conta. O que você já conferiu fica guardado e volta se mudar de ideia.",
  },
  "checklist.aeoRobos": {
    screen: "checklist",
    anchor: "checklist",
    title: "Buscas com IA podem ler o site",
    text: "Confere se o robots.txt libera os robôs do Google, Bing, ChatGPT, Perplexity e Claude que buscam páginas para citar. Se estiver bloqueado, a IA dificilmente cita o site. No WordPress, o robots.txt costuma ser editado no plugin de SEO. Um firewall, como o Cloudflare, também pode bloquear, e isso o Hub não enxerga.",
  },
  "checklist.aeoPerguntas": {
    screen: "checklist",
    anchor: "checklist",
    title: "Perguntas nos subtítulos",
    text: "AEO é preparar o texto para virar resposta, no Google ou numa IA. Subtítulos como “Quanto custa?” ou “Como funciona?” repetem o jeito que a pessoa pergunta. O Hub lê a página inicial, até cinco páginas ligadas a ela e os três artigos mais novos. Metade delas com pergunta já conta como certo. Chamadas como “Pronto para começar?” não contam.",
  },
  "checklist.aeoRespostas": {
    screen: "checklist",
    anchor: "checklist",
    title: "Resposta curta",
    text: "Logo abaixo da pergunta, responda em uma ou duas frases e só depois explique. O primeiro trecho deve ter até 80 palavras, para ser fácil de ler e de citar. O item fica certo quando 8 em cada 10 respostas passam. Seguir isso ajuda, mas nenhuma técnica garante que a IA cite o site.",
  },
  "checklist.aeoAutoria": {
    screen: "checklist",
    anchor: "checklist",
    title: "Autor e data nos artigos",
    text: "Quem lê, e quem cita, quer saber quem escreveu e se o texto é atual. O Hub procura as duas informações escritas na página, nos três artigos mais novos. No WordPress, elas costumam ser ligadas no modelo do post, no tema ou no construtor de páginas.",
  },
  "checklist.aeoFaq": {
    screen: "checklist",
    anchor: "checklist",
    title: "FAQ do código igual ao da página",
    text: "O código da página pode levar uma lista de perguntas e respostas (FAQPage) que só os robôs leem. O Google pede que esse conteúdo também esteja visível para o visitante. Se aparecer pendente, escreva as mesmas perguntas e respostas na página ou tire do código.",
  },
  "checklist.aeoEmpresa": {
    screen: "checklist",
    anchor: "checklist",
    title: "Cadastro da empresa",
    text: "São dados escondidos no código que dizem de quem é o site: nome, logo e os endereços dos perfis oficiais (Instagram, LinkedIn, Google). Ajudam o Google e as IAs a não confundir a empresa com outra. No WordPress, preencha a parte de Organização ou Representação do site no plugin de SEO.",
  },
  "checklist.aeoServicos": {
    screen: "checklist",
    anchor: "checklist",
    title: "Serviço explicado no início",
    text: "Abra cada página de serviço e leia só o primeiro parágrafo. Ele precisa dizer o que é, para quem serve e onde é atendido, sem depender do resto da página. Frase de efeito pode vir depois.",
  },
  "checklist.aeoDuvidas": {
    screen: "checklist",
    anchor: "checklist",
    title: "Dúvidas reais dos clientes",
    text: "Pergunte ao cliente quais são as cinco dúvidas que mais chegam pelo WhatsApp e confira se cada uma tem resposta no site. Preço, prazo, como funciona e região atendida costumam faltar.",
  },
  "checklist.aeoFatos": {
    screen: "checklist",
    anchor: "checklist",
    title: "Números e afirmações com prova",
    text: "“Líder do mercado” não convence ninguém. “Laboratório acreditado, com o número do certificado” convence. Confira se números, prêmios e certificações das páginas principais são verdadeiros, atuais e têm fonte ou link.",
  },
  "checklist.aeoSobre": {
    screen: "checklist",
    anchor: "checklist",
    title: "Página Sobre",
    text: "Confira se ela traz nome completo, formação ou registro profissional, tempo de experiência, cidade e foto real. É de lá que o visitante e as IAs tiram quem é a pessoa ou a empresa.",
  },
  "checklist.aeoTeste": {
    screen: "checklist",
    anchor: "checklist",
    title: "Teste nas IAs",
    text: "Em uma conversa nova, pergunte ao ChatGPT, ao Gemini e ao Perplexity como um cliente perguntaria, sem citar o nome da empresa. Por exemplo: “quem faz calibração de instrumentos em São Paulo?”. Anote se o cliente aparece e quem aparece no lugar. As respostas mudam de um dia para o outro: vale a tendência, não um teste só.",
  },
  "checklist.placar": {
    screen: "checklist",
    anchor: "checklist",
    title: "Quanto já está certo",
    text: "Itens certos sobre o total da aba. Os marcados como “não se aplica” ficam fora da conta.",
  },
  "checklist.medicaoDesde": {
    screen: "checklist",
    anchor: "checklist",
    title: "Medição válida a partir de",
    text: "O dia em que as tags e os eventos passaram a funcionar direito. O relatório não compara com antes disso, para não mostrar queda ou alta que é só mudança na medição.",
  },
  "checklist.tagHome": {
    screen: "checklist",
    anchor: "checklist",
    title: "Tag do Google",
    text: "Sem a tag, o Google Analytics não vê as visitas. Para resolver: instale pelo Site Kit ou Tag Manager no WordPress e limpe o cache. Se o aviso de cookies carrega a tag só depois do aceite, ela pode não aparecer aqui.",
  },
  "checklist.ga4Visitas": {
    screen: "checklist",
    anchor: "checklist",
    title: "GA4 recebendo visitas",
    text: "Mostra se o Google Analytics está ligado ao Hub e contando. Para resolver: conecte o Google em Onboarding, informe o ID numérico da propriedade e confira a tag no site.",
  },
  "checklist.whatsapp30d": {
    screen: "checklist",
    anchor: "checklist",
    title: "WhatsApp medido",
    text: "Prova de que o clique no botão do WhatsApp é registrado. Para resolver: clique no botão do site pelo celular; se continuar zerado no dia seguinte, veja se a Métrica otimizada do GA4 está ligada ou crie o evento clique_whatsapp no Tag Manager. O Hub reconhece os dois e não soma em dobro.",
  },
  "checklist.formulario30d": {
    screen: "checklist",
    anchor: "checklist",
    title: "Formulário medido",
    text: "Prova de que o envio do formulário é registrado. Para resolver: envie um teste; se continuar zerado no dia seguinte, o site precisa mandar o evento generate_lead quando o envio dá certo (no WordPress, ligue a medição de formulários no Moura Conector 1.2). O form_submit que o GA4 cria sozinho não conta aqui, porque ele também registra a busca do site.",
  },
  "checklist.gsc": {
    screen: "checklist",
    anchor: "checklist",
    title: "Search Console em dia",
    text: "É de onde vêm cliques e posição no Google. Para resolver: verifique o site no Search Console, conecte em Onboarding e sincronize.",
  },
  "checklist.formularioTeste": {
    screen: "checklist",
    anchor: "checklist",
    title: "E-mail do formulário",
    text: "O evento pode disparar e o e-mail não chegar. Envie um teste pelo site e olhe a caixa de entrada e o spam. Se não chegar, configure um plugin de SMTP.",
  },
  "checklist.whatsappNumero": {
    screen: "checklist",
    anchor: "checklist",
    title: "Número do WhatsApp",
    text: "Um dígito errado perde todo contato sem avisar. Toque no botão pelo celular e veja se abre a conversa certa. Para corrigir, procure o link wa.me no tema ou no plugin.",
  },
  "checklist.eventosChave": {
    screen: "checklist",
    anchor: "checklist",
    title: "Evento-chave",
    text: "É como o GA4 sabe quais ações valem um contato. No GA4: Administrador, Eventos-chave, e marque os eventos de WhatsApp e formulário.",
  },
  "checklist.retencao": {
    screen: "checklist",
    anchor: "checklist",
    title: "Retenção de 14 meses",
    text: "O GA4 vem guardando só 2 meses de detalhe, e o que passa disso não volta. No GA4: Administrador, Coleta e modificação de dados, Retenção de dados, 14 meses.",
  },
  "checklist.cookies": {
    screen: "checklist",
    anchor: "checklist",
    title: "Aviso de cookies",
    text: "Um aviso mal configurado bloqueia a tag e zera as visitas. Abra o site em janela anônima, aceite o aviso e veja se a visita aparece no Tempo real do GA4.",
  },
  "checklist.acessoProprio": {
    screen: "checklist",
    anchor: "checklist",
    title: "Seu acesso e robôs",
    text: "Suas visitas e as de robôs inflam os números. No GA4, defina o seu IP como tráfego interno (no fluxo de dados) e ative o filtro. Robôs conhecidos o GA4 já descarta.",
  },
  // ─── RELATÓRIO MENSAL ──────────────────────────────────────
  "relatorio.mensal": {
    screen: "relatorio",
    anchor: "relatorio-mensal",
    title: "Relatório",
    // REVISAR
    text: "Resumo de um período, enviado por e-mail ao cliente: cliques do Google, contatos, páginas e o que foi feito. A partir do dia 5 o Hub avisa você sobre o mês passado; o cliente só recebe quando você clica em Enviar. Os números são do período escolhido, por isso diferem dos últimos 30 dias do Painel.",
  },
  "relatorio.periodo": {
    screen: "relatorio",
    anchor: "relatorio-periodo",
    title: "Período",
    // REVISAR
    text: "Mês passado, 3 meses, 6 meses e ano usam só meses terminados; Ano vai de janeiro até o último mês fechado. Datas livres aceitam de 7 dias até cerca de 16 meses atrás, que é o que o Google guarda. A comparação é sempre com o período anterior do mesmo tamanho; se ele não tiver dados, o número sai sem comparação.",
  },
  "relatorio.email-cliques": {
    screen: "relatorio",
    anchor: "relatorio-email-cliques",
    title: "No e-mail: cliques vindos do Google",
    // REVISAR
    text: "Quantas vezes alguém achou o seu site na busca do Google e clicou para entrar. Não conta redes sociais nem anúncios.",
  },
  "relatorio.email-contatos": {
    screen: "relatorio",
    anchor: "relatorio-email-contatos",
    title: "No e-mail: contatos pelo site",
    // REVISAR
    text: "Quantas vezes alguém tocou no botão do WhatsApp, enviou um formulário ou fez outro contato pelo site. Não diz se a conversa virou venda.",
  },
  "relatorio.email-novas": {
    screen: "relatorio",
    anchor: "relatorio-email-novas",
    title: "No e-mail: páginas novas no Google",
    // REVISAR
    text: "Endereços do seu site que passaram a receber cliques do Google e não apareciam nos meses anteriores.",
  },
  "relatorio.email-altas": {
    screen: "relatorio",
    anchor: "relatorio-email-altas",
    title: "No e-mail: páginas que mais cresceram",
    // REVISAR
    text: "Páginas que receberam mais cliques do que no período anterior. O número mostra quantos cliques a mais.",
  },
  "relatorio.email-quedas": {
    screen: "relatorio",
    anchor: "relatorio-email-quedas",
    title: "No e-mail: páginas que caíram",
    // REVISAR
    text: "Páginas que receberam menos cliques do que no período anterior. O número mostra quantos cliques a menos. Oscilar é normal.",
  },
  "relatorio.email-feito": {
    screen: "relatorio",
    anchor: "relatorio-email-feito",
    title: "No e-mail: o que foi feito",
    // REVISAR
    text: "Trabalhos registrados no seu site dentro do período.",
  },
  "relatorio.destinatarios": {
    screen: "relatorio",
    anchor: "relatorio-destinatarios",
    title: "Quem recebe",
    // REVISAR
    text: "Pessoas que recebem o relatório de cada empresa (até 10), com nome e e-mail. Não cria usuário nem senha: é só a lista de envio. Cada uma recebe a sua cópia, sem ver as outras.",
  },
  "relatorio.enviar": {
    screen: "relatorio",
    anchor: "relatorio-enviar",
    title: "Enviar ao cliente",
    // REVISAR
    text: "Manda o e-mail da prévia para quem está na lista. Vale uma vez por período em cada site e não dá para desfazer. O botão abre 5 dias depois do fim do período. Antes disso, use Enviar teste para mim.",
  },
  "relatorio.avisos": {
    screen: "relatorio",
    anchor: "relatorio-avisos",
    title: "Blocos que ficaram de fora",
    // REVISAR
    text: "O que não foi medido não entra no e-mail: não vira zero nem queda. Aqui está o motivo de cada bloco ausente. Só você vê esta lista.",
  },
  // ─── VISITAS DE IA ─────────────────────────────────────────
  "ia.periodo": {
    screen: "ia",
    anchor: "ia-periodo",
    title: "Período",
    // REVISAR
    text: "Os últimos 28 dias, contados a partir da última sincronização do site.",
  },
  "ia.sessoes": {
    screen: "ia",
    anchor: "ia-sessoes",
    title: "Sessões de IA",
    // REVISAR
    text: "Visitas que chegaram por um link dentro do ChatGPT, Gemini, Perplexity e outras IAs. Aplicativos de celular costumam esconder a origem, então o número real tende a ser maior.",
  },
  "ia.contatos": {
    screen: "ia",
    anchor: "ia-contatos",
    title: "Contatos",
    // REVISAR
    text: "Ações importantes (eventos-chave do Google Analytics) feitas nessas visitas. A conta é do Analytics e pode não bater com a de WhatsApp e formulário do Painel.",
  },
  "alertas.conexao": {
    screen: "alertas",
    anchor: "alertas-conexao",
    title: "Conexão Google",
    // REVISAR
    text: "Avisa quando o Google recusa o acesso do Hub ao site. Sem conexão os números param, e isso não conta como queda.",
  },
  "alertas.queda": {
    screen: "alertas",
    anchor: "alertas-queda",
    title: "Queda de cliques",
    // REVISAR
    text: "Compara os últimos 7 dias com a média das 4 semanas anteriores e avisa se caiu 30% ou mais. Só vale para sites com 20 cliques por semana e 5 semanas de histórico. Feriados também derrubam os cliques.",
  },
  "alertas.contato": {
    screen: "alertas",
    anchor: "alertas-contato",
    title: "Contato parado",
    // REVISAR
    text: "Avisa quando passam 14 dias sem nenhum clique no WhatsApp ou envio de formulário, em um site que teve 4 ou mais nos 14 dias anteriores.",
  },
  "alertas.email": {
    screen: "alertas",
    anchor: "alertas-email",
    title: "Aviso por e-mail",
    // REVISAR
    text: "Uma vez por dia o Hub atualiza os números do Google e confere os sites. O e-mail sai quando um alerta começa e quando é resolvido, não todo dia. Sem base ainda quer dizer que faltam dados para julgar.",
  },
  "perguntas.buscar": {
    screen: "perguntas",
    anchor: "perguntas-buscar",
    title: "Buscar perguntas",
    // REVISAR
    text: "Pega no Search Console as buscas dos últimos 90 dias, separa as que são dúvidas (como, quanto custa, o que é...) e abre as páginas do site para ver se respondem. Não muda nada no site. Buscas com o nome da empresa e frases muito longas ficam de fora, e o Google esconde as buscas muito raras.",
  },
  "perguntas.pergunta": {
    screen: "perguntas",
    anchor: "perguntas-pergunta",
    title: "Pergunta",
    // REVISAR
    text: "O que as pessoas digitaram no Google. Jeitos parecidos de perguntar a mesma coisa viram uma linha só, com o jeito mais usado em destaque. Embaixo fica a página do site que mais apareceu.",
  },
  "perguntas.impressoes": {
    screen: "perguntas",
    anchor: "perguntas-impressoes",
    title: "Impressões",
    // REVISAR
    text: "Quantas vezes o site apareceu no Google para essa pergunta nos últimos 90 dias, somando os jeitos parecidos. Quanto maior, mais gente tem essa dúvida.",
  },
  "perguntas.posicao": {
    screen: "perguntas",
    anchor: "perguntas-posicao",
    title: "Posição",
    // REVISAR
    text: "Em que lugar do Google o site aparece, em média. Número menor é melhor: até 10 costuma ser a primeira página.",
  },
  "perguntas.situacao": {
    screen: "perguntas",
    anchor: "perguntas-situacao",
    title: "Situação",
    // REVISAR
    text: "Com resposta: a página tem um título parecido com a pergunta e texto sobre ele. Sem resposta clara: não achamos esse título; a resposta pode estar no meio do texto ou com outras palavras, então confira antes de escrever. Não deu para conferir: a página não abriu ou não conseguimos ler os títulos.",
  },
  "perguntas.pauta": {
    screen: "perguntas",
    anchor: "perguntas-pauta",
    title: "Virar pauta",
    // REVISAR
    text: "Guarda a pergunta como ideia na tela Conteúdo, com a busca e a página anotadas. Pode virar um artigo novo ou um trecho na página que já aparece. Nada é publicado no site.",
  },
  "concorrentes.buscar": {
    screen: "concorrentes",
    anchor: "concorrentes-buscar",
    title: "Buscar disputas",
    // REVISAR
    text: "Pega no Search Console as buscas dos últimos 90 dias e acha as que mostram duas páginas do seu site. Depois abre cada endereço: se um só redireciona para o outro, não é disputa e sai da lista. Não muda nada no site. Buscas com o nome da empresa e as que aparecem pouco ficam de fora.",
  },
  "concorrentes.paginas": {
    screen: "concorrentes",
    anchor: "concorrentes-paginas",
    title: "Páginas",
    // REVISAR
    text: "Duas páginas do seu próprio site que aparecem para as mesmas buscas. É como ter dois vendedores da mesma loja atendendo o mesmo cliente: o Google pode ficar em dúvida sobre qual mostrar.",
  },
  "concorrentes.impressoes": {
    screen: "concorrentes",
    anchor: "concorrentes-impressoes",
    title: "Impressões",
    // REVISAR
    text: "Quantas vezes o site apareceu no Google nas buscas que essas duas páginas disputam, nos últimos 90 dias. Quanto maior, mais vale resolver.",
  },
  "concorrentes.situacao": {
    screen: "concorrentes",
    anchor: "concorrentes-situacao",
    title: "Situação",
    // REVISAR
    text: "Se revezam: o Google costuma mostrar uma página de cada vez, sinal de que pode estar em dúvida. Aparecem juntas: costuma mostrar as duas na mesma busca, o que pode até ser bom. É uma estimativa feita com os totais do Google.",
  },
  "concorrentes.maisForte": {
    screen: "concorrentes",
    anchor: "concorrentes-maisforte",
    title: "Mais forte hoje",
    // REVISAR
    text: "A página que recebeu mais cliques nas buscas disputadas; se empatar, a que mais apareceu. Não quer dizer que seja a página certa: às vezes a ideal para o cliente é a outra.",
  },
  "concorrentes.sugestao": {
    screen: "concorrentes",
    anchor: "concorrentes-sugestao",
    title: "O que fazer",
    // REVISAR
    text: "Um ponto de partida, feito só com os números: o Hub não lê o conteúdo das páginas. Antes de redirecionar uma página, veja se ela recebe cliques por outras buscas, porque o redirecionamento (301) vale para a página inteira.",
  },
  "erros404.verificar": {
    screen: "erros404",
    anchor: "erros404-verificar",
    title: "Verificar agora",
    // REVISAR
    text: "Busca no Search Console os endereços que apareceram nos últimos 90 dias e abre cada um para ver se ainda existe. Não muda nada no site.",
  },
  "erros404.quebradas": {
    screen: "erros404",
    anchor: "erros404-quebradas",
    title: "Páginas quebradas",
    // REVISAR
    text: "Endereços que o Google mostrou e que hoje respondem que a página não existe (erro 404 ou 410). Quem clica neles não encontra nada.",
  },
  "erros404.impressoes": {
    screen: "erros404",
    anchor: "erros404-impressoes",
    title: "Impressões nelas",
    // REVISAR
    text: "Quantas vezes esses endereços quebrados apareceram nos resultados do Google nos últimos 90 dias. Quanto maior, mais urgente.",
  },
  "erros404.verificadas": {
    screen: "erros404",
    anchor: "erros404-verificadas",
    title: "Verificadas",
    // REVISAR
    text: "Quantos endereços foram abertos, do total que o Google mostrou. São até 300 por vez, começando pelos que mais aparecem.",
  },
  "erros404.destino": {
    screen: "erros404",
    anchor: "erros404-destino",
    title: "Mandar para (301)",
    // REVISAR
    text: "O 301 é um aviso de mudança de endereço: leva a pessoa e o Google para a página nova. A sugestão é um palpite pelo nome do endereço, então confira antes. Em branco fica fora do arquivo.",
  },
  "erros404.csv": {
    screen: "erros404",
    anchor: "erros404-csv",
    title: "Baixar CSV",
    // REVISAR
    text: "Arquivo para o plugin Redirection do WordPress (Ferramentas, Redirection, Importar/Exportar). Só entram as linhas com destino preenchido.",
  },
  "leads.tela": {
    screen: "leads",
    anchor: "leads-tela",
    title: "Registro de leads",
    // REVISAR
    text: "Lead é uma pessoa que procurou o site e pode virar cliente. Aqui fica quem fez contato e o que aconteceu depois. Os números no alto contam todos os contatos em cada etapa: clique em um para ver só aquela etapa. O Hub não manda mensagem para ninguém sozinho.",
  },
  "leads.registrar": {
    screen: "leads",
    anchor: "leads-registrar",
    title: "Registrar contato",
    // REVISAR
    text: "Anote aqui quem chegou por WhatsApp, telefone, indicação ou outro caminho. Quem envia o formulário do site entra sozinho se o Moura Conector 1.4 ou mais novo estiver ligado: no WordPress, em Configurações > Moura Conector > Leads no Moura Hub, escolha o formulário e os campos (Contact Form 7). Se não estiver, anote aqui também. Registre só o que ajuda no atendimento e nunca dado de saúde.",
  },
  "leads.ajustes": {
    screen: "leads",
    anchor: "leads-ajustes",
    title: "Ajustes do registro",
    // REVISAR
    text: "Liga ou desliga o registro de leads neste site, conforme o plano do cliente. Cada site tem o seu ajuste. Desligar não apaga nada do Hub: só impede contatos novos, e os antigos continuam aqui para consultar ou apagar. Já os leads do formulário que ainda esperavam entrega no WordPress são apagados de lá; eles continuam só no e-mail do site.",
  },
  "leads.modo": {
    screen: "leads",
    anchor: "leads-modo",
    title: "Modo mínimo e modo completo",
    // REVISAR
    text: "É quanto o Hub guarda de cada pessoa. O mínimo tem só o necessário para dar retorno. O completo guarda também empresa, mensagem, página e anotação. Site de saúde não deve usar o completo, porque a mensagem pode contar algo sobre a saúde da pessoa. Voltar do completo para o mínimo apaga esses dados extras, sem volta.",
  },
  "leads.etapas": {
    screen: "leads",
    anchor: "leads-etapas",
    title: "Etapas",
    // REVISAR
    text: "Contato: a pessoa procurou o site. Proposta: você já enviou preço ou proposta. Fechou: virou cliente. Perdeu: não vai seguir. Clique na etapa para mudar; a data de cada mudança fica guardada logo abaixo.",
  },
  "leads.emailFalhou": {
    screen: "leads",
    anchor: "leads-email-falhou",
    title: "O e-mail não saiu",
    // REVISAR
    text: "A pessoa preencheu o formulário, mas o site não conseguiu enviar o e-mail de aviso, e ela viu uma mensagem de erro. Responda por aqui e confira o envio de e-mails do WordPress: outros contatos podem estar se perdendo.",
  },
  "leads.apagar": {
    screen: "leads",
    anchor: "leads-apagar",
    title: "Apagar contato",
    // REVISAR
    text: "Apaga do Hub os dados da pessoa e o histórico dela, sem volta. Use quando alguém pedir para ser esquecido. O e-mail do formulário e as conversas no WhatsApp ficam fora do Hub: apague lá também.",
  },
  "leads.privacidade": {
    screen: "leads",
    anchor: "leads-privacidade",
    title: "O que fica guardado",
    // REVISAR
    text: "No modo mínimo: nome, telefone ou e-mail, etapa, origem e datas. No modo completo entram também empresa, mensagem, página e anotação. Só o administrador vê. Depois de 12 meses sem mudança, o Hub apaga sozinho os dados da pessoa e guarda só origem, etapa e datas, para a contagem. Mudar a etapa ou a anotação recomeça a conta. A limpeza roda uma vez por dia em todos os sites, até nos desligados: a data ao lado mostra a última, e 0 contatos é normal. Se passar de 2 dias sem rodar, aparece um aviso aqui.",
  },
  "leitura.tela": {
    screen: "leitura",
    anchor: "leitura-tela",
    title: "Rolagem e cliques",
    // REVISAR
    text: "Mostra até onde as pessoas descem em cada página e em que tipo de botão elas clicam. Serve para decidir o que subir na página, como o botão de contato. O Moura Conector 1.3 soma no site e envia uma vez por dia; a medição só começa depois de ligada no WordPress.",
  },
  "leitura.visitas": {
    screen: "leitura",
    anchor: "leitura-visitas",
    title: "Visitas medidas",
    // REVISAR
    text: "Quantas vezes a página ficou aberta por 3 segundos ou mais, ou recebeu um clique, nos últimos 28 dias. Celular é tela estreita (menos de 768 pontos de largura). Não entram pessoas logadas no site, robôs conhecidos nem quem pediu ao navegador para não ser rastreado. Por isso o número não bate com o do Google Analytics. Em cinza: ainda não chegou a 50 visitas, o mínimo para mostrar as frases.",
  },
  "leitura.frases": {
    screen: "leitura",
    anchor: "leitura-frases",
    title: "Como ler as frases",
    // REVISAR
    text: "As frases são aproximadas: com 50 visitas, 4 de cada 10 pode ser 3 ou 5. O olho marca o que vale conferir. Contato é o primeiro WhatsApp, telefone, e-mail, formulário ou link para a página de contato no conteúdo, sem contar topo, rodapé e botões fixos na tela. Links de fora levam a outros sites. Cliques em imagens que não abrem nada: talvez as pessoas esperem um link ali. Cliques repetidos da mesma visita, no mesmo tipo de botão e na mesma parte da página, contam uma vez. Celular e computador só são comparados com 100 visitas ou mais em cada um.",
  },
  "leitura.fora": {
    screen: "leitura",
    anchor: "leitura-fora",
    title: "Dias fora da conta",
    // REVISAR
    text: "Um dia sai da conta quando tem 100 visitas ou mais e passa de 5 vezes o normal da página, ou quando chegam mais cliques do que visitas. Pode ser robô ou envio falso, mas também uma campanha que deu certo: confira no Google Analytics antes de concluir.",
  },
  "leitura.privacidade": {
    screen: "leitura",
    anchor: "leitura-privacidade",
    title: "O que fica guardado",
    // REVISAR
    text: "Só totais por dia, página e aparelho, por 90 dias. A medição não usa cookie, não cria código de visitante, não grava o IP, não lê o que é digitado e ignora cliques em formulários. Assim ninguém é identificado, o que é ainda mais importante em sites de saúde. Mesmo assim, conte sobre a medição na política de privacidade do site.",
  },
  "robos.visitas": {
    screen: "robos",
    anchor: "robos-visitas",
    title: "Visitas de robôs",
    // REVISAR
    text: "Quantas vezes robôs de empresas de IA pediram algo ao site nos últimos 30 dias: páginas, imagens e arquivos. Não são pessoas e não entram no Google Analytics. A contagem é parcial: quando o cache entrega a página pronta, a visita não fica registrada.",
  },
  "robos.robos": {
    screen: "robos",
    anchor: "robos-robos",
    title: "Robôs diferentes",
    // REVISAR
    text: "Cada empresa tem mais de um robô, com funções diferentes. A OpenAI, por exemplo, usa um para treinar, outro para a busca do ChatGPT e outro para abrir a página que alguém pediu.",
  },
  "robos.barradas": {
    screen: "robos",
    anchor: "robos-barradas",
    title: "Barradas",
    // REVISAR
    text: "Visitas que o servidor recusou: pedidos demais em pouco tempo (código 429), acesso proibido (401 ou 403) ou site fora do ar (503). Se um robô de busca é barrado, a IA pode deixar de ler e citar o site. Página que não existe (404) não conta aqui.",
  },
  "robos.ultima": {
    screen: "robos",
    anchor: "robos-ultima",
    title: "Última visita",
    // REVISAR
    text: "Dia e hora, no horário de Brasília, do registro mais recente de um robô de IA. Depende do último arquivo importado ou do último envio do Moura Conector.",
  },
  "robos.tipo": {
    screen: "robos",
    anchor: "robos-tipo",
    title: "Tipos de robô",
    // REVISAR
    text: "Treino: coleta textos para ensinar a IA. Busca: monta o índice que a IA consulta para responder e citar sites. A pedido: abre a página na hora, porque alguém pediu à IA. Para aparecer nas respostas, os de busca e os a pedido são os que mais importam. Alguns robôs fazem mais de uma função; mostramos a principal.",
  },
  "robos.conferido": {
    screen: "robos",
    anchor: "robos-conferido",
    title: "O robô é verdadeiro?",
    // REVISAR
    text: "Qualquer programa pode se apresentar como GPTBot: o nome é só um texto. Por isso comparamos o endereço de internet (IP) da visita com a lista oficial da empresa. Confirmado: está na lista. Não confirmado: não está. Pode ser imitação ou, no caso dos robôs a pedido, um programa no computador da própria pessoa. Sem lista: não deu para conferir. O IP é descartado depois.",
  },
  "robos.paginas": {
    screen: "robos",
    anchor: "robos-paginas",
    title: "O que ele pediu",
    // REVISAR
    text: "As páginas que o robô escolhido pediu, das mais visitadas para as menos. Imagens, estilos e outros arquivos ficam somados em uma linha só. Pedir não garante que o conteúdo será usado nas respostas da IA.",
  },
  "robos.importar": {
    screen: "robos",
    anchor: "robos-importar",
    title: "Importar log",
    // REVISAR
    text: "No hPanel da Hostinger, abra o site, Analytics, Logs de acesso. Escolha 24 horas, deixe a busca vazia e clique em Baixar logs. Depois envie o arquivo aqui. O seu navegador separa só os robôs de IA; os outros visitantes não são enviados ao Hub. Importar o mesmo arquivo de novo não conta em dobro.",
  },
  "robos.parcial": {
    screen: "robos",
    anchor: "robos-parcial",
    title: "De onde vêm os dados",
    // REVISAR
    text: "Do log da hospedagem (arquivo que você importa) ou do plugin Moura Conector (envio diário). Nenhum dos dois vê a página entregue pelo cache da rede da Hostinger, então o número real pode ser maior. O conector também não vê as visitas recusadas antes do WordPress. Guardamos 90 dias.",
  },
  "ia.paginas": {
    screen: "ia",
    anchor: "ia-paginas",
    title: "Páginas",
    // REVISAR
    text: "Quantas páginas diferentes receberam a primeira visita de alguém vindo de uma IA.",
  },
  "ia.origens": {
    screen: "ia",
    anchor: "ia-origens",
    title: "De qual IA",
    // REVISAR
    text: "Clique numa IA para ver só as páginas em que os visitantes dela entraram.",
  },
  // ─── RETROSPECTIVA ─────────────────────────────────────────
  "retrospectiva.periodo": {
    screen: "retrospectiva",
    anchor: "retrospectiva-periodo",
    title: "Período coberto",
    // REVISAR
    text: "Os dias do ano que entram na conta. O Google entrega os números com uns 2 dias de atraso. Ano incompleto quer dizer que não há dados desde 1º de janeiro; sem atualização quer dizer que o site precisa ser sincronizado.",
  },
  "retrospectiva.cliques": {
    screen: "retrospectiva",
    anchor: "retrospectiva-cliques",
    title: "Cliques no ano",
    // REVISAR
    text: "Quantas vezes alguém clicou no site a partir da busca do Google no ano. Não inclui redes sociais, anúncios nem acesso direto.",
  },
  "retrospectiva.impressoes": {
    screen: "retrospectiva",
    anchor: "retrospectiva-impressoes",
    title: "Impressões no ano",
    // REVISAR
    text: "Quantas vezes o site apareceu nos resultados do Google no ano, com ou sem clique.",
  },
  "retrospectiva.posicao": {
    screen: "retrospectiva",
    anchor: "retrospectiva-posicao",
    title: "Posição média no ano",
    // REVISAR
    text: "Em que lugar o site costuma aparecer no Google; número menor é melhor. Dias com mais impressões pesam mais na média.",
  },
  "retrospectiva.destaques": {
    screen: "retrospectiva",
    anchor: "retrospectiva-destaques",
    title: "Destaques do ano",
    // REVISAR
    text: "Melhor mês é o de mais cliques. O crescimento compara os 3 últimos meses fechados com os 3 primeiros e mostra o que mais subiu, cliques ou impressões; só aparece com 6 meses fechados e pelo menos 20 no período final. O mês em andamento conta quando faltam poucos dias para acabar.",
  },
  "retrospectiva.marcos": {
    screen: "retrospectiva",
    anchor: "retrospectiva-marcos",
    title: "Marcos do ano",
    // REVISAR
    text: "As datas importantes do projeto registradas no ano, como publicações e mudanças no site. Aparecem as mais recentes.",
  },

  // ─── PAINEL ────────────────────────────────────────────────
  "conectores.saude": {
    screen: "painel",
    anchor: "fontes-de-dados",
    title: "Fontes de dados",
    // REVISAR
    text: "Mostra se o Google Analytics e o Search Console estão enviando dados. Lilás está em dia; pêssego está atrasado; coral piscando parou e os números podem estar velhos.",
  },
  "conectores.expiracao": {
    screen: "painel",
    anchor: "conexao-google",
    title: "Conexão com o Google",
    // REVISAR
    text: "Verificação básica: algumas conexões com o Google têm prazo para vencer. O aviso aparece 2 dias antes e também quando o Google recusa a conexão. Quando vencer, os números param de atualizar até você clicar em Reconectar e autorizar de novo (leva 1 minuto).",
  },
  "conectores.reconectar": {
    screen: "painel",
    anchor: "conexao-google",
    title: "Botão Reconectar Google",
    // REVISAR
    text: "Leva ao Onboarding para autorizar a conta Google outra vez, e os números voltam a atualizar sozinhos.",
  },
  "onboarding.vertical": {
    screen: "onboarding",
    anchor: "vertical",
    title: "Vertical do site",
    // REVISAR
    text: "Define o que conta como resultado para o site e muda a auditoria, os silos padrão e o texto do Gerador. Serviço, clínica e B2B medem pedidos de contato; Mídia mede leitor que volta; Diretório mede os dois lados, quem se cadastra e quem contrata.",
  },
  "onboarding.conectar": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Conectar o Google do site novo",
    // REVISAR
    text: "Abre o Google para você autorizar. Depois o Hub lista os sites do Analytics e do Search Console dessa conta, e você escolhe pelo nome. O Hub só lê os números.",
  },
  "setup.sair": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Sair do setup",
    // REVISAR
    text: "Fecha o passo a passo e vai para o painel. Ele não abre sozinho de novo para este site. Se nada estiver conectado, fica um aviso no topo com o botão para voltar.",
  },
  "setup.comecar": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Começar",
    // REVISAR
    text: "Abre a tela de conexão com o Google. Você autoriza com a conta que tem acesso ao Analytics e ao Search Console do site. O Hub só lê os dados.",
  },
  "setup.conectar": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Conectar com o Google",
    // REVISAR
    text: "Abre a página do próprio Google para você autorizar. O Hub só lê os números. A sua senha fica com o Google e não passa pelo Hub.",
  },
  "setup.tentar": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Tentar de novo",
    // REVISAR
    text: "Abre o Google outra vez. Confira se escolheu o e-mail certo e se marcou as duas permissões: Analytics e Search Console.",
  },
  "setup.voltar": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Voltar",
    // REVISAR
    text: "Volta para a tela de boas-vindas. Nada muda nas suas conexões.",
  },
  "setup.erro": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Por que apareceu este aviso",
    // REVISAR
    text: "O Hub só mostra a conta como conectada depois que o Google confirma as duas permissões. Se repetir, mande um print para a Moura Digital.",
  },
  "setup.validade": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Validade da conexão",
    // REVISAR
    text: "Esta conexão está perto de vencer. O Hub avisa antes, e é só conectar de novo.",
  },
  "setup.consentimento": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Quem vê os seus números",
    // REVISAR
    text: "Você e quem tem acesso ao seu site no painel, além da equipe da Moura Digital, que usa os números para prestar o serviço. O Hub só lê: não muda nada na sua conta Google.",
  },
  "setup.escolher": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Escolher meus dados",
    // REVISAR
    text: "Abre a tela onde você escolhe, no Analytics e no Search Console, qual é o seu site. Sem isso o painel continua sem números.",
  },
  "setup.outro-email": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Conectar com outro e-mail",
    // REVISAR
    text: "Abre o Google para escolher outra conta. A nova substitui a atual só se a autorização for até o fim.",
  },
  "setup.pular": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Pular por agora",
    // REVISAR
    text: "Deixa para depois. Sem conexão, o painel não mostra visitas nem contatos, e você pode voltar quando quiser.",
  },
  "setup.aviso": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Site não conectado",
    // REVISAR
    text: "O Hub ainda não recebe dados do Google Analytics nem do Search Console deste site. O aviso some sozinho depois que a conexão for concluída.",
  },
  "setup.retomar": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Retomar configuração",
    // REVISAR
    text: "Volta ao passo a passo de onde dá para conectar a conta Google deste site.",
  },
  "setup.dados-visitas": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Visitas e contatos",
    // REVISAR
    text: "Os números de visitas e contatos vêm do Google Analytics. Escolha o nome que corresponde ao seu site. Se ele não aparecer, a conta usada não tem acesso: troque de e-mail ou fale com a Moura Digital.",
  },
  "setup.dados-busca": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Aparição na busca",
    // REVISAR
    text: "Como o site aparece no Google vem do Search Console. Domínio inteiro inclui todos os endereços do site; só este endereço conta apenas o que começa exatamente assim.",
  },
  "setup.nao-conectar": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Não conectar agora",
    // REVISAR
    text: "Deixa este dado de fora: o painel não vai mostrá-lo por enquanto. Se ele já estava escolhido antes, a escolha é apagada ao salvar. Dá para voltar e conectar quando quiser.",
  },
  "setup.salvar-conferir": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Salvar e conferir",
    // REVISAR
    text: "Grava a sua escolha e busca os primeiros números no Google. Só aparece como funcionando o que o Google responder.",
  },
  "setup.voltar-google": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Voltar",
    // REVISAR
    text: "Volta para a Conta Google. A escolha que você ainda não salvou é descartada.",
  },
  "setup.procurar": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Procurar de novo",
    // REVISAR
    text: "Pede a lista ao Google outra vez. Use depois que alguém liberar o seu acesso.",
  },
  "setup.erro-salvar": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Não deu para salvar",
    // REVISAR
    text: "O Hub não conseguiu confirmar a gravação. Tente de novo. Se repetir, mande um print para a Moura Digital.",
  },
  "setup.resultado": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "O que foi conferido",
    // REVISAR
    text: "Funcionando: o Google respondeu com a sua escolha. Não respondeu: a escolha foi gravada, mas a leitura falhou. Não conectado: nada foi escolhido.",
  },
  "setup.escolher-falta": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Escolher agora",
    // REVISAR
    text: "Volta para a escolha dos dados, com o que você já marcou. Escolha o que falta e salve de novo.",
  },
  "setup.tentar-conferir": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Voltar e tentar de novo",
    // REVISAR
    text: "Volta para a escolha dos dados com a sua marcação. Ao salvar, o Hub pergunta ao Google outra vez.",
  },
  "setup.painel-sem-dados": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Ir para o painel assim mesmo",
    // REVISAR
    text: "Encerra o passo a passo sem a confirmação. O painel fica sem esses dados até o Google responder.",
  },
  "setup.ir-painel": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Ir para o painel",
    // REVISAR
    text: "Encerra o passo a passo. Dá para trocar a escolha depois no Onboarding.",
  },
  "painel.visao": {
    screen: "painel",
    anchor: "visao-estrategica-cliente",
    title: "Visão Estratégica x Cliente",
    // REVISAR
    text: "A Estratégica mostra as 10 métricas completas. A Cliente mostra só as 4 essenciais, em linguagem simples, para apresentar ao cliente.",
  },
  "painel.cliques": {
    screen: "painel",
    anchor: "cliques-google",
    title: "Cliques vindos do Google",
    // REVISAR
    text: "Quantas vezes alguém clicou no seu site a partir de uma busca no Google, sem anúncio. É o termômetro principal do SEO.",
  },
  "painel.marca": {
    screen: "painel",
    anchor: "cliques-marca",
    title: "Cliques sem marca x com marca",
    // REVISAR
    text: "Com marca é quem já buscou pelo seu nome; sem marca é gente nova que te achou pelo assunto. Crescer o \"sem marca\" é sinal de conteúdo trazendo clientes novos.",
  },
  "painel.oportunidades": {
    screen: "painel",
    anchor: "consultas-oportunidade",
    title: "Consultas quase no topo",
    // REVISAR
    text: "Buscas em que o site aparece logo abaixo das primeiras posições. Um pequeno ajuste no texto pode levá-las para a primeira página.",
  },
  "painel.posicao-alvo": {
    screen: "painel",
    anchor: "consultas-alvo",
    title: "Posição das consultas-alvo",
    // REVISAR
    text: "Acompanha as buscas mais importantes para o negócio, escolhidas por nós. Quanto menor o número da posição, mais perto do topo do Google.",
  },
  "painel.desempenho-paginas": {
    screen: "painel",
    anchor: "desempenho-paginas",
    title: "Desempenho por página",
    // REVISAR
    text: "Mostra páginas muito vistas no Google mas pouco clicadas, as que mais cresceram ou caíram e as que apareceram pela primeira vez.",
  },
  "painel.contatos": {
    screen: "painel",
    anchor: "contatos",
    title: "Contatos gerados pelo site",
    // REVISAR
    text: "Cliques no WhatsApp, formulários enviados e outros eventos de contato no período. Em Outros entram eventos que não confirmam um envio, como o início do diagnóstico. O clique em link de WhatsApp aparece mesmo sem configurar nada no site, se a Métrica otimizada do GA4 estiver ligada. Toque em telefone ou e-mail ainda não entra. É como separar, no WordPress, os envios do Contact Form 7 dos cliques em um botão.",
  },
  "painel.contato-por-pagina": {
    screen: "painel",
    anchor: "contato-por-pagina",
    title: "Contato por página de entrada",
    // REVISAR
    text: "Qual página a pessoa abriu primeiro antes de entrar em contato. Mostra quais conteúdos mais trazem clientes.",
  },
  "painel.sessoes-ia": {
    screen: "painel",
    anchor: "sessoes-ia",
    title: "Sessões vindas de IAs (GEO)",
    // REVISAR
    text: "Visitas que chegaram por ChatGPT, Gemini, Perplexity e outras IAs. Mostra se o site já é citado nas respostas desses assistentes.",
  },
  "painel.cadencia": {
    screen: "painel",
    anchor: "cadencia-editorial",
    title: "Cadência editorial",
    // REVISAR
    text: "Quantos artigos foram publicados nos últimos 30 dias e quantos estão agendados. Publicar com regularidade ajuda o Google a confiar no site.",
  },
  "painel.red-flags": {
    screen: "painel",
    anchor: "red-flags",
    title: "Red flags SEO/GEO",
    // REVISAR
    text: "Problemas técnicos ainda abertos que podem atrapalhar o site no Google ou nas IAs. Os detalhes ficam na tela de Auditoria.",
  },
  "painel.marcos": {
    screen: "painel",
    anchor: "marcos-historicos",
    title: "Marcos históricos",
    // REVISAR
    text: "Datas importantes do projeto, como lançamento de página ou mudança no site. Aparecem no gráfico para explicar subidas e quedas.",
  },
  "painel.paginas-novas": {
    screen: "painel",
    anchor: "paginas-novas",
    title: "Páginas novas no Google",
    // REVISAR
    text: "Conteúdos que começaram a aparecer nas buscas no período. É o primeiro sinal de que um artigo novo está funcionando.",
  },
  "painel.altas-quedas": {
    screen: "painel",
    anchor: "altas-quedas",
    title: "Páginas que mais cresceram e caíram",
    // REVISAR
    text: "Compara as visitas vindas do Google com o período anterior. Ajuda a ver o que está dando certo e o que precisa de atenção.",
  },

  // ─── DADOS ─────────────────────────────────────────────────
  "dados.importar-csv": {
    screen: "dados",
    anchor: "importar-csv",
    title: "Importar CSV",
    // REVISAR
    text: "Quando a conexão automática não cobre um relatório, você exporta a planilha do Google e envia aqui. O Hub lê e atualiza os gráficos.",
  },
  // ─── SERVIÇOS & PÁGINAS ────────────────────────────────────
  "servicos.tipo": {
    screen: "servicos",
    anchor: "servicos-tipo",
    title: "Tipo de conteúdo",
    // REVISAR
    text: "O tipo que o WordPress dá ao item: serviço, página, etc. Posts do blog não aparecem aqui — eles ficam em Silos & Pautas. Os tipos listados são os marcados em “Tipos de conteúdo a sincronizar”, nesta mesma tela.",
  },
  "servicos.abas": {
    screen: "servicos",
    anchor: "servicos-abas",
    title: "Abas por tipo de conteúdo",
    // REVISAR
    text: "Cada aba é um tipo de conteúdo do WordPress (Serviços, Páginas, etc.). Os números dos cartões e da tabela mudam conforme a aba. Para ganhar uma aba nova, marque o tipo em Dados & Marcos e atualize do WordPress.",
  },
  "servicos.status": {
    screen: "servicos",
    anchor: "servicos-status",
    title: "Status",
    // REVISAR
    text: "Se o item está publicado no site (Publicado) ou ainda não (rascunho, agendado, privado). Só o que está publicado pode aparecer no Google.",
  },
  "servicos.url": {
    screen: "servicos",
    anchor: "servicos-url",
    title: "URL da página",
    // REVISAR
    text: "O endereço da página no site. É por ele que o Hub liga o serviço aos números do Search Console. O ícone ao lado abre a página no site.",
  },
  "servicos.cliques": {
    screen: "servicos",
    anchor: "servicos-cliques",
    title: "Cliques (Google)",
    // REVISAR
    text: "Quantas vezes alguém clicou nesta página vindo da busca do Google no período importado. A seta compara com o período anterior. Traço (—) quer dizer que a página nem apareceu no Google nesse período.",
  },
  "servicos.impressoes": {
    screen: "servicos",
    anchor: "servicos-impressoes",
    title: "Impressões",
    // REVISAR
    text: "Quantas vezes a página apareceu nos resultados do Google, mesmo sem clique. Muitas impressões e poucos cliques costumam pedir um título e uma descrição melhores.",
  },
  "servicos.posicao": {
    screen: "servicos",
    anchor: "servicos-posicao",
    title: "Posição média",
    // REVISAR
    text: "Em que lugar a página aparece, em média, nos resultados do Google. 1 é o topo da primeira página; acima de 10 já é a segunda página ou mais.",
  },
  "servicos.sem-google": {
    screen: "servicos",
    anchor: "servicos-sem-google",
    title: "Sem aparição no Google",
    // REVISAR
    text: "Serviços publicados que não tiveram nenhuma impressão no Search Console no período. Podem não estar indexados, ter URL diferente da cadastrada ou ainda ser novos. Vale revisar primeiro.",
  },
  "servicos.ordenar": {
    screen: "servicos",
    anchor: "servicos-ordenar",
    title: "Ordenar a tabela",
    // REVISAR
    text: "Clique no título de uma coluna (Serviço, Cliques, Impressões ou Posição) para ordenar; clique de novo para inverter. Em Posição, o primeiro clique mostra as melhores (números menores). Itens que não apareceram no Google ficam sempre no fim.",
  },
  "servicos.diagnostico": {
    screen: "servicos",
    anchor: "servicos-diagnostico",
    title: "Diagnóstico dos sem aparição",
    // REVISAR
    text: "Para cada serviço publicado que não apareceu no Google, o Hub abre a URL no seu site e mostra: se redireciona, se dá 404, se tem noindex ou se o canonical aponta para outra URL. Também avisa quando o Google lista a página com um caminho diferente do cadastrado. Importante: isso NÃO confirma indexação (isso exige a API de Inspeção de URL do Google). “No ar, sem bloqueio” significa que nada impede o Google; aí o motivo costuma ser falta de busca ou página nova.",
  },
  "servicos.sincronizar": {
    screen: "servicos",
    anchor: "servicos-sincronizar",
    title: "Atualizar do WordPress",
    // REVISAR
    text: "Busca de novo no WordPress a lista de serviços e páginas (e os posts do blog). Use depois de publicar ou despublicar algo no site.",
  },
  "servicos.silos": {
    screen: "servicos",
    anchor: "servicos-silos",
    title: "Serviços e silos",
    // REVISAR
    text: "Silos organizam os artigos do blog por assunto. Serviços não entram nos silos: são as páginas de venda para onde os artigos apontam. Aqui você acompanha cada serviço sozinho. Se quiser, indique em “Silo de destino” qual pilar sustenta cada serviço.",
  },
  "servicos.silo-destino": {
    screen: "servicos",
    anchor: "servicos-silo-destino",
    title: "Silo de destino",
    // REVISAR
    text: "Indica qual silo (pilar do blog) sustenta este serviço. É só uma ligação: o serviço NÃO conta como post do silo e não muda nenhuma contagem. Analogia WordPress: um campo personalizado (ACF) no serviço apontando para o pilar, e não uma categoria. A escolha é salva na hora e não é apagada ao atualizar do WordPress.",
  },
  "dados.fonte-gsc": {
    screen: "dados",
    anchor: "fonte-search-console",
    title: "Search Console",
    // REVISAR
    text: "Ferramenta do Google que mostra como o site aparece nas buscas: cliques, impressões e posição. Alimenta as métricas de 1 a 7 do Painel.",
  },
  "dados.fonte-ga4": {
    screen: "dados",
    anchor: "fonte-ga4",
    title: "Google Analytics (GA4)",
    // REVISAR
    text: "Ferramenta do Google que mostra o que as pessoas fazem dentro do site, como contatos e visitas vindas de IAs. Alimenta as métricas de 8 a 10.",
  },
  "dados.historico-cargas": {
    screen: "dados",
    anchor: "historico-cargas",
    title: "Histórico de cargas",
    // REVISAR
    text: "Lista das últimas planilhas enviadas e quando entraram. Serve para conferir se os dados estão atualizados.",
  },
  "dados.marcos": {
    screen: "dados",
    anchor: "dados-marcos",
    title: "Marcos históricos",
    // REVISAR
    text: "Cadastre aqui datas importantes do projeto. Elas aparecem como marcações no gráfico do Painel.",
  },
  "painel.antes-depois": {
    screen: "painel",
    anchor: "painel-antes-depois",
    title: "Antes e depois do marco",
    // REVISAR
    text: TEXTO_ANTES_DEPOIS,
  },
  "dados.antes-depois": {
    screen: "dados",
    anchor: "marcos-antes-depois",
    title: "Antes e depois do marco",
    // REVISAR
    text: TEXTO_ANTES_DEPOIS,
  },
  "dados.marco-pagina": {
    screen: "dados",
    anchor: "marco-pagina",
    title: "Marco de uma página",
    // REVISAR
    text: "Mexeu só em uma página? Ligue o marco a ela e veja cliques (visitas vindas do Google), impressões (vezes em que apareceu) e posição só dela. Escolha na lista ou cole o endereço; vazio vale o site inteiro. Se a página mudou de endereço, o antigo entra na soma. Os números vêm do Google na hora. Página com poucas visitas pode ficar sem selo.",
  },
  "dados.aliases": {
    screen: "dados",
    anchor: "aliases-url",
    title: "Aliases de URL",
    // REVISAR
    text: "Quando uma página muda de endereço (redirecionamento 301), o alias junta os números do endereço antigo com o novo.",
  },
  "dados.checklist-ga4": {
    screen: "dados",
    anchor: "checklist-ga4",
    title: "Checklist GA4",
    // REVISAR
    text: "Itens que confirmam que o Analytics está medindo certo. Enquanto não estiver completo, os números de contato podem não ser confiáveis.",
  },
  "dados.regex-marca": {
    screen: "dados",
    anchor: "regex-marca",
    title: "Regra de marca & WordPress",
    // REVISAR
    text: "Define quais buscas contam como \"com marca\" (nome da empresa) e o endereço do WordPress usado para sincronizar o blog.",
  },
  "servicos.post-types": {
    screen: "servicos",
    anchor: "post-types",
    title: "Tipos de conteúdo sincronizados",
    // REVISAR
    text: "Escolha quais tipos de conteúdo do WordPress o Hub lê além dos posts do blog, como páginas ou serviços. Só aparecem os tipos liberados na REST API do site. Posts continuam alimentando pautas e silos; os demais entram só no mapeamento de URLs.",
  },
  "dados.consultas-alvo": {
    screen: "dados",
    anchor: "dados-consultas-alvo",
    title: "Consultas-alvo",
    // REVISAR
    text: "As buscas mais importantes para o negócio. O Painel acompanha a posição de cada uma no Google.",
  },
  "dados.objecoes": {
    screen: "dados",
    anchor: "objecoes-whatsapp",
    title: "Objeções do WhatsApp",
    // REVISAR
    text: "Dúvidas e receios que os clientes mais trazem no WhatsApp. Viram pauta de conteúdo para responder antes da conversa.",
  },
  "dados.taxonomia": {
    screen: "dados",
    anchor: "taxonomia",
    title: "Taxonomia",
    // REVISAR
    text: "Os assuntos e categorias usados para organizar o conteúdo do site em silos.",
  },
  // ─── USUÁRIOS ──────────────────────────────────────────────
  "usuarios.novo": {
    screen: "usuarios",
    anchor: "novo-usuario",
    title: "Novo usuário",
    // REVISAR
    text: "Cria o acesso de um cliente já com senha e ligado a um site. Mande para ele o endereço de login e a senha; ele pode trocar depois. Se o e-mail já existir, a conta só ganha acesso ao site.",
  },
  "usuarios.nivel": {
    screen: "usuarios",
    anchor: "nivel-de-acesso",
    title: "Nível de acesso",
    // REVISAR
    text: "Os dois são clientes: veem só os sites vinculados a eles, conectam o próprio Google (GA4 e Search Console) e nunca viram administrador. Por enquanto Editor e Leitor têm as mesmas permissões; a diferença fica registrada para uso futuro.",
  },
  "usuarios.trocar_senha": {
    screen: "usuarios",
    anchor: "trocar-senha",
    title: "Trocar senha",
    // REVISAR
    text: "Define uma senha nova para o cliente que esqueceu a dele. A senha antiga deixa de funcionar na hora. Senhas de administradores não podem ser trocadas por aqui.",
  },
  "usuarios.enviar_acesso": {
    screen: "usuarios",
    anchor: "enviar-acesso",
    title: "Enviar acesso por e-mail",
    // REVISAR
    text: "Manda para o e-mail do cliente um link que entra no Hub sem senha. O link vale uma vez só e expira; se ele não usar a tempo, envie outro. A senha atual continua valendo.",
  },
  "usuarios.resultado_envio": {
    screen: "usuarios",
    anchor: "resultado-envio",
    title: "Resultado do envio",
    // REVISAR
    text: "\"Enviado\" quer dizer que o servidor de e-mail aceitou a mensagem, não que ela chegou. Se o cliente não achar, peça para olhar o spam. \"Falhou\" mostra o motivo; como alternativa, troque a senha e mande pelo WhatsApp.",
  },

  // ─── AUDITORIA: reverificação e verificação básica de segurança ───
  "auditoria.reverificar": {
    screen: "auditoria",
    anchor: "reverificar",
    title: "Reverificar",
    // REVISAR
    text: "Testa de novo só este alerta, sem rodar a auditoria inteira. Se o problema sumiu, o alerta vira Resolvido; se voltou, é reaberto. Se o site não respondeu, nada muda. Alertas que comparam várias páginas pedem a auditoria completa.",
  },
  "auditoria.auto-resolvidos": {
    screen: "auditoria",
    anchor: "resolvidos-sozinhos",
    title: "Resolvidos sozinhos e reabertos",
    // REVISAR
    text: "A cada auditoria, um alerta que não aparece mais é marcado como Resolvido, mas só se aquela checagem rodou de verdade. Se o site não respondeu, o alerta fica como estava. Um Resolvido que volta a aparecer é reaberto.",
  },
  "auditoria.seguranca-basica": {
    screen: "seguranca",
    anchor: "seguranca-basica",
    title: "Verificação básica de segurança",
    // REVISAR
    text: "Olha o site de fora, só lendo, como um visitante: HTTPS, certificado, cabeçalhos de proteção, conteúdo misto, arquivos expostos (.env, .git, listagem de pastas) e, conforme a plataforma detectada (WordPress, React/Next, Python), regras específicas dela. Não é um teste de invasão nem garante que o site é seguro. Com o Moura Conector instalado, também compara as versões dos plugins com uma base pública de falhas conhecidas. Esses alertas não mexem nas notas de SEO, GEO e Conversão.",
  },
  "auditoria.seg-https": {
    screen: "seguranca",
    anchor: "seg-https",
    title: "HTTPS e redirecionamento",
    // REVISAR
    text: "O site precisa abrir com https:// (cadeado) e mandar quem entra por http:// para a versão segura. Sem isso, os dados trafegam sem criptografia e o Google pode penalizar.",
  },
  "auditoria.seg-certificado": {
    screen: "seguranca",
    anchor: "seg-certificado",
    title: "Certificado HTTPS",
    // REVISAR
    text: "O certificado é o cadeado do site. Vencido ou errado, o navegador mostra aviso de site inseguro. Perto de vencer, a renovação automática da hospedagem pode ter falhado.",
  },
  "auditoria.seg-hsts": {
    screen: "seguranca",
    anchor: "seg-hsts",
    title: "Header HSTS",
    // REVISAR
    text: "Header que manda o navegador usar sempre HTTPS neste site. É como um plugin de segurança configurando uma regra fixa no servidor.",
  },
  "auditoria.seg-csp": {
    screen: "seguranca",
    anchor: "seg-csp",
    title: "Header CSP",
    // REVISAR
    text: "Lista o que a página pode carregar (scripts, imagens, fontes). É uma camada extra e comum de faltar no WordPress; configure com cuidado, porque um CSP rígido demais quebra o site.",
  },
  "auditoria.seg-conteudo-misto": {
    screen: "seguranca",
    anchor: "seg-conteudo-misto",
    title: "Conteúdo misto",
    // REVISAR
    text: "A página abre em https, mas carrega imagens ou scripts por http. O navegador pode bloquear ou avisar. Costuma ser URL antiga que ficou no banco do WordPress.",
  },
  "auditoria.seg-xmlrpc": {
    screen: "seguranca",
    anchor: "seg-xmlrpc",
    title: "xmlrpc.php responde publicamente",
    // REVISAR
    text: "O xmlrpc.php é uma porta antiga do WordPress (é como um endpoint extra da REST API) que robôs costumam usar para tentar senhas. A verificação básica só vê que ele responde; não testa se o login por ali está aberto. Aviso de risco baixo: se Jetpack ou um app do WordPress usa, pode ficar. Se nada usa, vale desativar.",
  },
  "auditoria.seg-usuarios": {
    screen: "seguranca",
    anchor: "seg-usuarios",
    title: "Lista de usuários pública",
    // REVISAR
    text: "A REST API do WordPress mostra os logins do site para qualquer visitante (/wp-json/wp/v2/users). Isso facilita ataques de senha. O Hub só detecta, não guarda os nomes.",
  },
  "auditoria.seg-xfo": {
    screen: "seguranca",
    anchor: "seg-xfo",
    title: "Header X-Frame-Options",
    // REVISAR
    text: "Impede que outro site embuta a sua página dentro de um iframe para enganar o visitante (clickjacking). É como travar a porta para ninguém \"emoldurar\" o seu site. Um CSP com frame-ancestors também vale.",
  },
  "auditoria.seg-nosniff": {
    screen: "seguranca",
    anchor: "seg-nosniff",
    title: "Header X-Content-Type-Options",
    // REVISAR
    text: "Com o valor nosniff, o navegador respeita o tipo declarado de cada arquivo em vez de adivinhar. Evita que um arquivo \"disfarçado\" seja executado como script.",
  },
  "auditoria.seg-referrer": {
    screen: "seguranca",
    anchor: "seg-referrer",
    title: "Header Referrer-Policy",
    // REVISAR
    text: "Define quanto do seu endereço é enviado a outros sites quando o visitante clica num link. Sem ela, o navegador escolhe sozinho e pode entregar a URL completa.",
  },
  "auditoria.seg-permissions": {
    screen: "seguranca",
    anchor: "seg-permissions",
    title: "Header Permissions-Policy",
    // REVISAR
    text: "Lista quais recursos do navegador (câmera, microfone, localização) a página pode usar. Se o site não usa, o ideal é declarar que está tudo desligado.",
  },
  "auditoria.seg-env": {
    screen: "seguranca",
    anchor: "seg-env",
    title: ".env acessível",
    // REVISAR
    text: "O .env guarda senhas e chaves do projeto. Se abre no navegador, qualquer pessoa pode ler. É o equivalente a deixar o wp-config.php público. O Hub só confirma o formato do arquivo; não lê nem guarda o conteúdo. Se estiver exposto, troque as chaves.",
  },
  "auditoria.seg-git": {
    screen: "seguranca",
    anchor: "seg-git",
    title: "Pasta .git acessível",
    // REVISAR
    text: "A pasta .git é o histórico completo do código. Se abre pelo navegador, terceiros conseguem baixar o código-fonte e achar segredos antigos. O Hub só lê o arquivo HEAD para confirmar.",
  },
  "auditoria.seg-listagem": {
    screen: "seguranca",
    anchor: "seg-listagem",
    title: "Listagem de diretório",
    // REVISAR
    text: "Quando uma pasta não tem arquivo index, alguns servidores mostram a lista de tudo que está dentro (\"Index of /\"). É como deixar a biblioteca de mídia do WordPress navegável por qualquer um. O Hub só conta se o texto \"Index of\" aparece, diferente da Home.",
  },
  "auditoria.seg-wp-readme": {
    screen: "seguranca",
    anchor: "seg-wp-readme",
    title: "readme.html com versão",
    // REVISAR
    text: "O WordPress deixa um readme.html na raiz que mostra o número da versão. É como deixar a versão do tema no rodapé: ajuda quem procura sites com falhas conhecidas. O Hub só confirma que o arquivo abre e tem uma versão; o número não é guardado.",
  },
  "auditoria.seg-wp-backup": {
    screen: "seguranca",
    anchor: "seg-wp-backup",
    title: "Cópia do wp-config ou backup acessível",
    // REVISAR
    text: "Arquivos como wp-config.php.bak ou backup.zip não passam pelo PHP, então o servidor entrega o texto puro, com a senha do banco de dados. O Hub só confere o formato (define DB_ ou bytes de .zip) e nunca guarda o conteúdo. Se aparecer, apague o arquivo e troque a senha do banco.",
  },
  "auditoria.seg-wp-debuglog": {
    screen: "seguranca",
    anchor: "seg-wp-debuglog",
    title: "debug.log acessível",
    // REVISAR
    text: "Com WP_DEBUG_LOG ligado, o WordPress grava erros em /wp-content/debug.log. Se o arquivo abre no navegador, mostra caminhos do servidor e nomes de plugins. O Hub só olha o formato das linhas e não guarda o conteúdo.",
  },
  "auditoria.seg-sourcemap": {
    screen: "seguranca",
    anchor: "seg-sourcemap",
    title: "Source maps públicos",
    // REVISAR
    text: "O .map é o \"arquivo de tradução\" que reconstrói o código original a partir do JavaScript minificado. Se está público, qualquer pessoa lê o código-fonte do front-end. Analogia WP: deixar o tema sem minificar e com os comentários internos à mostra. O Hub olha até 3 arquivos .js da Home.",
  },
  "auditoria.seg-package-json": {
    screen: "seguranca",
    anchor: "seg-package-json",
    title: "package.json acessível",
    // REVISAR
    text: "O package.json lista as bibliotecas e versões do projeto (como a lista de plugins ativos do WordPress). Público, ajuda a achar versões com falhas conhecidas. O Hub só confirma o formato JSON, diferente da Home.",
  },
  "auditoria.seg-bundle-segredo": {
    screen: "seguranca",
    anchor: "seg-bundle-segredo",
    title: "Segredo dentro do bundle",
    // REVISAR
    text: "Tudo que vai no JavaScript do navegador é público. O Hub procura só padrões inequívocos (chave privada PEM, sk_live do Stripe, chave AWS AKIA) em até 3 arquivos da Home e registra apenas \"padrão encontrado em <arquivo>\", nunca o valor. Se aparecer, revogue a chave.",
  },
  "auditoria.seg-werkzeug": {
    screen: "seguranca",
    anchor: "seg-werkzeug",
    title: "Console do Werkzeug",
    // REVISAR
    text: "O Flask em modo debug expõe o endereço /console, um terminal Python no servidor protegido só por PIN. É o equivalente a deixar o editor de arquivos do WordPress aberto para visitantes. O Hub só olha a página e não tenta o PIN.",
  },
  "auditoria.seg-django-debug": {
    screen: "seguranca",
    anchor: "seg-django-debug",
    title: "Django com DEBUG ligado",
    // REVISAR
    text: "Com DEBUG = True, uma página inexistente mostra a tela técnica de erro, com rotas e configurações. É como deixar WP_DEBUG exibindo erros na tela em produção. O Hub pede uma página que não existe e procura o texto característico.",
  },
  "auditoria.seg-py-docs": {
    screen: "seguranca",
    anchor: "seg-py-docs",
    title: "Documentação da API aberta",
    // REVISAR
    text: "FastAPI publica /docs (Swagger) e /redoc, que listam todas as rotas da API. Se a API é pública de propósito, tudo bem; senão, vale desligar. Analogia WP: a REST API navegável em /wp-json/. Severidade baixa.",
  },
  "auditoria.seg-py-admin": {
    screen: "seguranca",
    anchor: "seg-py-admin",
    title: "Admin do Django em /admin/",
    // REVISAR
    text: "O admin do Django no endereço padrão é o equivalente a deixar o login do WordPress em /wp-admin: robôs tentam ali primeiro. O Hub só confirma que a tela de login existe; não tenta entrar. Severidade baixa.",
  },
  "seguranca.como-corrigir": {
    screen: "seguranca",
    anchor: "seguranca-como-corrigir",
    title: "Como corrigir",
    // REVISAR
    text: "Passo a passo escolhido pela plataforma detectada (cPanel/.htaccess para WordPress, next.config para Next.js, _headers/vercel.json para React, middleware para Python). A \"Ação recomendada\" acima continua neutra; este bloco é um atalho com exemplo pronto. Teste sempre antes de aplicar em produção.",
  },
  "seguranca.plataforma": {
    screen: "seguranca",
    anchor: "seguranca-plataforma",
    title: "Plataforma detectada",
    // REVISAR
    text: "O Hub tenta descobrir se o site é WordPress, Next.js, React (SPA) ou Python olhando pistas públicas, a cada verificação (nada é salvo). Site híbrido mostra as duas, como \"WordPress + React (SPA)\", e as checagens de ambas rodam. Se a pista for fraca ou contraditória (ex.: WordPress e Next.js juntos), aparece Desconhecido e rodam só as checagens universais. O subtipo Python (Django, Flask...) é só informação.",
  },
  "seguranca.inacessivel": {
    screen: "seguranca",
    anchor: "seguranca-inacessivel",
    title: "Site inacessível",
    // REVISAR
    text: "O Hub não conseguiu abrir a Home do site (DNS falhando, demora demais para responder ou redirecionamento para outro domínio). Sem a Home, a plataforma não pode ser detectada e quase nenhuma checagem roda, então esta verificação básica ficou incompleta. Nada foi gravado e nenhum alerta antigo foi fechado. Exceção: se a causa for o certificado HTTPS vencido ou inválido, esse alerta é registrado. A comparação de plugins não depende do site aberto e continua rodando. Não significa que está tudo certo: tente de novo mais tarde.",
  },
  "seguranca.nao-se-aplica": {
    screen: "seguranca",
    anchor: "seguranca-nao-se-aplica",
    title: "Não se aplica a este site",
    // REVISAR
    text: "As checagens desta seção só fazem sentido em outra plataforma (por exemplo, xmlrpc.php só existe no WordPress). Elas não rodam neste site, não geram alertas e não contam como \"tudo certo\".",
  },
  "seguranca.abertos": {
    screen: "seguranca",
    anchor: "seguranca-abertos",
    title: "Alertas abertos",
    // REVISAR
    text: "Quantos problemas de segurança básica a última verificação encontrou e ainda não foram resolvidos. Zero não significa site seguro: só que estas checagens simples não acharam nada.",
  },
  "seguranca.resolvidos": {
    screen: "seguranca",
    anchor: "seguranca-resolvidos",
    title: "Alertas resolvidos",
    // REVISAR
    text: "Problemas que já foram corrigidos (ou que sumiram numa nova verificação). Ficam guardados como histórico; se o problema voltar, o alerta é reaberto.",
  },
  "seguranca.secoes": {
    screen: "seguranca",
    anchor: "seguranca-secoes",
    title: "Seções da verificação",
    // REVISAR
    text: "Os alertas ficam agrupados por tipo de checagem: plugins e temas, HTTPS e certificado, cabeçalhos, arquivos expostos, exposição do WordPress, código do front-end (React/Next) e aplicação Python. Seções que não fazem sentido para a plataforma do site aparecem como \"Não se aplica\" e não rodam.",
  },
  "seguranca.vigia": {
    screen: "seguranca",
    anchor: "seguranca-vigia",
    title: "Vigia diário",
    // REVISAR
    text: "O Hub roda esta verificação básica sozinho, uma vez por dia, às 6h, e manda um e-mail ao administrador só quando algo muda: alerta novo, alerta que voltou, alerta resolvido, site que saiu do ar ou voltou. A primeira verificação de cada site só registra a situação atual (e avisa se ele já estiver fora do ar). Em sites com o Moura Conector, também compara os plugins com a base de falhas conhecidas; a primeira comparação só registra. Se nenhuma lista chegar por 7 dias, avisa uma vez que o conector parou. Como roda uma vez por dia, uma queda curta no meio do dia pode passar despercebida.",
  },
  "seguranca.conector": {
    screen: "seguranca",
    anchor: "seguranca-conector",
    title: "Moura Conector",
    // REVISAR
    text: "Plugin pequeno que você instala no WordPress do site. Uma vez por dia, e quando algo muda, ele envia ao Hub o nome e a versão dos plugins e temas. A partir da versão 1.1, conta também as visitas de robôs de IA. A partir da 1.2, pode avisar o GA4 quando um formulário é enviado de verdade: você liga no WordPress, em Configurações > Moura Conector, e nenhum dado de quem preencheu vai junto. A partir da 1.3, pode somar até onde as pessoas rolam cada página e em que tipo de botão clicam, sem cookie e sem identificar ninguém; também é você quem liga. A partir da 1.4, pode registrar em Leads quem enviou o formulário: aí vão nome e contato da pessoa, só se você ligar no WordPress e aqui no Hub. Com a lista o Hub compara as versões com uma base pública de falhas conhecidas. Ele não recebe comandos, não pede senha de administrador e não altera o conteúdo nem as configurações do site. Passou de 3 dias sem lista nova, aparece Desatualizada. Só o administrador vê esta parte.",
  },
  "seguranca.conector-chave": {
    screen: "seguranca",
    anchor: "seguranca-conector-chave",
    title: "Chave do conector",
    // REVISAR
    text: "Cada site tem a sua chave, que só serve para enviar a lista daquele site. Ela aparece uma única vez, porque o Hub guarda só uma impressão digital dela, como o WordPress faz com as senhas. Perdeu? Gere outra: a anterior para de funcionar na hora. Revogar bloqueia novos envios e não apaga a última lista.",
  },
  "seguranca.atualizar": {
    screen: "seguranca",
    anchor: "seguranca-atualizar",
    title: "Atualizar verificação",
    // REVISAR
    text: "Roda de novo só as checagens de segurança básica, sem a auditoria inteira de SEO/GEO e sem mexer nas notas. Alerta que sumiu vira Resolvido; um que voltou é reaberto. Se o site não respondeu, nada muda. Em sites com o Moura Conector, também compara a última lista de plugins com a base de falhas conhecidas.",
  },
  "seguranca.falha-conhecida": {
    screen: "seguranca",
    anchor: "seguranca-falha-conhecida",
    title: "Falha conhecida em plugin ou tema",
    // REVISAR
    text: "A versão instalada tem um problema de segurança já publicado, então qualquer pessoa pode saber como explorar. Quase sempre basta atualizar: a versão indicada escapa de todas as falhas conhecidas, não só da primeira. Faça um backup antes. Plugin desativado também conta, porque os arquivos continuam no site. O alerta fecha sozinho quando chega uma lista com a versão corrigida.",
  },
  "seguranca.sem-falha-conhecida": {
    screen: "seguranca",
    anchor: "seguranca-sem-falha-conhecida",
    title: "Sem falha conhecida na base",
    // REVISAR
    text: "Plugins e temas que a base pública WPVulnerability conhece e que não têm falha registrada para a versão instalada. Não quer dizer que são seguros: pode existir uma falha que ninguém publicou ainda.",
  },
  "seguranca.fora-da-base": {
    screen: "seguranca",
    anchor: "seguranca-fora-da-base",
    title: "Sem dados para avaliar",
    // REVISAR
    text: "Plugins e temas que não constam na base pública ou que não informam a versão. É comum em plugins pagos, da hospedagem ou feitos sob medida, como um tema filho. O Hub não sabe se eles têm falha: confira as atualizações com o fabricante.",
  },
  "sobre.entrar": {
    screen: "onboarding",
    anchor: "setup-inicial",
    title: "Entrar no painel",
    // REVISAR
    text: "Abre a tela de acesso. O painel é só para clientes da Moura Digital que já receberam o convite por e-mail.",
  },
  "retencao.quadro": {
    screen: "dados",
    anchor: "exclusao-dados-google",
    title: "Exclusão de dados do Google",
    // REVISAR
    text: "Mostra os sites e o prazo para apagar os números de quem desconectou o Google. O prazo de 90 dias começa no clique em Desconectar e para se o cliente reconectar. Conexão que só caiu não conta.",
  },
  "retencao.apagar": {
    screen: "dados",
    anchor: "exclusao-dados-google",
    title: "Botão Apagar dados",
    // REVISAR
    text: "Apaga para sempre os números do Search Console e do Analytics deste site. Marcos, artigos e auditoria continuam. Use no fim do prazo, ou quando o cliente pedir por e-mail.",
  },
  "retencao.aviso": {
    screen: "dados",
    anchor: "exclusao-dados-google",
    title: "Prazo de exclusão",
    // REVISAR
    text: "Um site desconectado está a 15 dias ou menos de completar os 90, ou já passou. Abra Dados, aba Exclusão de dados, e apague.",
  },
} satisfies Record<string, HelpEntry>;

export type HelpKey = keyof typeof HELP;

/**
 * Blocos de "Passo a passo" da /ajuda (receitas curtas, não definições).
 * Analogia WP: o glossário acima é o "?" de cada campo; aqui é o tutorial da tela.
 * Regra: toda funcionalidade nova com fluxo de mais de 2 cliques ganha um guia aqui.
 */
export interface HelpGuide {
  id: string;
  title: string;
  /** Onde fica (tela e caminho). */
  where: string;
  /** Quando usar. */
  when: string;
  steps: string[];
}

export const HELP_GUIDES: HelpGuide[] = [
  // REVISAR (todos os textos abaixo são rascunho)
  {
    id: "guia-silo-destino",
    title: "Ligar um serviço ao silo que o sustenta",
    where: "Serviços & Páginas → coluna “Silo de destino”",
    when: "Quando um serviço ou página é apoiado por artigos de um pilar do blog e você quer deixar isso registrado.",
    steps: [
      "Abra Serviços & Páginas e escolha a aba do tipo (ex.: Serviços).",
      "Na linha do serviço, abra a lista “Silo de destino” e escolha o silo.",
      "A escolha é salva na hora. Para desfazer, volte para “— sem silo —”.",
      "O serviço não conta como post do silo: nenhuma contagem do blog muda, e “Atualizar do WordPress” não apaga a ligação.",
    ],
  },
  {
    id: "guia-sem-aparicao",
    title: "Descobrir por que um serviço não aparece no Google",
    where: "Serviços & Páginas → “Diagnosticar sem aparição”",
    when: "Quando o cartão “Sem aparição no Google” mostra itens publicados sem impressões no período.",
    steps: [
      "Marque “Só sem aparição” para ver apenas esses itens.",
      "Clique em “Diagnosticar sem aparição”: o Hub abre cada URL e checa redirecionamento, 404, noindex e canonical.",
      "Leia a coluna Diagnóstico. “Google lista outra URL” indica que o endereço cadastrado difere do que o Google mostra.",
      "“No ar, sem bloqueio” não prova que está indexada: nesse caso o motivo costuma ser falta de busca ou página nova.",
    ],
  },
  {
    id: "guia-novo-tipo",
    title: "Trazer um novo tipo de conteúdo (ex.: Portfolio, Serviços) para o Hub",
    where: "Serviços & Páginas → “Tipos de conteúdo a sincronizar”",
    when: "Quando um tipo de conteúdo personalizado do WordPress ainda não aparece nas abas de Serviços & Páginas.",
    steps: [
      "No WordPress, o tipo precisa estar exposto na REST API (show_in_rest). Em temas como o Salient, isso pode exigir um pequeno snippet.",
      "No Hub, abra Serviços & Páginas, clique em “Tipos de conteúdo a sincronizar” e marque o tipo (use “Detectar post types” se ele não aparecer).",
      "Clique em “Salvar e atualizar”: o Hub grava a escolha e já busca os itens no WordPress.",
      "O novo tipo aparece como uma aba nova, com a contagem de itens.",
    ],
  },
  {
    id: "guia-novo-usuario",
    title: "Dar acesso a um cliente",
    where: "Usuários → “Novo usuário”",
    when: "Quando um cliente precisa ver os números do próprio site.",
    steps: [
      "Em Usuários, clique em “Novo usuário” e informe e-mail, senha inicial e o site.",
      "Escolha o nível: Editor ou Leitor (hoje com as mesmas permissões).",
      "Envie ao cliente o endereço de login e a senha. Ele pode trocá-la depois.",
      "Se ele esquecer a senha, use “Trocar senha” na linha dele.",
    ],
  },
];

/** Entradas de uma tela, na ordem do dicionário (usado pela /ajuda). */
export function helpEntriesFor(screen: HelpScreen): [HelpKey, HelpEntry][] {
  return (Object.entries(HELP) as [HelpKey, HelpEntry][]).filter(([, e]) => e.screen === screen);
}
