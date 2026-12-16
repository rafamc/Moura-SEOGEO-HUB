import type { VerticalContentTemplate } from "../content-template";

/**
 * Voz de clínica / especialista em saúde (ex.: psicóloga).
 * Acolhedora, sem promessa de cura e sem termos de marketing agressivo
 * (limites éticos do CFP/CFM para publicidade em saúde).
 */
export const clinicaEspecialistaContent: VerticalContentTemplate = {
  defaultTema: "Quando procurar ajuda profissional para cuidar da saúde emocional",
  blog: {
    respostaDireta:
      'Responda "{tema}" logo no primeiro parágrafo, em linguagem simples e acolhedora. Diga quais sinais merecem atenção, o que costuma ajudar e quando vale buscar acompanhamento profissional — sem diagnóstico à distância e sem promessa de resultado.',
    pontos: [
      "Como isso aparece no dia a dia:** descreva sinais concretos que a pessoa reconhece em si (sono, rotina, relações, trabalho).",
      "O que costuma piorar o quadro:** mostre hábitos e crenças comuns que mantêm o sofrimento e provoque com uma pergunta direta de reflexão (ex.: \"E você, onde se reconhece aqui?\") — responsabilidade, nunca culpa.",
      "Quando procurar ajuda:** dê critérios claros para a pessoa decidir se é hora de conversar com um profissional.",
    ],
    comparativo: [
      { cenario: "Tentar resolver por conta própria", funciona: "Dá autonomia e primeiros passos de autocuidado", quebra: "Padrões antigos tendem a se repetir sem um olhar de fora" },
      { cenario: "Acompanhamento com profissional", funciona: "Espaço seguro e método para entender a raiz da questão", quebra: "Pede constância e tempo — não é solução instantânea" },
    ],
    checklist: [
      "Conferir se o texto fala com a pessoa (você), sem jargão clínico desnecessário.",
      "Revisar se não há promessa de cura, prazo garantido ou depoimento de resultado (regra ética da profissão).",
      "Indicar o CVV (188) quando o tema tocar em risco ou sofrimento intenso.",
    ],
    faqInvestimento:
      "Explique com transparência o que influencia a decisão: frequência das sessões, modalidade (online ou presencial) e possibilidade de reembolso pelo plano.",
    faqFases: "Explique como funciona a primeira conversa e que o ritmo do processo é combinado junto, sem pressão.",
    fechamentoSemFaq:
      "Feche com acolhimento: lembre que buscar ajuda é um gesto de cuidado, não de fraqueza, e convide para o próximo passo sem urgência artificial.",
  },
  linkedin: {
    gancho: 'Muita gente pesquisa "{tema}" achando que precisa dar conta de tudo sem ajuda. Mas por quê?',
    diagnostico: "No consultório, percebo que o sofrimento costuma ganhar força em três pontos:",
    problemas: [
      "Os sinais aparecem no corpo e na rotina muito antes de terem um nome.",
      "A pessoa se cobra para melhorar rápido e se culpa quando não consegue.",
      "Pedir ajuda fica para depois — até o cansaço falar mais alto.",
    ],
    regra: "Cuidar da saúde emocional não é luxo: é uma escolha de quem decide se escutar.",
    convite: "Se fizer sentido para você, estou por aqui:",
  },
  carrossel: {
    subtitulo: "Sinais que merecem atenção — e o que pode ajudar.",
    erro: {
      titulo: "Achar que é \"frescura\" ou que vai passar sozinho",
      texto: "Ignorar os sinais costuma prolongar o sofrimento. Reconhecer o que sente já é um primeiro passo de cuidado.",
    },
    pontos: [
      {
        titulo: "Observe o corpo e a rotina",
        texto: "Mudanças no sono, no apetite e na energia costumam ser os primeiros avisos.",
      },
      {
        titulo: "Troque cobrança por curiosidade",
        texto: "Em vez de \"por que eu sou assim?\", experimente \"o que isso está tentando me dizer?\".",
      },
      {
        titulo: "Você não precisa atravessar isso sem apoio",
        texto: "Um espaço seguro de escuta ajuda a entender a raiz e a criar novos caminhos.",
      },
    ],
    checklist: ["Nomeie o que está sentindo", "Cuide do básico: sono, alimentação, pausas", "Converse com alguém de confiança"],
    fechamento: "Quer dar o primeiro passo com acolhimento?",
  },
};
