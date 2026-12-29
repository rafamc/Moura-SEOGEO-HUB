import { compareVersions } from "./version-compare";

/**
 * Checklist (medição e contatos; entrega do WordPress; qualidade da página; presença local; AEO): os itens e a regra de cada estado, sem banco e sem rede.
 * Regra da casa: sem dado = "não deu para conferir", nunca reprovado.
 */

/** Uma confirmação manual volta a ficar pendente depois deste prazo. */
export const VALIDADE_DIAS = 90;
export const CHAVE_MEDICAO_DESDE = "medicao_desde";
/** Salva como "na": o site não tem atendimento local e a aba inteira sai da cobrança. */
export const CHAVE_SEM_LOCAL = "sem_local";

export type Estado = "ok" | "pendente" | "sem_dado" | "na";

/** Cada grupo é uma aba da tela. */
export const GRUPOS = { medicao: "Medição e contatos", entrega: "Entrega do WordPress", qualidade: "Qualidade da página", local: "Presença local", aeo: "AEO: respostas" } as const;
export type Grupo = keyof typeof GRUPOS;

export const ITENS_MANUAIS = [
  { id: "teste_formulario", grupo: "medicao", rotulo: "Formulário de teste chegou no e-mail", help: "checklist.formularioTeste" },
  { id: "whatsapp_numero", grupo: "medicao", rotulo: "Botão do WhatsApp abre o número certo no celular", help: "checklist.whatsappNumero" },
  { id: "eventos_chave", grupo: "medicao", rotulo: "Contatos marcados como evento-chave no GA4", help: "checklist.eventosChave" },
  { id: "retencao_14m", grupo: "medicao", rotulo: "Retenção do GA4 em 14 meses", help: "checklist.retencao" },
  { id: "cookies", grupo: "medicao", rotulo: "Aviso de cookies não impede a medição", help: "checklist.cookies" },
  { id: "acesso_proprio", grupo: "medicao", rotulo: "Meu próprio acesso e robôs filtrados", help: "checklist.acessoProprio" },
  { id: "smtp", grupo: "entrega", rotulo: "E-mails do site saem por SMTP autenticado", help: "checklist.smtp" },
  { id: "backup_externo", grupo: "entrega", rotulo: "Backup automático guardado fora do servidor", help: "checklist.backupExterno" },
  { id: "backup_restauracao", grupo: "entrega", rotulo: "Restauração do backup testada", help: "checklist.backupRestauracao" },
  { id: "atualizacoes", grupo: "entrega", rotulo: "Plugins e tema atualizados", help: "checklist.atualizacoes" },
  { id: "licencas", grupo: "entrega", rotulo: "Licenças pagas ativas", help: "checklist.licencas" },
  { id: "logins", grupo: "entrega", rotulo: "Cada pessoa com o próprio login, sem usuário de teste", help: "checklist.logins" },
  { id: "dominio", grupo: "entrega", rotulo: "Domínio no nome do cliente e renovação em dia", help: "checklist.dominio" },
  { id: "velocidade", grupo: "qualidade", rotulo: "Velocidade no celular: nota 70 ou mais", help: "checklist.velocidade" },
  { id: "layout_celular", grupo: "qualidade", rotulo: "Layout certo no celular", help: "checklist.layoutCelular" },
  { id: "menu_celular", grupo: "qualidade", rotulo: "Menu e botões fáceis de usar no celular", help: "checklist.menuCelular" },
  { id: "previa_whatsapp", grupo: "qualidade", rotulo: "Prévia do link certa no WhatsApp", help: "checklist.previaWhatsapp" },
  { id: "leitura_facil", grupo: "qualidade", rotulo: "Textos fáceis de ler", help: "checklist.leituraFacil" },
  { id: "textos_revisados", grupo: "qualidade", rotulo: "Textos e dados de contato revisados", help: "checklist.textosRevisados" },
  { id: "perfil_google", grupo: "local", rotulo: "Perfil da Empresa verificado e no nome do cliente", help: "checklist.perfilGoogle" },
  { id: "perfil_dados", grupo: "local", rotulo: "Nome, endereço, telefone e site iguais no perfil", help: "checklist.perfilDados" },
  { id: "perfil_categoria", grupo: "local", rotulo: "Categoria principal e serviços certos no perfil", help: "checklist.perfilCategoria" },
  { id: "perfil_horario", grupo: "local", rotulo: "Horário certo no perfil, inclusive em feriados", help: "checklist.perfilHorario" },
  { id: "avaliacoes", grupo: "local", rotulo: "Avaliações respondidas", help: "checklist.avaliacoes" },
  { id: "perfil_fotos", grupo: "local", rotulo: "Fotos recentes e reais no perfil", help: "checklist.perfilFotos" },
  { id: "perfil_duplicado", grupo: "local", rotulo: "Nenhum perfil duplicado ou antigo no Maps", help: "checklist.perfilDuplicado" },
  { id: "aeo_servicos", grupo: "aeo", rotulo: "Cada serviço diz logo no início o que é e para quem", help: "checklist.aeoServicos" },
  { id: "aeo_duvidas", grupo: "aeo", rotulo: "Dúvidas reais dos clientes respondidas no site", help: "checklist.aeoDuvidas" },
  { id: "aeo_fatos", grupo: "aeo", rotulo: "Números e afirmações com fonte ou prova", help: "checklist.aeoFatos" },
  { id: "aeo_sobre", grupo: "aeo", rotulo: "Página Sobre mostra quem é e por que confiar", help: "checklist.aeoSobre" },
  { id: "aeo_teste", grupo: "aeo", rotulo: "Perguntei às IAs e anotei se o cliente aparece", help: "checklist.aeoTeste" },
] as const;

