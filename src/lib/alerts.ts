/**
 * Regras dos alertas (sem banco e sem rede: recebe os números e devolve o veredito).
 * Princípio: falta de dado nunca é queda. Sem base, o alerta não abre nem fecha.
 */
import { contactKind } from "./contact-events";
import type { WatchEvent } from "./security-watch";

export type Regra = "queda" | "contato" | "conexao";

export const LIMITES = {
  /** Queda: 7 dias pelo menos 30% abaixo da média das 4 semanas anteriores. */
  quedaMinima: 0.3,
  cliquesPorSemana: 20,
  /** Contato parado: zero em 14 dias, tendo havido 4 ou mais nos 14 anteriores. */
  diasSemContato: 14,
  contatosAntes: 4,
  /** Dado mais velho que isto não serve para julgar. */
  horasDadoValido: 36,
} as const;

export interface Aberto {
  desde: string;
  /** Média semanal de cliques no dia em que a queda abriu. */
  base?: number;
}
export type Abertos = Partial<Record<Regra, Aberto>>;

export interface Leitura {
  estado: "alerta" | "ok" | "sem_base";
  texto: string;
}

export interface EntradaAlertas {
  /** null = site sem conta Google ligada. */
  conexao: { status: string; lastError: string | null; ga4LastOkAt: string | null; gscLastOkAt: string | null } | null;
  /** Primeiro dia do histórico do Search Console (AAAA-MM-DD). */
  primeiroDia: string | null;
  cliques: Array<{ data: string; cliques: number }>;
  eventos: Array<{ data: string; nome: string; total: number }>;
}

export interface Avaliacao {
  leituras: Record<Regra, Leitura>;
  abertos: Abertos;
  avisos: WatchEvent[];
}

const DIA = 86_400_000;
const somarDias = (dia: string, n: number) => new Date(Date.parse(`${dia}T00:00:00Z`) + n * DIA).toISOString().slice(0, 10);
const diaEmBrasilia = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
const emDia = (iso: string | null, agora: Date) =>
  !!iso && agora.getTime() - new Date(iso).getTime() <= LIMITES.horasDadoValido * 3600_000;
const semBase = (texto: string): Leitura => ({ estado: "sem_base", texto });
const n = (v: number) => Math.round(v).toLocaleString("pt-BR");

/**
 * Quando a queda é dada como encerrada? `variacao` compara os últimos 7 dias com a base
 * congelada na abertura (-0.2 = ainda 20% abaixo).
 * TODO (Rafael): ajuste se quiser. Perto de -0.30 avisa "resolvido" mais cedo, mas pode
 * abrir e fechar toda semana; perto de 0 só fecha quando voltar ao normal.
 */
function quedaAcabou(variacao: number): boolean {
  return variacao > -0.15;
}

function avaliarQueda(e: EntradaAlertas, aberto: Aberto | undefined, agora: Date): { leitura: Leitura; aberto?: Aberto } {
  const sync = e.conexao?.gscLastOkAt ?? null;
  if (!emDia(sync, agora)) return { leitura: semBase("Cliques sem atualização recente"), aberto };
  const diaSync = diaEmBrasilia(new Date(sync!));
  // O Search Console atrasa 2 a 3 dias; dia sem linha depois disso vale zero.
  const ultimo = e.cliques.reduce((m, c) => (c.data > m ? c.data : m), "");
  const fim = ultimo >= somarDias(diaSync, -4) ? ultimo : somarDias(diaSync, -3);
  if (!e.primeiroDia || e.primeiroDia > somarDias(fim, -34)) {
    return { leitura: semBase("Menos de 5 semanas de histórico"), aberto };
  }
  const soma = (de: number, ate: number) => {
    const inicio = somarDias(fim, de);
    const final = somarDias(fim, ate);
    return e.cliques.filter((c) => c.data >= inicio && c.data <= final).reduce((s, c) => s + c.cliques, 0);
  };
  const semana = soma(-6, 0);
  const base = aberto?.base ?? soma(-34, -7) / 4;
  if (!aberto && base < LIMITES.cliquesPorSemana) {
    return { leitura: semBase(`Pouco volume: ${n(base)} cliques por semana (mínimo ${LIMITES.cliquesPorSemana})`) };
  }
  const variacao = (semana - base) / base;
  const texto = `${n(semana)} cliques em 7 dias, média de ${n(base)}`;
  const emQueda = aberto ? !quedaAcabou(variacao) : variacao <= -LIMITES.quedaMinima;
  if (!emQueda) return { leitura: { estado: "ok", texto } };
  return { leitura: { estado: "alerta", texto }, aberto: aberto ?? { desde: agora.toISOString(), base } };
}

