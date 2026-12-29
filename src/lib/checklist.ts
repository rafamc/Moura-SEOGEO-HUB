import { compareVersions } from "./version-compare";

/**
 * Checklist (medição e contatos; entrega do WordPress): os itens e a regra de cada estado, sem banco e sem rede.
 * Regra da casa: sem dado = "não deu para conferir", nunca reprovado.
 */

/** Uma confirmação manual volta a ficar pendente depois deste prazo. */
export const VALIDADE_DIAS = 90;
export const CHAVE_MEDICAO_DESDE = "medicao_desde";

export type Estado = "ok" | "pendente" | "sem_dado" | "na";

/** Cada grupo é uma aba da tela. */
export const GRUPOS = { medicao: "Medição e contatos", entrega: "Entrega do WordPress" } as const;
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
