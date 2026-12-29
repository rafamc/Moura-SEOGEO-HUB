/**
 * E-mail do relatório (só servidor). Mesmo visual "Noite" do vigia, em tabelas.
 * Bloco sem dado não entra: o cliente nunca lê um zero que ninguém mediu.
 */
import { HELP, type HelpKey } from "./help-content";
import type { Comparado, Mes, PaginaDoMes, Relatorio } from "./relatorio";
import { getAppUrl } from "./supabase/config";
import { DISPLAY, SANS, TABLE, enviarEmail, esc } from "./watch-email";

const num = (n: number) => n.toLocaleString("pt-BR");
const dia = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Quantos marcos cabem num período longo (ficam os mais recentes). */
const MAX_MARCOS = 8;

/** `base` = "em outubro" ou "no período anterior". */
function comparacao({ atual, anterior }: Comparado, base: string): string {
  if (anterior === null) return "";
  if (atual === anterior) return `Mesmo número que ${base}`;
  // Base zero ou muito pequena: porcentagem vira número sem sentido.
  if (anterior < 10) return `${base.charAt(0).toUpperCase()}${base.slice(1)}: ${num(anterior)}`;
  const pct = Math.round(Math.abs(atual / anterior - 1) * 100);
  return `${pct}% ${atual > anterior ? "a mais" : "a menos"} que ${base} (${num(anterior)})`;
}

const titulo = (t: string) =>
  `<div style="${SANS}font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#B9B3D1;padding-bottom:8px;">${t}</div>`;
const caixa = (conteudo: string) =>
  `<tr><td style="padding:0 28px 14px 28px;"><table ${TABLE} width="100%" bgcolor="#14112B" style="background-color:#14112B;border:1px solid #2A2547;border-radius:16px;"><tr><td style="padding:18px 22px;">${conteudo}</td></tr></table></td></tr>`;
/** Frase simples sempre visível: e-mail não tem balão de ajuda. */
const explica = (chave: HelpKey) =>
  `<div style="${SANS}font-size:12px;line-height:1.45;color:#B9B3D1;padding:2px 0 8px 0;">${esc(HELP[chave].text)}</div>`;
const linha = (texto: string, valor = "") =>
  `<table ${TABLE} width="100%"><tr><td style="${SANS}font-size:14px;line-height:1.45;color:#FBF7F1;padding:3px 0;word-break:break-all;">${esc(texto)}</td>${
    valor ? `<td align="right" style="${SANS}font-size:13px;color:#B9B3D1;white-space:nowrap;padding-left:12px;">${esc(valor)}</td>` : ""
  }</tr></table>`;

function blocoNumero(rotulo: string, chave: HelpKey, c: Comparado, base: string, detalhe = ""): string {
  const notas = [comparacao(c, base), detalhe].filter(Boolean);
  return caixa(
    `${titulo(rotulo)}${explica(chave)}<div style="${DISPLAY}font-size:34px;line-height:1.1;color:#FF8A65;">${num(c.atual)}</div>` +
      notas.map((n) => `<div style="${SANS}font-size:13px;color:#B9B3D1;padding-top:4px;">${esc(n)}</div>`).join("")
  );
}

const sinal = (n: number) => (n > 0 ? `+${num(n)}` : num(n));
const cliques = (n: number) => `${num(n)} ${n === 1 ? "clique" : "cliques"}`;

function listas(r: Relatorio): { nome: string; chave: HelpKey; itens: [string, string][] }[] {
  const p = r.paginas;
  const item = (x: PaginaDoMes): [string, string] => [x.caminho === "/" ? "Página inicial" : x.caminho, x.mudanca === undefined ? cliques(x.cliques) : `${sinal(x.mudanca)} ${Math.abs(x.mudanca) === 1 ? "clique" : "cliques"}`];
  const todas: { nome: string; chave: HelpKey; itens: [string, string][] }[] = [
    { nome: "Páginas novas no Google", chave: "relatorio.email-novas", itens: (p?.novas ?? []).map(item) },
    { nome: "Páginas que mais cresceram", chave: "relatorio.email-altas", itens: (p?.altas ?? []).map(item) },
    { nome: "Páginas que caíram", chave: "relatorio.email-quedas", itens: (p?.quedas ?? []).map(item) },
    { nome: r.periodo.mesUnico ? "O que foi feito no mês" : "O que foi feito no período", chave: "relatorio.email-feito", itens: r.marcos.slice(-MAX_MARCOS).map((m): [string, string] => [m.titulo, dia(m.data)]) },
  ];
  return todas.filter((l) => l.itens.length > 0);
}

