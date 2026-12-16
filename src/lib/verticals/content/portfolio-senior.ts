import type { VerticalContentTemplate } from "../content-template";

/** Voz de portfólio sênior (web/UX). Texto original do rafaelmoura.net. */
export const portfolioSeniorContent: VerticalContentTemplate = {
  defaultTema: "Como estruturar um site profissional que gera contatos reais",
  blog: {
    respostaDireta:
      'Escreva aqui a resposta objetiva para "{tema}" logo no primeiro parágrafo, sem rodeios. Diga o critério prático, o que realmente muda o resultado na ponta e qual erro mais comum faz empresas perderem tempo ou orçamento.',
    pontos: [
      "Contexto técnico real:** explique o que você vê na prática em auditorias de sites WordPress e projetos B2B.",
      "Custo oculto ou gargalo de conversão:** mostre onde o visitante trava (velocidade, clareza da oferta, formulário, ausência de prova).",
      "Critério de decisão sênior:** dê uma régua clara para o leitor avaliar fornecedores ou o próprio site.",
    ],
    comparativo: [
      { cenario: "Operação improvisada", funciona: "Coloca algo no ar rápido", quebra: "Falta base técnica, SEO e manutenção contínua" },
      { cenario: "Projeto sob medida com diagnóstico", funciona: "Arquitetura alinhada ao funil real", quebra: "Exige briefing bem entregue antes do layout" },
    ],
    checklist: [
      "Conferir se a página principal responde o que a empresa faz em menos de 5 segundos.",
      "Validar se o botão de WhatsApp e os formulários disparam eventos reais no GA4.",
      "Garantir `mainEntityOfPage` com o prefixo `/blog/` e zero texto solto dentro de `application/ld+json`.",
    ],
    faqInvestimento:
      "Responda de forma direta com faixas transparentes e variáveis reais de escopo (páginas, integrações, conteúdo e manutenção).",
    faqFases: "Explique quando faz sentido lançar enxuto mantendo base sólida em WordPress para escalar sem retrabalho.",
    fechamentoSemFaq:
      "Feche conectando o tema à experiência real de campo (25 anos em UX/UI e desenvolvimento web), sem promessas genéricas.",
  },
  linkedin: {
    gancho: 'Muita empresa pesquisa "{tema}" achando que o problema é só visual.',
    diagnostico: "Na prática, quando abro o site para auditar, o gargalo quase sempre está antes do layout:",
    problemas: [
      "A página não responde nos primeiros segundos para quem é o serviço.",
      "O conteúdo tenta falar de tudo e não conduz para uma ação clara.",
      "Ninguém conferiu se o WhatsApp ou o formulário estão medindo contatos de verdade no GA4.",
    ],
    regra: "A regra que uso há 25 anos fazendo sites: clareza + base técnica limpa convertem mais do que efeito visual.",
    convite: "Se quiser olhar o seu caso sem compromisso:",
  },
  carrossel: {
    subtitulo: "O que quase ninguém confere antes de gastar tempo e dinheiro no site.",
    erro: {
      titulo: "Começar pelo visual antes da estrutura",
      texto: "Um site bonito com arquitetura confusa ou sem rastreamento real só mascara o problema — não resolve geração de contatos.",
    },
    pontos: [
      {
        titulo: "Resposta direta nos primeiros segundos",
        texto: "O visitante (e as buscas por IA) precisam entender exatamente o que você faz, para quem e qual o próximo passo.",
      },
      {
        titulo: "Base técnica limpa",
        texto: "URLs coerentes, H1 único, JSON-LD válido e carregamento rápido evitam desperdício de tráfego orgânico.",
      },
      {
        titulo: "Medição confiável de contatos",
        texto: "Sem confirmar `clique_whatsapp` e formulários no GA4, você decide no escuro quais páginas trazem negócio.",
      },
    ],
    checklist: ["Oferta clara acima da dobra", "CTA coerente com o momento do leitor", "Rotina de revisão contínua"],
    fechamento: "Quer ver o que está travando o seu site hoje?",
  },
};