export const ITENS_AUTO = {
  tag_home: { grupo: "medicao", rotulo: "Tag do Google na página inicial", help: "checklist.tagHome" },
  ga4_visitas: { grupo: "medicao", rotulo: "GA4 conectado e com visitas em 7 dias", help: "checklist.ga4Visitas" },
  whatsapp_30d: { grupo: "medicao", rotulo: "Clique no WhatsApp registrado em 30 dias", help: "checklist.whatsapp30d" },
  formulario_30d: { grupo: "medicao", rotulo: "Envio de formulário registrado em 30 dias", help: "checklist.formulario30d" },
  gsc: { grupo: "medicao", rotulo: "Search Console conectado e atualizado", help: "checklist.gsc" },
  favicon: { grupo: "entrega", rotulo: "Ícone do site (favicon) no ar", help: "checklist.favicon" },
  erro_404: { grupo: "entrega", rotulo: "Página inexistente responde erro 404", help: "checklist.erro404" },
  links_amigaveis: { grupo: "entrega", rotulo: "Endereços legíveis (links permanentes)", help: "checklist.linksAmigaveis" },
  conteudo_exemplo: { grupo: "entrega", rotulo: "Conteúdo de exemplo apagado", help: "checklist.conteudoExemplo" },
  wp_versao: { grupo: "entrega", rotulo: "WordPress na versão atual", help: "checklist.wpVersao" },
  imagem_compartilhamento: { grupo: "qualidade", rotulo: "Imagem de compartilhamento", help: "checklist.imagemCompartilhamento" },
  imagens_alt: { grupo: "qualidade", rotulo: "Imagens com texto alternativo", help: "checklist.imagensAlt" },
  imagens_leves: { grupo: "qualidade", rotulo: "Imagens leves", help: "checklist.imagensLeves" },
  viewport: { grupo: "qualidade", rotulo: "Página preparada para celular", help: "checklist.viewport" },
  idioma: { grupo: "qualidade", rotulo: "Idioma da página declarado", help: "checklist.idioma" },
  contato_clicavel: { grupo: "local", rotulo: "Telefone ou WhatsApp clicável", help: "checklist.contatoClicavel" },
  telefone_igual: { grupo: "local", rotulo: "Telefone igual no site e nos dados para o Google", help: "checklist.telefoneIgual" },
  endereco_visivel: { grupo: "local", rotulo: "Endereço escrito no site", help: "checklist.enderecoVisivel" },
  mapa: { grupo: "local", rotulo: 'Mapa ou link "Como chegar"', help: "checklist.mapa" },
  endereco_dados: { grupo: "local", rotulo: "Endereço e horário nos dados para o Google", help: "checklist.enderecoDados" },
  aeo_robos: { grupo: "aeo", rotulo: "Buscas com IA podem ler o site", help: "checklist.aeoRobos" },
  aeo_perguntas: { grupo: "aeo", rotulo: "Páginas com perguntas nos subtítulos", help: "checklist.aeoPerguntas" },
  aeo_respostas: { grupo: "aeo", rotulo: "Resposta curta logo abaixo da pergunta", help: "checklist.aeoRespostas" },
  aeo_autoria: { grupo: "aeo", rotulo: "Artigos com autor e data à vista", help: "checklist.aeoAutoria" },
  aeo_faq: { grupo: "aeo", rotulo: "FAQ do código igual ao da página", help: "checklist.aeoFaq" },
  aeo_empresa: { grupo: "aeo", rotulo: "Cadastro da empresa nos dados para o Google", help: "checklist.aeoEmpresa" },
} as const;