function detalheContatos(r: Relatorio): string {
  const c = r.contatos!;
  return [
    c.whatsapp && `WhatsApp ${num(c.whatsapp)}`,
    c.formulario && `Formulários ${num(c.formulario)}`,
    c.outro && `Outros ${num(c.outro)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function buildRelatorioEmail(r: Relatorio, site: { name: string }): { subject: string; text: string; html: string } {
  const { periodo } = r;
  const quando = `${periodo.mesUnico ? "em" : "de"} ${periodo.rotulo}`;
  const datas = periodo.mesUnico ? `, de ${dia(periodo.inicio)} a ${dia(periodo.fim)}` : `, de ${periodo.rotulo}`;
  const rodape = `Números do Google Search Console e do Google Analytics${datas}.`;
  const blocos = [
    r.cliques && blocoNumero("Cliques vindos do Google", "relatorio.email-cliques", r.cliques, periodo.base),
    r.contatos && blocoNumero("Contatos pelo site", "relatorio.email-contatos", r.contatos, periodo.base, detalheContatos(r)),
    ...listas(r).map((l) => caixa(titulo(l.nome) + explica(l.chave) + l.itens.map(([t, v]) => linha(t, v)).join(""))),
  ].filter(Boolean);

  const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Moura Hub</title></head>
<body style="margin:0;padding:0;background-color:#14112B;">
<table ${TABLE} width="100%" bgcolor="#14112B" style="background-color:#14112B;"><tr><td align="center" style="padding:24px 12px;">
<table ${TABLE} width="600" bgcolor="#181430" style="width:100%;max-width:600px;background-color:#181430;border:1px solid #2A2547;border-radius:20px;">
<tr><td style="padding:28px 28px 18px 28px;">
<div style="${SANS}font-size:13px;color:#B9B3D1;">Moura Hub · ${esc(site.name)}</div>
<h1 style="margin:8px 0 0 0;${DISPLAY}font-size:26px;line-height:1.25;font-weight:500;color:#FBF7F1;">Seu site ${periodo.mesUnico ? "em" : "de"} <em style="font-family:Fraunces,Georgia,serif;font-weight:400;color:#FF8A65;">${periodo.rotulo}</em></h1>
</td></tr>
${blocos.join("\n")}
<tr><td style="padding:14px 28px 26px 28px;${SANS}font-size:12px;line-height:1.5;color:#B9B3D1;">${rodape}<br>Dúvidas? É só responder este e-mail.</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    `Seu site ${quando}: ${site.name}`,
    r.cliques && [`Cliques vindos do Google: ${num(r.cliques.atual)}`, HELP["relatorio.email-cliques"].text, comparacao(r.cliques, periodo.base)].filter(Boolean).join("\n"),
    r.contatos &&
      [`Contatos pelo site: ${num(r.contatos.atual)}`, HELP["relatorio.email-contatos"].text, comparacao(r.contatos, periodo.base), detalheContatos(r)].filter(Boolean).join("\n"),
    ...listas(r).map((l) => `${l.nome}\n${HELP[l.chave].text}\n${l.itens.map(([t, v]) => `- ${t} (${v})`).join("\n")}`),
    rodape,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { subject: `${site.name}: seu site ${quando}`, text, html };
}

/** Aviso para o admin (nunca para o cliente). */
export async function avisarRelatorioPronto(mes: Mes, sites: number): Promise<void> {
  const url = `${getAppUrl("https://hub.rafaelmoura.net")}/relatorio`;
  const frase = `Os relatórios de ${mes.nome} (${sites} ${sites === 1 ? "site" : "sites"}) estão prontos para você revisar. Nada foi enviado aos clientes.`;
  await enviarEmail({
    to: (process.env.SECURITY_ALERT_TO || "").trim(),
    subject: `Relatório de ${mes.nome}: revisar antes de enviar`,
    text: `${frase}\n\n${url}`,
    html: `<p style="${SANS}font-size:14px;">${esc(frase)}</p><p style="${SANS}font-size:14px;"><a href="${esc(url)}">Abrir o relatório</a></p>`,
  });
}