function avaliarContato(e: EntradaAlertas, aberto: Aberto | undefined, agora: Date): { leitura: Leitura; aberto?: Aberto } {
  if (!emDia(e.conexao?.ga4LastOkAt ?? null, agora)) {
    return { leitura: semBase("Contatos sem atualização recente"), aberto };
  }
  const hoje = diaEmBrasilia(new Date(e.conexao!.ga4LastOkAt!));
  const corte = somarDias(hoje, -(LIMITES.diasSemContato - 1));
  const inicio = somarDias(corte, -LIMITES.diasSemContato);
  const contatos = e.eventos.filter((ev) => contactKind(ev.nome) !== "outro");
  const soma = (lista: typeof contatos) => lista.reduce((s, ev) => s + ev.total, 0);
  const recentes = soma(contatos.filter((ev) => ev.data >= corte));
  const antes = soma(contatos.filter((ev) => ev.data >= inicio && ev.data < corte));
  if (recentes > 0) return { leitura: { estado: "ok", texto: `${n(recentes)} ${recentes === 1 ? "contato" : "contatos"} em 14 dias` } };
  if (!aberto && antes < LIMITES.contatosAntes) {
    return { leitura: semBase(`Poucos contatos para comparar (${n(antes)} nos 14 dias anteriores)`) };
  }
  return {
    leitura: { estado: "alerta", texto: "Nenhum WhatsApp ou formulário em 14 dias" },
    aberto: aberto ?? { desde: agora.toISOString() },
  };
}

function avaliarConexao(e: EntradaAlertas, aberto: Aberto | undefined, agora: Date): { leitura: Leitura; aberto?: Aberto } {
  const c = e.conexao;
  if (!c) return { leitura: semBase("Site sem conta Google ligada") };
  const recusada = c.status === "revoked" || (c.status === "error" && /invalid_grant|expired|revoked/i.test(c.lastError ?? ""));
  if (recusada) {
    return {
      leitura: { estado: "alerta", texto: "O Google recusou o acesso: reconecte" },
      aberto: aberto ?? { desde: agora.toISOString() },
    };
  }
  // Erro de rede ou de configuração não prova nada: fica como estava.
  if (c.status !== "connected") return { leitura: semBase("Não consegui conferir a conexão"), aberto };
  return { leitura: { estado: "ok", texto: "Conectado" } };
}

const AVISOS: Record<Regra, { abre: WatchEvent["kind"]; fecha: string }> = {
  queda: { abre: "queda", fecha: "Os cliques do Google se recuperaram" },
  contato: { abre: "contato", fecha: "Os contatos voltaram" },
  conexao: { abre: "conexao", fecha: "A conexão com o Google voltou" },
};

export function avaliar(entrada: EntradaAlertas, antes: Abertos, agora = new Date()): Avaliacao {
  const resultado = {
    queda: avaliarQueda(entrada, antes.queda, agora),
    contato: avaliarContato(entrada, antes.contato, agora),
    conexao: avaliarConexao(entrada, antes.conexao, agora),
  };
  const leituras = {} as Record<Regra, Leitura>;
  const abertos: Abertos = {};
  const avisos: WatchEvent[] = [];
  const at = agora.toISOString();
  for (const regra of Object.keys(resultado) as Regra[]) {
    const r = resultado[regra];
    leituras[regra] = r.leitura;
    if (r.aberto) abertos[regra] = r.aberto;
    if (r.aberto && !antes[regra]) avisos.push({ kind: AVISOS[regra].abre, title: r.leitura.texto, severity: null, at });
    // Só conta como resolvido com prova: desconectar de propósito fecha em silêncio.
    if (!r.aberto && antes[regra] && r.leitura.estado === "ok") {
      avisos.push({ kind: "resolvido", title: AVISOS[regra].fecha, severity: null, at });
    }
  }
  return { leituras, abertos, avisos };
}
