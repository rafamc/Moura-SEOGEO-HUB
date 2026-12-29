"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, ExternalLink, RefreshCw, ShieldCheck } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import { WatchCard } from "@/components/WatchCard";
import { ConnectorCard } from "@/components/ConnectorCard";
import { PluginAlerts, PluginCounts } from "@/components/PluginSection";
import type { PluginSummary } from "@/lib/connector-status";
import type { AuditFindingRecord, FindingSeverity, SiteRecord } from "@/lib/types";
import { getFixGuides } from "@/lib/security-fixes";
import {
  platformLabel,
  SECURITY_HELP_BY_RULE,
  SECURITY_OTHER_SECTION,
  SECURITY_SECTIONS,
  isSecurityFinding,
  ruleAppliesTo,
  type PlatformInfo,
  type SecuritySection,
} from "@/lib/security-areas";

interface AuditResponse {
  site: SiteRecord;
  findings: AuditFindingRecord[];
}

const SEVERITY_STYLES: Record<FindingSeverity, string> = {
  critico: "bg-accent text-on-accent border border-accent",
  alto: "border border-warning text-warning bg-transparent",
  medio: "bg-outline text-on-surface border border-outline",
  baixo: "glass-tile text-sec",
};
const SEVERITY_LABEL: Record<FindingSeverity, string> = {
  critico: "Crítico",
  alto: "Alto",
  medio: "Médio",
  baixo: "Baixo",
};

interface SectionGroup {
  section: SecuritySection;
  items: AuditFindingRecord[];
  notApplicable: boolean;
  /** Seção de plugins com lista recebida: mostra a contagem mesmo sem alertas. */
  showCounts: boolean;
}

/** Parte da resposta de /api/seguranca/run sobre plugins. null = a comparação falhou. */
interface PluginRun {
  receivedAt: string | null;
  found: number;
  failed: number;
}

function pluginMessage(run: PluginRun | null): string {
  if (!run) return " Plugins e temas: a comparação falhou, tente de novo.";
  if (!run.receivedAt) return "";
  const missing = run.failed > 0 ? ` ${run.failed} não puderam ser comparados agora.` : "";
  return ` Plugins e temas: ${run.found} com falha conhecida.${missing}`;
}

