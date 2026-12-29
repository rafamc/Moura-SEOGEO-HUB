/**
 * E-mail do vigia diário (só servidor). Analogia WP: é o wp_mail() com o SMTP configurado.
 * Vai em duas versões: HTML (visual "Noite", em tabelas, que é o que Gmail e Outlook entendem)
 * e texto simples, para programas que não mostram HTML.
 */
import nodemailer from "nodemailer";
import { getAppUrl } from "./supabase/config";
import type { SiteReport, WatchEvent, WatchEventKind } from "./security-watch";

const KIND_LABEL: Record<WatchEventKind, string> = {
  caiu: "Fora do ar",
  novo: "Novo",
  voltou: "Voltou",
  no_ar: "No ar de novo",
  resolvido: "Resolvido",
  queda: "Queda de cliques",
  contato: "Contato parado",
  conexao: "Conexão caída",
  conector: "Conector parado",
};
const KIND_ORDER: WatchEventKind[] = ["caiu", "conexao", "queda", "contato", "novo", "voltou", "conector", "no_ar", "resolvido"];
const SEVERITY_LABEL = { critico: "crítico", alto: "alto", medio: "médio", baixo: "baixo" } as const;

const ALERT_KINDS: WatchEventKind[] = ["queda", "contato", "conexao"];
const isAlert = (e: WatchEvent) => ALERT_KINDS.includes(e.kind);
const isProblem = (e: WatchEvent) => e.kind === "caiu" || e.kind === "novo" || e.kind === "voltou" || e.kind === "conector" || isAlert(e);
const cleanDomain = (d: string) => d.replace(/^https?:\/\//i, "").replace(/\/$/, "");
/** Títulos e nomes vêm do banco: escapar sempre, como o esc_html() do WordPress. */
export const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const sortEvents = (events: WatchEvent[]) =>
  [...events].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));

export const SANS = "font-family:Onest,Arial,sans-serif;";
export const DISPLAY = "font-family:'Funnel Display',Arial,sans-serif;";
export const TABLE = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';

/**
 * O Gmail transforma domínio solto em link azul. Se o link já vem pronto, ele respeita a cor.
 */
const domainLink = (domain: string, label: string, color: string) =>
  `<a href="https://${esc(cleanDomain(domain))}" style="color:${color};text-decoration:none;">${esc(label)}</a>`;
const looksLikeDomain = (v: string) => /^[^\s]+\.[a-z]{2,}$/i.test(v.trim());

function eventRow(e: WatchEvent, last: boolean): string {
  const problem = isProblem(e);
  const colors = problem
    ? "background-color:#2E2434;border:1px solid #6E5248;color:#F2B07B;"
    : "background-color:#212246;border:1px solid #4A517D;color:#A9B8F5;";
  const severity =
    problem && e.kind !== "caiu" && e.severity
      ? `<span style="${SANS}font-size:12px;color:#F2B07B;">&nbsp;&nbsp;${SEVERITY_LABEL[e.severity]}</span>`
      : "";
  return `<tr><td style="padding:16px 24px;${last ? "" : "border-bottom:1px solid #221E3D;"}">
<div style="padding-bottom:8px;"><span style="display:inline-block;${colors}border-radius:999px;padding:3px 10px;${SANS}font-size:12px;">${KIND_LABEL[e.kind]}</span>${severity}</div>
<div style="${SANS}font-size:14px;line-height:1.45;color:#FBF7F1;">${esc(cleanTitle(e.title))}</div>
</td></tr>`;
}

function siteBlock(r: SiteReport): string {
  const events = sortEvents(r.events);
  return `<tr><td style="padding:0 28px 18px 28px;">
<table ${TABLE} width="100%" bgcolor="#14112B" style="background-color:#14112B;border:1px solid #2A2547;border-radius:16px;">
<tr><td style="padding:20px 24px 14px 24px;border-bottom:1px solid #2A2547;">
<div style="${DISPLAY}font-size:16px;color:#FBF7F1;">${looksLikeDomain(r.siteName) ? domainLink(r.domain, r.siteName, "#FBF7F1") : esc(r.siteName)}</div>
<div style="${SANS}font-size:13px;color:#B9B3D1;padding-top:2px;">${domainLink(r.domain, cleanDomain(r.domain), "#B9B3D1")}</div>
</td></tr>
${events.map((e, i) => eventRow(e, i === events.length - 1)).join("\n")}
</table></td></tr>`;
}

