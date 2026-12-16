import type { VerticalContentTemplate } from "../content-template";

/** Voz B2B técnica (serviços, instrumentos, laboratório, indústria). */
export const b2bServicosProdutosContent: VerticalContentTemplate = {
  defaultTema: "Como escolher um fornecedor técnico confiável para a sua empresa",
  blog: {
    respostaDireta:
      'Responda "{tema}" no primeiro parágrafo com o critério técnico que decide a escolha: norma aplicável, rastreabilidade, prazo e o risco de errar (auditoria, retrabalho, parada de linha).',
    pontos: [
      "Exigência técnica real:** cite a norma, a acreditação ou o requisito de auditoria que se aplica ao caso.",
      "Custo do erro:** mostre o que acontece quando o serviço é mal especificado (não conformidade, recall, parada).",
      "Critério de decisão do comprador:** dê uma régua objetiva para comparar fornecedores além do preço.",
    ],
    comparativo: [
      { cenario: "Fornecedor só pelo menor preço", funciona: "Reduz o custo imediato", quebra: "Documentação incompleta e risco em auditoria" },
      { cenario: "Fornecedor com rastreabilidade comprovada", funciona: "Certificado aceito e histórico confiável", quebra: "Pede especificação clara antes da cotação" },
    ],
    checklist: [
      "Conferir se a página cita norma, escopo e prazo de forma objetiva.",
      "Validar se o formulário de cotação e o WhatsApp registram contatos no GA4.",
      "Garantir que o certificado/acreditação aparece como prova na própria página.",
    ],
    faqInvestimento:
      "Explique as variáveis que mudam o orçamento: quantidade de itens, faixa de medição, norma exigida, prazo e local do serviço.",
    faqFases: "Explique quando faz sentido um contrato recorrente em vez de serviços avulsos.",
    fechamentoSemFaq:
      "Feche ligando o tema à rotina de qualidade da empresa do leitor e ao próximo passo comercial, sem promessa genérica.",
  },
  linkedin: {
    gancho: 'Quem cuida da qualidade pesquisa "{tema}" quando a auditoria já está batendo na porta.',
    diagnostico: "O problema raramente é o serviço em si — é a falta de critério na hora de contratar:",
    problemas: [
      "A especificação técnica chega incompleta e a cotação vira comparação só de preço.",
      "O certificado não atende à norma que o auditor vai cobrar.",
      "Ninguém controla o vencimento e a urgência aparece em cima da hora.",
    ],
    regra: "Na área técnica, o barato que não passa em auditoria sai caro duas vezes.",
    convite: "Se quiser revisar o seu caso:",
  },
  carrossel: {
    subtitulo: "O que conferir antes de fechar com um fornecedor técnico.",
    erro: {
      titulo: "Comparar só o preço",
      texto: "Sem olhar norma, rastreabilidade e prazo, a economia vira retrabalho e risco em auditoria.",
    },
    pontos: [
      { titulo: "Norma e escopo claros", texto: "A cotação precisa partir da exigência técnica real do seu processo." },
      { titulo: "Rastreabilidade comprovada", texto: "Certificado com acreditação e histórico aceito por auditores." },
      { titulo: "Controle de vencimentos", texto: "Agenda recorrente evita urgência, parada e custo extra." },
    ],
    checklist: ["Especificação técnica completa", "Certificado aceito na auditoria", "Prazo combinado por escrito"],
    fechamento: "Quer uma cotação feita do jeito certo?",
  },
};
