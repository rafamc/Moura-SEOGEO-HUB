import type { VerticalContentTemplate } from "../content-template";

/** Voz editorial (notícia, análise, curadoria com canal de vídeo). */
export const midiaEditorialContent: VerticalContentTemplate = {
  defaultTema: "O que essa notícia muda na prática para quem trabalha com tecnologia",
  blog: {
    respostaDireta:
      'Responda "{tema}" no primeiro parágrafo: o fato em uma frase, a fonte e por que isso importa agora para o leitor.',
    pontos: [
      "O fato, sem exagero:** o que foi anunciado, por quem e o que ainda não foi confirmado.",
      "Por que importa:** o impacto concreto para quem usa, trabalha ou investe na área.",
      "A leitura do autor:** o que a maioria das manchetes não está dizendo sobre o assunto.",
    ],
    comparativo: [
      { cenario: "Manchete de agregador", funciona: "Avisa rápido que algo aconteceu", quebra: "Não explica contexto nem consequência" },
      { cenario: "Análise com contexto", funciona: "O leitor entende e volta para a próxima", quebra: "Leva mais tempo para publicar" },
    ],
    checklist: [
      "Citar e linkar a fonte original logo no início.",
      "Marcar data de publicação e de atualização visíveis.",
      "Linkar o vídeo do canal relacionado ao tema, se houver.",
    ],
    faqInvestimento:
      "Explique o que ainda é rumor e o que já está confirmado, com as fontes de cada parte.",
    faqFases: "Explique os próximos passos esperados e quando deve haver novidade sobre o assunto.",
    fechamentoSemFaq:
      "Feche com a sua opinião em uma frase e convide o leitor para o canal ou a newsletter, sem sensacionalismo.",
  },
  linkedin: {
    gancho: 'Todo mundo publicou a manchete sobre "{tema}". Quase ninguém explicou o que ela muda.',
    diagnostico: "O que ficou de fora da maioria das notícias:",
    problemas: [
      "O que é fato confirmado e o que é só especulação.",
      "Quem é afetado de verdade, e quando.",
      "O que você deveria fazer (ou não fazer) agora.",
    ],
    regra: "Notícia sem contexto é ruído; contexto é o que faz alguém voltar.",
    convite: "Análise completa no site e no canal:",
  },
  carrossel: {
    subtitulo: "O que está por trás da manchete.",
    erro: {
      titulo: "Ler só a manchete",
      texto: "O título viraliza, mas a parte que muda a sua decisão costuma estar no terceiro parágrafo.",
    },
    pontos: [
      { titulo: "O fato", texto: "O que foi anunciado de verdade, com fonte." },
      { titulo: "O impacto", texto: "Quem é afetado e a partir de quando." },
      { titulo: "A leitura", texto: "O que esperar dos próximos passos." },
    ],
    checklist: ["Fonte original conferida", "Rumor separado de fato", "Impacto prático explicado"],
    fechamento: "Quer a análise completa?",
  },
};
