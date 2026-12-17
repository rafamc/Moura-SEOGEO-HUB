import type { VerticalContentTemplate } from "../content-template";

/** Voz de diretório/marketplace: fala com quem contrata e com quem se cadastra. */
export const diretorioMarketplaceContent: VerticalContentTemplate = {
  defaultTema: "Como escolher o profissional certo para o seu projeto",
  blog: {
    respostaDireta:
      'Responda "{tema}" no primeiro parágrafo com o critério que mais pesa na escolha: registro profissional, especialidade, experiência comprovada e região atendida.',
    pontos: [
      "O que exigir:** registro no conselho, portfólio de obras/projetos e responsabilidade técnica assinada.",
      "Quanto custa e por quê:** as variáveis que mudam o valor (escopo, área, urgência, região).",
      "Sinais de alerta:** o que indica que o profissional não é a escolha certa para o caso.",
    ],
    comparativo: [
      { cenario: "Indicação informal sem checar registro", funciona: "Rápido e com confiança pessoal", quebra: "Sem garantia técnica nem documento válido" },
      { cenario: "Profissional verificado no diretório", funciona: "Registro, avaliações e especialidade à vista", quebra: "Pede comparar 2 ou 3 perfis antes de decidir" },
    ],
    checklist: [
      "Linkar a página de categoria × cidade correspondente ao tema.",
      "Incluir um CTA para quem contrata e outro para o profissional se cadastrar.",
      "Responder 'quanto custa' com faixas e variáveis, não com um número único.",
    ],
    faqInvestimento:
      "Explique as faixas de valor e o que muda o preço: escopo, área, complexidade, prazo e região.",
    faqFases: "Explique as etapas típicas do serviço, do primeiro contato à entrega do documento técnico.",
    fechamentoSemFaq:
      "Feche levando o leitor para a busca do diretório na especialidade e cidade dele.",
  },
  linkedin: {
    gancho: 'Quem pesquisa "{tema}" geralmente já teve uma experiência ruim antes.',
    diagnostico: "O erro mais comum na hora de contratar:",
    problemas: [
      "Escolher pelo menor preço sem conferir o registro profissional.",
      "Não pedir projeto ou laudo assinado antes de começar.",
      "Contratar um generalista para um problema de especialista.",
    ],
    regra: "Profissional certo custa menos que retrabalho.",
    convite: "Encontre um profissional verificado na sua região:",
  },
  carrossel: {
    subtitulo: "O que conferir antes de contratar.",
    erro: {
      titulo: "Contratar só por indicação",
      texto: "Sem checar registro e especialidade, o barato vira retrabalho e risco.",
    },
    pontos: [
      { titulo: "Registro ativo", texto: "Confira o número no conselho da categoria." },
      { titulo: "Especialidade certa", texto: "Cada tipo de projeto pede um perfil diferente." },
      { titulo: "Escopo por escrito", texto: "Prazo, entrega e responsabilidade técnica no papel." },
    ],
    checklist: ["Registro conferido", "Especialidade compatível", "Proposta por escrito"],
    fechamento: "Encontre o profissional certo no diretório.",
  },
};
