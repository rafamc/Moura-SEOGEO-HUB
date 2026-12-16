import type { VerticalContentTemplate } from "../content-template";

/** Voz neutra para sites sem vertical cadastrada. */
export const genericFallbackContent: VerticalContentTemplate = {
  defaultTema: "O que considerar antes de contratar um serviço especializado",
  blog: {
    respostaDireta:
      'Responda "{tema}" no primeiro parágrafo, de forma objetiva: o critério principal, o que muda o resultado e o erro mais comum de quem decide.',
    pontos: [
      "Contexto real:** explique como o tema aparece na prática para o seu cliente.",
      "Custo oculto:** mostre onde as pessoas costumam perder tempo ou dinheiro.",
      "Critério de decisão:** dê uma régua clara para o leitor avaliar as opções.",
    ],
    comparativo: [
      { cenario: "Decisão no improviso", funciona: "Resolve rápido no curto prazo", quebra: "Gera retrabalho e custo depois" },
      { cenario: "Decisão com diagnóstico", funciona: "Escolha alinhada à necessidade real", quebra: "Pede um pouco mais de tempo no início" },
    ],
    checklist: [
      "Conferir se a página responde o que a empresa faz em poucos segundos.",
      "Validar se os contatos (WhatsApp, formulário) são medidos no GA4.",
    ],
    faqInvestimento: "Responda de forma direta, com as variáveis reais que mudam o preço ou o esforço.",
    faqFases: "Explique quando faz sentido começar menor e evoluir por etapas.",
    fechamentoSemFaq: "Feche ligando o tema à experiência real da empresa, sem promessas genéricas.",
  },
  linkedin: {
    gancho: 'Muita gente pesquisa "{tema}" sem saber por onde começar.',
    diagnostico: "Na prática, o que mais atrapalha a decisão costuma ser:",
    problemas: [
      "Falta de um critério claro para comparar as opções.",
      "Informação demais e nenhuma orientação prática.",
      "Deixar para decidir quando o problema já ficou urgente.",
    ],
    regra: "Clareza antes da pressa: é ela que evita retrabalho.",
    convite: "Se quiser conversar sobre o seu caso:",
  },
  carrossel: {
    subtitulo: "O que conferir antes de decidir.",
    erro: { titulo: "Decidir no improviso", texto: "Sem critério claro, a escolha mais rápida costuma sair mais cara." },
    pontos: [
      { titulo: "Entenda a necessidade real", texto: "Comece pelo problema, não pela solução da moda." },
      { titulo: "Compare com critério", texto: "Preço é só uma das variáveis da decisão." },
      { titulo: "Planeje o próximo passo", texto: "Defina prazo e responsável antes de começar." },
    ],
    checklist: ["Necessidade bem definida", "Critério de comparação claro", "Próximo passo combinado"],
    fechamento: "Quer ajuda para decidir com segurança?",
  },
};