function buildHtml(reports: SiteReport[], appUrl: string, now: Date): string {
  const date = now.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const hasProblem = reports.some((r) => r.events.some(isProblem));
  const hasAlert = reports.some((r) => r.events.some(isAlert));
  const plural = reports.length > 1 ? "nos seus sites" : "no site";
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Moura Hub</title></head>
<body style="margin:0;padding:0;background-color:#14112B;">
<table ${TABLE} width="100%" bgcolor="#14112B" style="background-color:#14112B;"><tr><td align="center" style="padding:32px 12px;">
<table ${TABLE} width="600" bgcolor="#181430" style="width:100%;max-width:600px;background-color:#181430;border:1px solid #2A2547;border-radius:20px;">
<tr><td style="padding:28px 28px 20px 28px;border-bottom:1px solid #2A2547;"><table ${TABLE} width="100%"><tr>
<td align="left" style="${DISPLAY}font-size:18px;color:#FBF7F1;">Moura Hub</td>
<td align="right" style="${SANS}font-size:13px;color:#B9B3D1;">${date}</td>
</tr></table></td></tr>
<tr><td style="padding:28px 28px 24px 28px;"><h1 style="margin:0;${DISPLAY}font-size:26px;line-height:1.25;font-weight:500;color:#FBF7F1;">O que <em style="font-family:Fraunces,Georgia,serif;font-weight:400;color:#FF8A65;">mudou</em> ${plural}</h1></td></tr>
${reports.map(siteBlock).join("\n")}
<tr><td style="padding:8px 28px 28px 28px;"><table ${TABLE}><tr><td bgcolor="#FF8A65" style="background-color:#FF8A65;border-radius:999px;">
<a href="${esc(appUrl)}${hasAlert ? "/alertas" : "/seguranca"}" style="display:inline-block;padding:13px 26px;${SANS}font-size:14px;color:#14112B;text-decoration:none;">${hasAlert ? "Ver os alertas" : hasProblem ? "Ver como corrigir" : "Abrir a Segurança"}</a>
</td></tr></table></td></tr>
<tr><td style="padding:20px 28px 28px 28px;border-top:1px solid #2A2547;${SANS}font-size:12px;line-height:1.5;color:#B9B3D1;">Esta é uma verificação básica. Não encontrar falha conhecida não é garantia de site seguro.</td></tr>
</table></td></tr></table></body></html>`;
}

const cleanTitle = (t: string) => {
  const clean = t.replace(/^Verificação básica:\s*/i, "");
  // "http://..." e nomes de arquivo ficam como estão; frase comum começa em maiúscula.
  return /^[\p{L}]+(\s|$)/u.test(clean) ? clean.charAt(0).toUpperCase() + clean.slice(1) : clean;
};

export function buildReportEmail(reports: SiteReport[], appUrl: string, now = new Date()): { subject: string; text: string; html: string } {
  const all = reports.flatMap((r) => r.events);
  const problems = all.filter(isProblem).length;
  const where = reports.length === 1 ? reports[0].siteName : `${reports.length} sites`;
  const downSites = reports.filter((r) => r.events.some((e) => e.kind === "caiu"));
  const prefix = all.some(isAlert) ? "Alertas" : "Segurança";
  const subject =
    downSites.length > 0
      ? downSites.length === 1
        ? `Site fora do ar: ${downSites[0].siteName}`
        : `${downSites.length} sites fora do ar`
      : problems > 0
        ? `${prefix}: ${problems} ${problems === 1 ? "ponto" : "pontos"} de atenção em ${where}`
        : `${prefix}: boas notícias em ${where}`;

  const when = (iso: string) =>
    new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

  const blocks = reports.map((r) => {
    const lines = sortEvents(r.events).map((e) => {
      const severity = e.severity && isProblem(e) && e.kind !== "caiu" ? ` (${SEVERITY_LABEL[e.severity]})` : "";
      return `- ${KIND_LABEL[e.kind]}${severity}: ${cleanTitle(e.title)} [${when(e.at)}]`;
    });
    return `${r.siteName} (${cleanDomain(r.domain)})\n${lines.join("\n")}`;
  });

  const text = [
    "O que mudou desde o último aviso:",
    ...blocks,
    `Ver detalhes: ${appUrl}${all.some(isAlert) ? "/alertas" : "/seguranca"}`,
    "Esta é uma verificação básica. Não encontrar falha conhecida não é garantia de site seguro.",
  ].join("\n\n");
  return { subject, text, html: buildHtml(reports, appUrl, now) };
}

/** Nomes das variáveis que faltam (nunca os valores). */
export function missingEmailEnv(): string[] {
  return ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "SECURITY_ALERT_TO"].filter((k) => !(process.env[k] || "").trim());
}

/** O wp_mail() do Hub: um transporte só, usado pelo vigia e pelo relatório mensal. */
export async function enviarEmail(msg: { to: string | string[]; subject: string; text: string; html: string }): Promise<void> {
  const missing = missingEmailEnv();
  if (missing.length > 0) throw new Error(`Faltam variáveis de ambiente: ${missing.join(", ")}`);
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER!.trim();
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST!.trim(),
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user, pass: process.env.SMTP_PASS! },
    connectionTimeout: 15_000,
    socketTimeout: 20_000,
  });
  await transport.sendMail({ from: { name: "Moura Hub", address: user }, ...msg });
}

export async function sendWatchEmail(reports: SiteReport[]): Promise<void> {
  const email = buildReportEmail(reports, getAppUrl("https://hub.rafaelmoura.net"));
  await enviarEmail({ to: (process.env.SECURITY_ALERT_TO || "").trim(), ...email });
}