export default function SegurancaPage() {
  const { activeSiteId, role } = useAppContext();
  const isAdmin = role === "admin";
  const [data, setData] = useState<AuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"open" | "resolvida" | "all">("open");
  const [reverifyingId, setReverifyingId] = useState<string | null>(null);
  const [reverifyMsg, setReverifyMsg] = useState<Record<string, string>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [refreshMsg, setRefreshMsg] = useState<string | null>(null);
  const [platform, setPlatform] = useState<PlatformInfo | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [plugins, setPlugins] = useState<PluginSummary | null>(null);

  const load = useCallback(async () => {
    if (!activeSiteId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/audit?siteId=${activeSiteId}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Erro ao carregar achados.");
      setData((await res.json()) as AuditResponse);
    } finally {
      setLoading(false);
    }
  }, [activeSiteId]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadPlugins = useCallback(async () => {
    if (!activeSiteId || !isAdmin) return null;
    const res = await fetch(`/api/conector/resumo?siteId=${activeSiteId}`, { cache: "no-store" }).catch(() => null);
    return res?.ok ? ((await res.json()) as { summary: PluginSummary | null }).summary : null;
  }, [activeSiteId, isAdmin]);

  useEffect(() => {
    let cancelled = false;
    setPlugins(null);
    void loadPlugins().then((s) => {
      if (!cancelled) setPlugins(s);
    });
    return () => {
      cancelled = true;
    };
  }, [loadPlugins]);

  // Trocou de site: some a mensagem da verificação do site anterior.
  useEffect(() => {
    setRefreshMsg(null);
    setReverifyMsg({});
  }, [activeSiteId]);

  // Selo "Detectado": descoberto ao abrir a tela (nada é salvo no banco). null = ainda detectando.
  useEffect(() => {
    if (!activeSiteId) return;
    let cancelled = false;
    setPlatform(null);
    setUnreachable(false);
    fetch(`/api/seguranca/plataforma?siteId=${activeSiteId}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<PlatformInfo & { unreachable?: boolean }>) : null))
      .then((p) => {
        if (cancelled) return;
        setPlatform(p ?? { platforms: ["desconhecido"], subtype: null });
        setUnreachable(Boolean(p?.unreachable));
      })
      .catch(() => {
        if (!cancelled) setPlatform({ platforms: ["desconhecido"], subtype: null });
      });
    return () => {
      cancelled = true;
    };
  }, [activeSiteId]);

  async function refresh() {
    if (!isAdmin) return;
    setRefreshing(true);
    setRefreshMsg(null);
    try {
      const res = await fetch("/api/seguranca/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: activeSiteId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha ao verificar.");
      setUnreachable(Boolean(json.unreachable));
      setPlugins(await loadPlugins());
      const pluginNote = pluginMessage(json.plugins as PluginRun | null);
      if (json.unreachable && json.certInvalid) {
        setRefreshMsg(
          `O certificado HTTPS está vencido ou inválido e impede a leitura do site. O alerta foi registrado.${pluginNote}`
        );
        await load();
        return;
      }
      if (json.unreachable) {
        setRefreshMsg(`Site inacessível: verificação incompleta, tente de novo. Nenhum alerta do site mudou.${pluginNote}`);
        await load();
        return;
      }
      setRefreshMsg(
        `Verificado: ${json.found} alerta(s) encontrado(s), ${json.autoResolved} resolvido(s), ${json.reopened} reaberto(s).${pluginNote}`
      );
      if (json.platform) setPlatform(json.platform as PlatformInfo);
      await load();
    } catch (err) {
      setRefreshMsg(err instanceof Error ? err.message : "Falha ao verificar.");
    } finally {
      setRefreshing(false);
    }
  }

  async function reverify(id: string) {
    if (!isAdmin) return;
    setReverifyingId(id);
    try {
      const res = await fetch("/api/audit/reverify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await res.json();
      setReverifyMsg((m) => ({ ...m, [id]: res.ok ? json.message : json.error || "Falha ao reverificar." }));
      if (res.ok) await load();
    } catch {
      setReverifyMsg((m) => ({ ...m, [id]: "Falha ao reverificar." }));
    } finally {
      setReverifyingId(null);
    }
  }

  const security = useMemo(() => (data ? data.findings.filter(isSecurityFinding) : []), [data]);
  const openCount = security.filter((f) => f.status !== "resolvida").length;
  const resolvedCount = security.filter((f) => f.status === "resolvida").length;

  const visible = security.filter((f) =>
    filter === "all" ? true : filter === "resolvida" ? f.status === "resolvida" : f.status !== "resolvida"
  );

  // Agrupa por seção; regra sem seção cai em "Outras checagens".
  // Seção sem nenhuma regra aplicável à plataforma detectada e sem alertas = "Não se aplica a este site".
  const grouped = useMemo(() => {
    const list: SectionGroup[] = [];
    const later: SectionGroup[] = [];
    const known = new Set(SECURITY_SECTIONS.flatMap((s) => s.ruleKeys));
    for (const section of SECURITY_SECTIONS) {
      const items = visible.filter((f) => f.vertical_rule_key && section.ruleKeys.includes(f.vertical_rule_key));
      const hasList = section.id === "plugins" && plugins !== null;
      const notApplicable =
        !hasList &&
        platform !== null && !section.ruleKeys.some((k) => ruleAppliesTo(k, platform.platforms));
      const showCounts = hasList && filter !== "resolvida";
      const group = { section, items, notApplicable, showCounts };
      // Site que não é WordPress não precisa abrir com uma seção que não se aplica.
      if (section.id === "plugins" && notApplicable) later.push(group);
      else list.push(group);
    }
    list.push(...later, {
      section: SECURITY_OTHER_SECTION,
      items: visible.filter((f) => !f.vertical_rule_key || !known.has(f.vertical_rule_key)),
      notApplicable: false,
      showCounts: false,
    });
    return list.filter((g) => g.items.length > 0 || g.notApplicable || g.showCounts);
  }, [visible, platform, plugins, filter]);
  const showConnector = isAdmin && (plugins !== null || Boolean(platform?.platforms.includes("wordpress")));

  if (loading && !data) return <div className="p-8 text-[14px] text-sec">Carregando verificação de segurança...</div>;
  if (!data) return null;

  const severityBadge = (f: AuditFindingRecord) => (
    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${SEVERITY_STYLES[f.severity]}`}>
      {SEVERITY_LABEL[f.severity]}
    </span>
  );

  const pill = (active: boolean) =>
    `px-3.5 py-1 rounded-full text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 ${
      active
        ? "bg-primary border border-white/20 text-on-surface"
        : "bg-surface-deep border border-white/[.08] text-sec hover:text-on-surface"
    }`;

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="rf-label text-on-surface-variant mb-2">Segurança · {data.site.slug}</p>
          <h1 className="rf-display text-on-surface mb-2">Verificação básica de <em className="accent-word">segurança</em></h1>
          <p className="text-[14px] text-sec max-w-[640px]">
            O Hub olha o site de fora, como um visitante, e avisa o que está fora do padrão. Com o Moura Conector, também
            confere as versões dos plugins.
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void refresh()}
                className="btn-amber h-10 px-5 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                <span>{refreshing ? "Verificando..." : "Atualizar verificação"}</span>
              </button>
              <HelpTooltip helpKey="seguranca.atualizar" align="right" />
            </div>
            {refreshMsg && <p className="text-[12px] text-sec max-w-[360px] md:text-right">{refreshMsg}</p>}
          </div>
        )}
      </section>

      <div className="rounded-xl border border-accent/50 bg-accent/10 p-4 flex items-start gap-3 text-[13px] text-accent-text-hover leading-relaxed">
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
        <p>
          <strong className="font-medium">Verificação básica, não garantia.</strong> Esta tela nunca significa
          &ldquo;site seguro&rdquo;: só mostra o que estas checagens simples encontraram.
          <HelpTooltip helpKey="auditoria.seguranca-basica" align="left" />
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[13px] text-sec">
        {unreachable ? (
          <>
            <span className="px-3 py-1 rounded-full border border-accent/50 bg-accent/10 text-accent-text-hover inline-flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5" />
              <strong className="font-medium">Site inacessível: verificação incompleta, tente de novo</strong>
            </span>
            <HelpTooltip helpKey="seguranca.inacessivel" align="left" />
          </>
        ) : (
          <>
            <span className="px-3 py-1 rounded-full glass-tile text-on-surface inline-flex items-center gap-1.5">
              <span className="text-sec">Detectado:</span>
              <strong className="font-medium">
                {platform === null ? "verificando..." : platformLabel(platform)}
              </strong>
            </span>
            <HelpTooltip helpKey="seguranca.plataforma" align="left" />
          </>
        )}
      </div>

      <section className={`grid grid-cols-2 gap-4 ${showConnector ? "lg:grid-cols-6" : isAdmin ? "lg:grid-cols-4" : "max-w-[480px]"}`}>
        {isAdmin && <WatchCard siteId={data.site.id} />}
        {showConnector && <ConnectorCard siteId={data.site.id} />}
        <div className="glass-tile rounded-xl p-4">
          <div className="flex items-center gap-1.5 text-[12px] text-sec">
            <span>Abertos</span>
            <HelpTooltip helpKey="seguranca.abertos" align="left" />
          </div>
          <p className="rf-kpi text-on-surface mt-1">{openCount}</p>
        </div>
        <div className="glass-tile rounded-xl p-4">
          <div className="flex items-center gap-1.5 text-[12px] text-sec">
            <span>Resolvidos</span>
            <HelpTooltip helpKey="seguranca.resolvidos" align="left" />
          </div>
          <p className="rf-kpi text-on-surface mt-1">{resolvedCount}</p>
        </div>
      </section>

      <section className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "open", label: "Abertos" },
              { id: "resolvida", label: "Resolvidos" },
              { id: "all", label: "Todos" },
            ] as const
          ).map((t) => (
            <button key={t.id} type="button" onClick={() => setFilter(t.id)} className={pill(filter === t.id)}>
              {t.label}
            </button>
          ))}
          <HelpTooltip helpKey="seguranca.secoes" align="left" />
        </div>

        {unreachable ? (
          <p className="py-4 text-center text-[14px] text-sec">
            Não foi possível ler o site agora. Os alertas abaixo (se houver) são da última verificação completa; não
            significa que está tudo certo.
          </p>
        ) : null}
        {security.length === 0 ? (
          <p className="py-4 text-center text-[14px] text-sec">
            Nenhuma verificação registrada ainda. Use o botão Atualizar verificação para gerar os alertas.
          </p>
        ) : visible.length === 0 ? (
          <p className="py-4 text-center text-[14px] text-sec">Nenhum alerta neste filtro.</p>
        ) : null}
        {grouped.map(({ section, items, notApplicable, showCounts }) =>
          items.length === 0 && !showCounts ? (
            <div key={section.id} className="glass-tile rounded-2xl p-5 flex flex-col gap-1 opacity-70">
              <h2 className="flex items-center gap-2 text-[16px] heading-tight text-on-surface">
                <ShieldCheck className="h-4 w-4 text-on-surface-variant" />
                <span>{section.label}</span>
                <span className="px-2.5 py-0.5 rounded-full glass-tile text-sec text-[11px] font-medium">
                  Não se aplica a este site
                </span>
                <HelpTooltip helpKey="seguranca.nao-se-aplica" align="left" />
              </h2>
              <p className="text-[13px] text-sec">{section.description}</p>
            </div>
          ) : (
            <div key={section.id} className="glass-tile rounded-2xl p-5 flex flex-col gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-[16px] heading-tight text-on-surface">
                  <ShieldCheck className="h-4 w-4 text-accent-text" />
                  <span>{section.label}</span>
                  {notApplicable && (
                    <span className="px-2.5 py-0.5 rounded-full glass-tile text-sec text-[11px] font-medium">
                      Não se aplica a este site
                    </span>
                  )}
                </h2>
                <p className="text-[13px] text-sec mt-1">{section.description}</p>
              </div>
              {section.id === "plugins" ? (
                <>
                  {items.length > 0 && <PluginAlerts items={items} severity={severityBadge} />}
                  {showCounts && plugins && <PluginCounts summary={plugins} />}
                </>
              ) : (
                <ul className="divide-y divide-white/[.08]">
                  {items.map((f) => (
                    <li key={f.id} className="py-4 first:pt-0 last:pb-0 flex flex-col gap-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {severityBadge(f)}
                        {f.vertical_rule_key && SECURITY_HELP_BY_RULE[f.vertical_rule_key] && (
                          <HelpTooltip helpKey={SECURITY_HELP_BY_RULE[f.vertical_rule_key]} align="left" />
                        )}
                        {f.status === "resolvida" ? (
                          <span className="px-2.5 py-0.5 rounded-full glass-tile text-on-surface text-[11px] font-medium inline-flex items-center gap-1.5">
                            <Check className="h-3 w-3 text-outline" />
                            <span>Resolvido</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-primary text-on-surface text-[11px] font-medium">
                            {f.status === "em_correcao" ? "Em correção" : "Aberto"}
                          </span>
                        )}
                      </div>
                      <h3 className="text-[15px] text-on-surface">{f.title.replace(/^Verificação básica:\s*/, "")}</h3>
                      <a
                        href={`${data.site.domain.replace(/\/$/, "")}${f.url}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono-code text-[12px] text-on-surface-variant hover:text-accent-text hover:underline break-all"
                      >
                        <span>{f.url}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                      <p className="text-[13px] text-sec leading-relaxed">{f.details}</p>
                      {f.recommendation && (
                        <div className="rounded-xl bg-surface-deep border border-white/[.08] p-3 text-[13px] text-sec leading-relaxed">
                          <strong className="font-medium text-on-surface">Ação recomendada:</strong> {f.recommendation}
                        </div>
                      )}
                      {f.status !== "resolvida" && platform !== null && f.vertical_rule_key && (() => {
                        const guides = getFixGuides(f.vertical_rule_key, platform.platforms);
                        if (guides.length === 0) return null;
                        return (
                          <details className="rounded-xl bg-surface-deep border border-white/[.08] p-3 text-[13px] text-sec group">
                            <summary className="cursor-pointer text-on-surface font-medium inline-flex items-center gap-2 select-none">
                              <span>Como corrigir</span>
                              <HelpTooltip helpKey="seguranca.como-corrigir" align="left" />
                            </summary>
                            <div className="mt-3 flex flex-col gap-4">
                              {guides.map((g) => (
                                <div key={g.id} className="flex flex-col gap-2">
                                  <p className="text-accent-text text-[12px] font-medium">{g.title}</p>
                                  <ol className="list-decimal pl-5 flex flex-col gap-1 leading-relaxed">
                                    {g.steps.map((s, i) => (
                                      <li key={i}>{s}</li>
                                    ))}
                                  </ol>
                                  {g.code && (
                                    <pre className="font-mono-code text-[12px] text-on-surface bg-black/30 rounded-lg p-3 overflow-x-auto whitespace-pre">
                                      {g.code}
                                    </pre>
                                  )}
                                </div>
                              ))}
                            </div>
                          </details>
                        );
                      })()}
                      {isAdmin && f.source === "live_audit" && (
                        <div className="flex flex-wrap items-center gap-2 text-[12px]">
                          <button
                            type="button"
                            disabled={reverifyingId === f.id}
                            onClick={() => void reverify(f.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/[.12] text-on-surface hover:border-accent-text cursor-pointer disabled:opacity-50"
                          >
                            <span>{reverifyingId === f.id ? "Testando..." : "Reverificar"}</span>
                          </button>
                          <HelpTooltip helpKey="auditoria.reverificar" align="left" />
                          {reverifyMsg[f.id] && <span className="text-sec">{reverifyMsg[f.id]}</span>}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        )}
      </section>
    </div>
  );
}
