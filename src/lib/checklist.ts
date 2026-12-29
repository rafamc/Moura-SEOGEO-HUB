/**
 * Checklist de medição e contatos: os itens e a regra de cada estado, sem banco e sem rede.
 * Regra da casa: sem dado = "não deu para conferir", nunca reprovado.
 */

/** Uma confirmação manual volta a ficar pendente depois deste prazo. */
export const VALIDADE_DIAS = 90;
export const CHAVE_MEDICAO_DESDE = "medicao_desde";

export type Estado = "ok" | "pendente" | "sem_dado" | "na";

export const ITENS_MANUAIS = [
  { id: "teste_formulario", rotulo: "Formulário de teste chegou no e-mail", help: "checklist.formularioTeste" },
  { id: "whatsapp_numero", rotulo: "Botão do WhatsApp abre o número certo no celular", help: "checklist.whatsappNumero" },
  { id: "eventos_chave", rotulo: "Contatos marcados como evento-chave no GA4", help: "checklist.eventosChave" },
  { id: "retencao_14m", rotulo: "Retenção do GA4 em 14 meses", help: "checklist.retencao" },
  { id: "cookies", rotulo: "Aviso de cookies não impede a medição", help: "checklist.cookies" },
  { id: "acesso_proprio", rotulo: "Meu próprio acesso e robôs filtrados", help: "checklist.acessoProprio" },
] as const;

export const ITENS_AUTO = {
  tag_home: { rotulo: "Tag do Google na página inicial", help: "checklist.tagHome" },
  ga4_visitas: { rotulo: "GA4 conectado e com visitas em 7 dias", help: "checklist.ga4Visitas" },
  whatsapp_30d: { rotulo: "Clique no WhatsApp registrado em 30 dias", help: "checklist.whatsapp30d" },
  formulario_30d: { rotulo: "Envio de formulário registrado em 30 dias", help: "checklist.formulario30d" },
  gsc: { rotulo: "Search Console conectado e atualizado", help: "checklist.gsc" },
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