export type IdAuto = keyof typeof ITENS_AUTO;
export type IdManual = (typeof ITENS_MANUAIS)[number]["id"];

export interface ItemAuto {
  id: IdAuto;
  estado: Estado;
  detalhe: string;
}

export interface ItemManual {
  id: IdManual;
  estado: Estado;
  detalhe: string;
}

export interface LinhaSalva {
  item_key: string;
  status: "ok" | "na";
  confirmed_on: string;
}

const porExtenso = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}/${data.slice(0, 4)}`;
const diasEntre = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000);

export function avaliarManuais(linhas: LinhaSalva[], hoje: string): ItemManual[] {
  return ITENS_MANUAIS.map(({ id }) => {
    const salvo = linhas.find((l) => l.item_key === id);
    if (!salvo) return { id, estado: "pendente", detalhe: "Ainda não conferido." };
    if (salvo.status === "na") return { id, estado: "na", detalhe: "Não se aplica a este site." };
    const vencido = diasEntre(salvo.confirmed_on, hoje) > VALIDADE_DIAS;
    return {
      id,
      estado: vencido ? "pendente" : "ok",
      detalhe: vencido
        ? `Conferido em ${porExtenso(salvo.confirmed_on)}: já passou de ${VALIDADE_DIAS} dias, confira de novo.`
        : `Conferido em ${porExtenso(salvo.confirmed_on)}.`,
    };
  });
}

export interface SinaisGa4 {
  visitas7d: number;
  visitas30d: number;
  whatsapp30d: number;
  formulario30d: number;
}

export interface Sinais {
  /** null = não deu para abrir a página inicial. */
  tagNaHome: boolean | null;
  ga4Conectado: boolean;
  /** null = conectado, mas o Google não respondeu. */
  ga4: SinaisGa4 | null;
  gscConectado: boolean;
  gscLidoEm: string | null;
}

/**
 * Um evento de contato que não apareceu em 30 dias.
 *
 * TODO (Rafael): regra de negócio. Hoje: com visitas e zero eventos fica "pendente"
 * (falta provar que dispara); sem visitas, "sem_dado". Um site com pouco movimento pode
 * ter zero contatos de verdade: se quiser, exija um mínimo de visitas antes de cobrar.
 */
export function estadoDoContato(eventos: number, visitas30d: number): Estado {
  if (eventos > 0) return "ok";
  return visitas30d > 0 ? "pendente" : "sem_dado";
}

export function avaliarAutomaticos(s: Sinais, hoje: string): ItemAuto[] {
  const item = (id: IdAuto, estado: Estado, detalhe: string): ItemAuto => ({ id, estado, detalhe });

  const tag =
    s.tagNaHome === null
      ? item("tag_home", "sem_dado", "Não deu para abrir a página inicial agora.")
      : s.tagNaHome
        ? item("tag_home", "ok", "GA4 ou Tag Manager encontrado no código da página.")
        : item("tag_home", "pendente", "Nem GA4 nem Tag Manager no código da página.");

  const contato = (id: "whatsapp_30d" | "formulario_30d", n: number, visitas: number) => {
    const estado = estadoDoContato(n, visitas);
    const detalhe =
      n > 0 ? `${n} em 30 dias.` : estado === "sem_dado" ? "Sem visitas no período para avaliar." : "Nenhum em 30 dias: faça um teste.";
    return item(id, estado, detalhe);
  };

  let ga4: ItemAuto[];
  if (!s.ga4Conectado) {
    ga4 = [
      item("ga4_visitas", "pendente", "Conecte o Google e informe o ID da propriedade."),
      item("whatsapp_30d", "sem_dado", "Depende do GA4 conectado."),
      item("formulario_30d", "sem_dado", "Depende do GA4 conectado."),
    ];
  } else if (!s.ga4) {
    ga4 = (["ga4_visitas", "whatsapp_30d", "formulario_30d"] as const).map((id) =>
      item(id, "sem_dado", "O Google não respondeu agora. Tente de novo.")
    );
  } else {
    const { visitas7d, visitas30d, whatsapp30d, formulario30d } = s.ga4;
    ga4 = [
      visitas7d > 0
        ? item("ga4_visitas", "ok", `${visitas7d.toLocaleString("pt-BR")} visitas em 7 dias.`)
        : item("ga4_visitas", "pendente", "Nenhuma visita registrada em 7 dias."),
      contato("whatsapp_30d", whatsapp30d, visitas30d),
      contato("formulario_30d", formulario30d, visitas30d),
    ];
  }

  let gsc: ItemAuto;
  if (!s.gscConectado) gsc = item("gsc", "pendente", "Conecte o Search Console deste site.");
  else if (!s.gscLidoEm) gsc = item("gsc", "sem_dado", "Conectado, mas ainda sem sincronização.");
  else {
    const lido = s.gscLidoEm.slice(0, 10);
    gsc =
      diasEntre(lido, hoje) <= 7
        ? item("gsc", "ok", `Lido em ${porExtenso(lido)}.`)
        : item("gsc", "pendente", `Última leitura em ${porExtenso(lido)}: sincronize o site.`);
  }

  return [tag, ...ga4, gsc];
}

export interface SinaisEntrega {
  /** Nos quatro primeiros, null = não deu para conferir. */
  temFavicon: boolean | null;
  /** Código de resposta de um endereço inventado. */
  status404: number | null;
  /** Links internos da página inicial: quantos há e quantos usam ?p= ou ?page_id=. */
  links: { total: number; feios: number } | null;
  /** Endereços de exemplo que ainda abrem. */
  exemplos: string[] | null;
  /** null = o Moura Conector ainda não enviou nada. */
  wp: { versao: string; lidoEm: string } | null;
  /** null = o wordpress.org não respondeu. */
  wpAtual: string | null;
}

/**
 * TODO (Rafael): regra de negócio. Hoje qualquer versão abaixo da mais nova fica "pendente".
 * O WordPress também solta correção de segurança para linhas antigas (ex.: 6.8.x): se quiser
 * aceitar o site que espera um pouco antes de pular de versão, mude aqui.
 */
export function estadoDoWordPress(instalada: string, atual: string): Estado {
  return compareVersions(instalada, atual) >= 0 ? "ok" : "pendente";
}

export function avaliarEntrega(s: SinaisEntrega, hoje: string): ItemAuto[] {
  const item = (id: IdAuto, estado: Estado, detalhe: string): ItemAuto => ({ id, estado, detalhe });
  const semPagina = (id: IdAuto) => item(id, "sem_dado", "Não deu para abrir o site agora.");

  const favicon =
    s.temFavicon === null
      ? semPagina("favicon")
      : s.temFavicon
        ? item("favicon", "ok", "Ícone encontrado.")
        : item("favicon", "pendente", "Sem ícone: defina o Ícone do site no WordPress.");

  let erro404: ItemAuto;
  if (s.status404 === 404 || s.status404 === 410) erro404 = item("erro_404", "ok", "Endereço inventado respondeu como não encontrado.");
  else if (s.status404 === 200) erro404 = item("erro_404", "pendente", "Endereço inventado abriu como se existisse.");
  else if (s.status404 === null) erro404 = semPagina("erro_404");
  else erro404 = item("erro_404", "sem_dado", `O servidor respondeu ${s.status404} ao endereço de teste.`);

  let links: ItemAuto;
  if (!s.links) links = semPagina("links_amigaveis");
  else if (s.links.total === 0) links = item("links_amigaveis", "sem_dado", "Nenhum link interno na página inicial.");
  else if (s.links.feios > 0) links = item("links_amigaveis", "pendente", `${s.links.feios} link(s) com ?p= na página inicial.`);
  else links = item("links_amigaveis", "ok", "Nenhum link com ?p= na página inicial.");

  const exemplo = !s.exemplos
    ? item("conteudo_exemplo", "sem_dado", "Não deu para testar os endereços de exemplo.")
    : s.exemplos.length > 0
      ? item("conteudo_exemplo", "pendente", `Ainda abre: ${s.exemplos.join(", ")}`)
      : item("conteudo_exemplo", "ok", "Nenhum endereço de exemplo abre.");

  let wp: ItemAuto;
  if (!s.wp) wp = item("wp_versao", "sem_dado", "Instale o Moura Conector (tela Segurança).");
  else if (diasEntre(s.wp.lidoEm.slice(0, 10), hoje) > 7) {
    wp = item("wp_versao", "sem_dado", `O Conector não envia desde ${porExtenso(s.wp.lidoEm)}.`);
  } else if (!s.wpAtual) wp = item("wp_versao", "sem_dado", "O wordpress.org não respondeu agora.");
  else {
    const estado = estadoDoWordPress(s.wp.versao, s.wpAtual);
    wp = item("wp_versao", estado, estado === "ok" ? `Versão ${s.wp.versao}.` : `Instalada ${s.wp.versao}; a atual é ${s.wpAtual}.`);
  }

  return [favicon, erro404, links, exemplo, wp];
}

/** Tudo sobre a página inicial. */
export interface SinaisQualidade {
  /** status null = o arquivo não respondeu. */
  compartilhamento: { declarada: boolean; status: number | null; ehImagem: boolean };
  alt: { total: number; sem: number };
  /** total = imagens diferentes na página; visitadas = quantas o Hub tentou medir. */
  pesos: { total: number; visitadas: number; medidas: { url: string; bytes: number }[] };
  viewport: string;
  idioma: string;
}

/**
 * TODO (Rafael): regra de negócio. Hoje qualquer imagem acima de 500 KB deixa o item "pendente".
 * Se quiser tolerar uma foto grande no topo (hero), dá para cobrar só a partir de duas, ou subir o limite.
 */
export const LIMITE_IMAGEM_KB = 500;
export function imagemPesada(bytes: number): boolean {
  return bytes > LIMITE_IMAGEM_KB * 1024;
}

/** user-scalable=no ou maximum-scale abaixo de 2 impedem a pessoa de aumentar a letra. */
function bloqueiaZoom(viewport: string): boolean {
  const maximo = viewport.match(/maximum-scale\s*=\s*([\d.]+)/i);
  return /user-scalable\s*=\s*(no|0)/i.test(viewport) || (!!maximo && Number(maximo[1]) < 2);
}

function nomeDoArquivo(url: string): string {
  const nome = new URL(url).pathname.split("/").pop() || url;
  return nome.length > 32 ? `${nome.slice(0, 29)}...` : nome;
}

/** null = a página inicial não abriu. */
export function avaliarQualidade(s: SinaisQualidade | null): ItemAuto[] {
  const item = (id: IdAuto, estado: Estado, detalhe: string): ItemAuto => ({ id, estado, detalhe });
  if (!s) {
    return (["imagem_compartilhamento", "imagens_alt", "imagens_leves", "viewport", "idioma"] as const).map((id) =>
      item(id, "sem_dado", "Não deu para abrir o site agora.")
    );
  }

  const { declarada, status, ehImagem } = s.compartilhamento;
  let compartilhar: ItemAuto;
  if (!declarada) compartilhar = item("imagem_compartilhamento", "pendente", "A página inicial não indica nenhuma imagem.");
  else if (status === 404 || status === 410) compartilhar = item("imagem_compartilhamento", "pendente", "A imagem indicada não existe mais.");
  else if (status !== 200) compartilhar = item("imagem_compartilhamento", "sem_dado", "Há imagem indicada, mas não deu para abrir o arquivo.");
  else if (!ehImagem) compartilhar = item("imagem_compartilhamento", "pendente", "O endereço indicado não é de uma imagem.");
  else compartilhar = item("imagem_compartilhamento", "ok", "Imagem indicada e no ar.");

  const semImagens = "Nenhuma imagem encontrada na página inicial.";
  let alt: ItemAuto;
  if (s.alt.total === 0) alt = item("imagens_alt", "sem_dado", semImagens);
  else if (s.alt.sem > 0) alt = item("imagens_alt", "pendente", `${s.alt.sem} de ${s.alt.total} imagens sem o texto na página inicial.`);
  else alt = item("imagens_alt", "ok", `${s.alt.total} imagens conferidas na página inicial.`);

  const { total, visitadas, medidas } = s.pesos;
  const pesadas = medidas.filter((m) => imagemPesada(m.bytes)).sort((a, b) => b.bytes - a.bytes);
  let leves: ItemAuto;
  if (total === 0) leves = item("imagens_leves", "sem_dado", semImagens);
  else if (pesadas.length > 0) {
    const maior = `${nomeDoArquivo(pesadas[0].url)} (${Math.round(pesadas[0].bytes / 1024).toLocaleString("pt-BR")} KB)`;
    leves = item("imagens_leves", "pendente", `${pesadas.length} acima de ${LIMITE_IMAGEM_KB} KB. A maior: ${maior}.`);
  } else if (medidas.length < visitadas) {
    leves = item("imagens_leves", "sem_dado", `Só deu para medir ${medidas.length} de ${visitadas} imagens.`);
  } else {
    const quais = total > visitadas ? `as ${visitadas} primeiras de ${total} imagens` : `${total} imagens`;
    leves = item("imagens_leves", "ok", `Medi ${quais}: nenhuma passa de ${LIMITE_IMAGEM_KB} KB.`);
  }

  let viewport: ItemAuto;
  if (!/width\s*=/i.test(s.viewport)) viewport = item("viewport", "pendente", "Falta a tag viewport: a página abre encolhida no celular.");
  else if (bloqueiaZoom(s.viewport)) viewport = item("viewport", "pendente", "A página impede o visitante de dar zoom.");
  else viewport = item("viewport", "ok", "Ajusta à tela e permite zoom.");

  const idioma = s.idioma
    ? item("idioma", "ok", `Declarado: ${s.idioma}. Confira se é o idioma do texto.`)
    : item("idioma", "pendente", "A página não informa o idioma.");

  return [compartilhar, alt, leves, viewport, idioma];
}

/** Página inicial e páginas de contato, somadas. Telefones já normalizados (só dígitos, sem o 55). */
export interface SinaisLocal {
  /** true = alguma página de contato não abriu: o que faltou pode estar nela. */
  faltouPagina: boolean;
  temContatoClicavel: boolean;
  telefonesNoSite: string[];
  telefonesNosDados: string[];
  temCep: boolean;
  temMapa: boolean;
  enderecoNosDados: boolean;
  horarioNosDados: boolean;
}

/**
 * TODO (Rafael): regra de negócio. Hoje basta que todo telefone dos dados para o Google também apareça no site.
 * O site pode ter números a mais (ex.: fixo e WhatsApp) sem ser cobrado por isso.
 */
export function estadoDoTelefone(noSite: string[], nosDados: string[]): Estado {
  if (noSite.length === 0 || nosDados.length === 0) return "sem_dado";
  return nosDados.every((t) => noSite.includes(t)) ? "ok" : "pendente";
}

/** null = a página inicial não abriu. */
export function avaliarLocal(s: SinaisLocal | null): ItemAuto[] {
  const item = (id: IdAuto, estado: Estado, detalhe: string): ItemAuto => ({ id, estado, detalhe });
  if (!s) {
    return (["contato_clicavel", "telefone_igual", "endereco_visivel", "mapa", "endereco_dados"] as const).map((id) =>
      item(id, "sem_dado", "Não deu para abrir o site agora.")
    );
  }
  const conferir = (id: IdAuto, achou: boolean, certo: string, falta: string) => {
    if (achou) return item(id, "ok", certo);
    return s.faltouPagina ? item(id, "sem_dado", "A página de contato não abriu agora.") : item(id, "pendente", falta);
  };

  const tel = estadoDoTelefone(s.telefonesNoSite, s.telefonesNosDados);
  let telefone: ItemAuto;
  if (tel === "ok") telefone = item("telefone_igual", "ok", "O telefone dos dados para o Google aparece no site.");
  else if (s.faltouPagina) telefone = item("telefone_igual", "sem_dado", "A página de contato não abriu agora.");
  else if (tel === "pendente") {
    const fora = s.telefonesNosDados.filter((t) => !s.telefonesNoSite.includes(t));
    telefone = item("telefone_igual", "pendente", `Só nos dados para o Google: ${fora.join(", ")}.`);
  } else {
    const falta = s.telefonesNosDados.length === 0 ? "Os dados para o Google não trazem telefone." : "Não encontrei telefone escrito no site.";
    telefone = item("telefone_igual", "sem_dado", falta);
  }

  const faltaNosDados = [!s.enderecoNosDados && "o endereço completo", !s.horarioNosDados && "o horário"].filter(Boolean).join(" e ");

  return [
    conferir("contato_clicavel", s.temContatoClicavel, "Link de telefone ou WhatsApp encontrado.", "Não encontrei link de telefone nem de WhatsApp."),
    telefone,
    conferir("endereco_visivel", s.temCep, "Endereço com CEP encontrado.", "Não encontrei CEP na página inicial nem na de contato."),
    conferir("mapa", s.temMapa, "Mapa ou link de rota encontrado.", "Não encontrei mapa na página inicial nem na de contato."),
    conferir("endereco_dados", !faltaNosDados, "Endereço e horário preenchidos.", `Falta ${faltaNosDados}.`),
  ];
}

/** Página inicial, até cinco páginas ligadas a ela e os três artigos mais novos. */
export interface SinaisAeo {
  /** null = não deu para ler o robots.txt. */
  robosBloqueados: string[] | null;
  naoAbriram: number;
  /** O que falta no cadastro da empresa. null = nenhum cadastro na página inicial. */
  empresa: string[] | null;
  paginas: {
    caminho: string;
    artigo: boolean;
    /** palavras = tamanho do primeiro trecho abaixo da pergunta; 0 = nenhum texto antes do próximo título. */
    perguntas: { texto: string; palavras: number }[];
    autorVisivel: boolean;
    dataVisivel: boolean;
    /** Perguntas do FAQ nos dados para o Google e as que o visitante não vê. */
    faq: { total: number; foraDoTexto: string[] };
  }[];
}

/**
 * TODO (Rafael): regra de negócio. Hoje a resposta é curta quando o primeiro trecho tem até 80 palavras,
 * e o item fica certo quando 8 em cada 10 respostas passam. Limite menor cobra textos mais diretos;
 * maior aceita explicações longas, mais difíceis de citar.
 */
export const LIMITE_RESPOSTA = 80;
export function estadoDasRespostas(palavras: number[]): Estado {
  if (palavras.length === 0) return "sem_dado";
  const curtas = palavras.filter((n) => n > 0 && n <= LIMITE_RESPOSTA).length;
  return curtas / palavras.length >= 0.8 ? "ok" : "pendente";
}

const listar = (itens: string[], max = 3) =>
  itens.slice(0, max).join(", ") + (itens.length > max ? ` e mais ${itens.length - max}` : "");
const encurtar = (texto: string) => (texto.length > 50 ? `${texto.slice(0, 47).trimEnd()}...` : texto);

/** null = a página inicial não abriu. */
export function avaliarAeo(s: SinaisAeo | null): ItemAuto[] {
  const item = (id: IdAuto, estado: Estado, detalhe: string): ItemAuto => ({ id, estado, detalhe });
  if (!s) {
    return (["aeo_robos", "aeo_perguntas", "aeo_respostas", "aeo_autoria", "aeo_faq", "aeo_empresa"] as const).map((id) =>
      item(id, "sem_dado", "Não deu para abrir o site agora.")
    );
  }

  let robos: ItemAuto;
  if (!s.robosBloqueados) robos = item("aeo_robos", "sem_dado", "Não deu para ler o robots.txt agora.");
  else if (s.robosBloqueados.length > 0) robos = item("aeo_robos", "pendente", `O robots.txt bloqueia: ${s.robosBloqueados.join(", ")}.`);
  else robos = item("aeo_robos", "ok", "Nenhum robô de busca bloqueado no robots.txt.");

  const semPergunta = s.paginas.filter((p) => p.perguntas.length === 0);
  const comPergunta = s.paginas.length - semPergunta.length;
  const naoAbriram = s.naoAbriram > 0 ? ` ${s.naoAbriram} não abriram agora.` : "";
  // Nem toda página pede pergunta (portfólio, por exemplo): metade já basta.
  const perguntas =
    comPergunta * 2 >= s.paginas.length
      ? item("aeo_perguntas", "ok", `${comPergunta} de ${s.paginas.length} páginas lidas.${naoAbriram}`)
      : item("aeo_perguntas", "pendente", `${comPergunta} de ${s.paginas.length} páginas lidas. Sem: ${listar(semPergunta.map((p) => p.caminho))}.${naoAbriram}`);

  const todas = s.paginas.flatMap((p) => p.perguntas.map((q) => ({ ...q, caminho: p.caminho })));
  const longas = todas.filter((q) => q.palavras === 0 || q.palavras > LIMITE_RESPOSTA);
  const estadoRespostas = estadoDasRespostas(todas.map((q) => q.palavras));
  let respostas: ItemAuto;
  if (estadoRespostas === "sem_dado") respostas = item("aeo_respostas", "sem_dado", "Nenhuma pergunta encontrada para avaliar.");
  else {
    const exemplo = longas[0] && ` Rever: “${encurtar(longas[0].texto)}” em ${longas[0].caminho}.`;
    respostas = item("aeo_respostas", estadoRespostas, `${todas.length - longas.length} de ${todas.length} respostas curtas.${exemplo ?? ""}`);
  }

  const artigos = s.paginas.filter((p) => p.artigo);
  const semAutoria = artigos.filter((p) => !p.autorVisivel || !p.dataVisivel);
  let autoria: ItemAuto;
  if (artigos.length === 0) {
    autoria = s.naoAbriram > 0 ? item("aeo_autoria", "sem_dado", "Os artigos não abriram agora.") : item("aeo_autoria", "na", "Nenhum artigo encontrado no site.");
  } else if (semAutoria.length > 0) {
    const { autorVisivel, dataVisivel, caminho } = semAutoria[0];
    const falta = [!autorVisivel && "autor", !dataVisivel && "data"].filter(Boolean).join(" e ");
    autoria = item("aeo_autoria", "pendente", `${semAutoria.length} de ${artigos.length} artigos. Falta ${falta} em ${caminho}.`);
  } else autoria = item("aeo_autoria", "ok", `${artigos.length} artigo(s) mais novo(s) conferido(s).`);

  const totalFaq = s.paginas.reduce((soma, p) => soma + p.faq.total, 0);
  const escondido = s.paginas.filter((p) => p.faq.foraDoTexto.length > 0);
  const foraDoTexto = escondido.reduce((soma, p) => soma + p.faq.foraDoTexto.length, 0);
  let faq: ItemAuto;
  if (totalFaq === 0) faq = item("aeo_faq", "na", "Nenhuma página lida usa FAQ no código. É opcional.");
  else if (foraDoTexto > 0) {
    faq = item("aeo_faq", "pendente", `${foraDoTexto} de ${totalFaq} perguntas o visitante não vê igual: ${listar(escondido.map((p) => p.caminho), 2)}.`);
  } else faq = item("aeo_faq", "ok", `${totalFaq} perguntas conferidas.`);

  let empresa: ItemAuto;
  if (!s.empresa) empresa = item("aeo_empresa", "pendente", "A página inicial não diz de quem é o site.");
  else if (s.empresa.length > 0) empresa = item("aeo_empresa", "pendente", `Falta: ${s.empresa.join(" e ")}.`);
  else empresa = item("aeo_empresa", "ok", "Nome, imagem e perfis oficiais preenchidos.");

  return [robos, perguntas, respostas, autoria, faq, empresa];
}

/** Só a presença local aceita "não se aplica" nos itens automáticos. */
export function aceitaNaoSeAplica(id: string): boolean {
  return Object.hasOwn(ITENS_AUTO, id) && ITENS_AUTO[id as IdAuto].grupo === "local";
}

export function siteSemLocal(linhas: LinhaSalva[]): boolean {
  return linhas.some((l) => l.item_key === CHAVE_SEM_LOCAL && l.status === "na");
}

/** Última camada: troca o resultado por "não se aplica" sem apagar o que já foi conferido. */
export function dispensarLocal<T extends ItemAuto | ItemManual>(itens: T[], linhas: LinhaSalva[]): T[] {
  const semLocal = siteSemLocal(linhas);
  const locais = new Set<string>([
    ...ITENS_MANUAIS.filter((i) => i.grupo === "local").map((i) => i.id),
    ...Object.keys(ITENS_AUTO).filter(aceitaNaoSeAplica),
  ]);
  return itens.map((i) => {
    if (semLocal && locais.has(i.id)) return { ...i, estado: "na", detalhe: "Site sem atendimento local." };
    const dispensado = aceitaNaoSeAplica(i.id) && linhas.some((l) => l.item_key === i.id && l.status === "na");
    return dispensado ? { ...i, estado: "na", detalhe: "Não se aplica a este site." } : i;
  });
}
