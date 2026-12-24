"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, ArrowDown, ArrowDownRight, ArrowUp, ArrowUpDown, Stethoscope, ArrowUpRight, ExternalLink, RefreshCw, Search } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import type { ServiceItemRecord, ServicoCheck, ServicosResponse } from "@/lib/types";

const STATUS_LABEL: Record<string, string> = {
  published: "Publicado",
  draft: "Rascunho",
  pending: "Pendente",
  future: "Agendado",
  private: "Privado",
};

const nf = new Intl.NumberFormat("pt-BR");

/** Nomes amigáveis dos post types conhecidos; o resto cai no próprio slug com inicial maiúscula. */
const TYPE_LABEL: Record<string, string> = {
  servicos: "Serviços",
  servico: "Serviços",
  page: "Páginas",
  acreditacao: "Acreditações",
};
/** Quem vem primeiro nas abas (o resto segue em ordem alfabética). */
const TYPE_ORDER = ["servicos", "servico", "page"];

function typeLabel(slug: string): string {
  return TYPE_LABEL[slug] ?? slug.charAt(0).toUpperCase() + slug.slice(1).replace(/[_-]/g, " ");
}

const VERDICT_LABEL: Record<ServicoCheck["verdict"], { text: string; tone: "ok" | "warn" }> = {
  ok: { text: "No ar, sem bloqueio", tone: "ok" },
  redirect: { text: "Redireciona", tone: "warn" },
  not_found: { text: "Página não existe (404)", tone: "warn" },
  noindex: { text: "Bloqueada (noindex)", tone: "warn" },
  canonical_other: { text: "Canonical em outra URL", tone: "warn" },
  error: { text: "Não consegui abrir", tone: "warn" },
};

function DiagnosisCell({
  item,
  check,
  noGoogle,
}: {
  item: ServiceItemRecord;
  check: ServicoCheck | undefined;
  noGoogle: boolean;
}) {
  if (!noGoogle) return <span className="text-on-surface-variant">—</span>;
  const lines: React.ReactNode[] = [];
  if (item.google_alt_path) {
    lines.push(
      <span key="alt" className="block text-[12px] text-accent-text">
        Google lista outra URL: <span className="font-mono-code">{item.google_alt_path}</span>
      </span>
    );
  }
  if (check) {
    const v = VERDICT_LABEL[check.verdict];
    lines.push(
      <span
        key="chk"
        title={check.detail}
        className={`block text-[12px] ${v.tone === "ok" ? "text-positive" : "text-warning"}`}
      >
        {v.text}
        {check.redirect_to && <span className="font-mono-code text-sec"> → {check.redirect_to}</span>}
        {check.canonical && check.verdict === "canonical_other" && (
          <span className="font-mono-code text-sec"> → {check.canonical}</span>
        )}
      </span>
    );
  }
  if (lines.length === 0) return <span className="text-[12px] text-sec">Não verificado</span>;
  return <>{lines}</>;
}

function ClicksCell({ item }: { item: ServiceItemRecord }) {
  if (!item.gsc) return <span className="text-on-surface-variant">—</span>;
  const prev = item.gsc.previous_clicks;
  const diff = prev === null ? null : item.gsc.clicks - prev;
  return (
    <span className="inline-flex items-center justify-end gap-1.5">
      <span className="text-on-surface">{nf.format(item.gsc.clicks)}</span>
      {diff !== null && diff !== 0 && (
        <span
          className={`inline-flex items-center text-[11px] ${diff > 0 ? "text-positive" : "text-warning"}`}
          title={`Período anterior: ${prev} cliques`}
        >
          {diff > 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
          {Math.abs(diff)}
        </span>
      )}
    </span>
  );
}

type SortKey = "clicks" | "impressions" | "position" | "title";
type SortDir = "asc" | "desc";

export default function ServicosPage() {
  const { activeSiteId, role, authLoading, refreshSites } = useAppContext();
  const isAdmin = role === "admin";
  const [data, setData] = useState<ServicosResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  // "" = ainda não escolheu: abre na primeira aba (serviços, se existir).
  const [selectedType, setSelectedType] = useState<string>("");
  const [onlyNoGoogle, setOnlyNoGoogle] = useState(false);
  // Padrão = como era antes: mais cliques primeiro.
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: "clicks", dir: "desc" });
  const [checks, setChecks] = useState<Record<string, ServicoCheck>>({});
  const [checking, setChecking] = useState(false);

  // Tipos de conteúdo a sincronizar (≈ "post types" que o Hub lê via REST API do WP)
  const [typesOpen, setTypesOpen] = useState(false);
  const [syncTypes, setSyncTypes] = useState<string[]>(["post"]);
  const [wpTypes, setWpTypes] = useState<Array<{ slug: string; name: string }>>([]);
  const [detecting, setDetecting] = useState(false);
  const [savingTypes, setSavingTypes] = useState(false);
  const [typesError, setTypesError] = useState<string | null>(null);
  const savedTypesKey = (data?.site?.sync_post_types ?? ["post"]).join(",");
  useEffect(() => {
    setSyncTypes(savedTypesKey ? savedTypesKey.split(",") : ["post"]);
    setWpTypes([]);
  }, [savedTypesKey, activeSiteId]);

  const load = useCallback(async () => {
    if (!activeSiteId || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/servicos?siteId=${activeSiteId}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Erro ao carregar serviços.");
      setData((await res.json()) as ServicosResponse);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar serviços.");
    } finally {
      setLoading(false);
    }
  }, [activeSiteId, isAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSync() {
    setSyncing(true);
    setError(null);
    try {
      const res = await fetch("/api/wp/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: activeSiteId, reassignSilos: false }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha na sincronização com o WordPress.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao sincronizar.");
    } finally {
      setSyncing(false);
    }
  }

  async function detectTypes() {
    setDetecting(true);
    setTypesError(null);
    try {
      const res = await fetch(`/api/wp/types?siteId=${activeSiteId}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Não foi possível ler os post types.");
      setWpTypes(json.types as Array<{ slug: string; name: string }>);
    } catch (err) {
      setTypesError(err instanceof Error ? err.message : "Falha ao detectar post types.");
    } finally {
      setDetecting(false);
    }
  }

  function toggleType(slug: string) {
    if (slug === "post") return; // posts do blog são sempre sincronizados
    setSyncTypes((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]));
  }

  // Grava só a lista de tipos (PATCH parcial em /api/sites) e já puxa os itens do WordPress.
  async function saveTypesAndSync() {
    setSavingTypes(true);
    setTypesError(null);
    try {
      const res = await fetch("/api/sites", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: activeSiteId, sync_post_types: syncTypes }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "Falha ao salvar os tipos de conteúdo.");
      }
      await refreshSites();
      await handleSync();
    } catch (err) {
      setTypesError(err instanceof Error ? err.message : "Falha ao salvar os tipos.");
    } finally {
      setSavingTypes(false);
    }
  }

  async function handleCheck(ids: string[]) {
    setChecking(true);
    setError(null);
    try {
      const res = await fetch("/api/servicos/verificar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: activeSiteId, ids }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha ao verificar as URLs.");
      const next: Record<string, ServicoCheck> = {};
      for (const c of json.checks as ServicoCheck[]) next[c.id] = c;
      setChecks((prev) => ({ ...prev, ...next }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao verificar.");
    } finally {
      setChecking(false);
    }
  }

  // Troca o "Silo de destino" de um item. Atualiza a tela na hora e desfaz se o servidor recusar.
  async function handleTargetSilo(id: string, siloId: string | null) {
    const before = data;
    setData((d) =>
      d ? { ...d, items: d.items.map((i) => (i.id === id ? { ...i, target_silo_id: siloId } : i)) } : d
    );
    try {
      const res = await fetch("/api/servicos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: activeSiteId, id, target_silo_id: siloId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha ao salvar o silo de destino.");
      setError(null);
    } catch (err) {
      setData(before);
      setError(err instanceof Error ? err.message : "Erro ao salvar o silo de destino.");
    }
  }

  const items = useMemo(() => data?.items ?? [], [data]);
  const types = useMemo(() => {
    const rank = (t: string) => {
      const i = TYPE_ORDER.indexOf(t);
      return i === -1 ? TYPE_ORDER.length : i;
    };
    return Array.from(new Set(items.map((i) => i.post_type))).sort(
      (a, b) => rank(a) - rank(b) || a.localeCompare(b)
    );
  }, [items]);
  // Aba ativa: a escolhida (se ainda existir) ou a primeira da lista.
  const typeFilter = types.includes(selectedType) ? selectedType : types[0] ?? "";
  const tabItems = useMemo(() => items.filter((i) => i.post_type === typeFilter), [items, typeFilter]);
  const hasGsc = data?.hasGsc ?? false;

  const isNoGoogle = useCallback(
    (i: ServiceItemRecord) => hasGsc && i.status === "published" && !i.gsc,
    [hasGsc]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tabItems
      .filter((i) => !onlyNoGoogle || isNoGoogle(i))
      .filter((i) => !q || i.title.toLowerCase().includes(q) || i.path.includes(q))
      .sort((a, b) => {
        const byTitle = a.title.localeCompare(b.title, "pt-BR");
        if (sort.key === "title") return sort.dir === "asc" ? byTitle : -byTitle;
        // Quem não apareceu no Google vai sempre para o fim, em qualquer ordem.
        if (!a.gsc && !b.gsc) return byTitle;
        if (!a.gsc) return 1;
        if (!b.gsc) return -1;
        const va = a.gsc[sort.key];
        const vb = b.gsc[sort.key];
        const diff = sort.dir === "asc" ? va - vb : vb - va;
        return diff || byTitle;
      });
  }, [tabItems, onlyNoGoogle, search, isNoGoogle, sort]);

  // Primeiro clique: cliques/impressões do maior p/ menor; posição do melhor (menor) p/ pior; título A-Z.
  function toggleSort(key: SortKey) {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "position" || key === "title" ? "asc" : "desc" }
    );
  }
  function SortBtn({ k, children }: { k: SortKey; children: React.ReactNode }) {
    const active = sort.key === k;
    const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
    return (
      <button
        type="button"
        onClick={() => toggleSort(k)}
        className={`inline-flex items-center gap-1 cursor-pointer uppercase hover:text-on-surface ${active ? "text-on-surface" : ""}`}
        aria-label={`Ordenar por ${String(children)}`}
      >
        {children}
        <Icon className={`h-3 w-3 ${active ? "text-accent-text" : "opacity-50"}`} />
      </button>
    );
  }

  // Os cartões acompanham a aba ativa.
  const publishedCount = tabItems.filter((i) => i.status === "published").length;
  const noGoogleCount = tabItems.filter(isNoGoogle).length;
  const noGoogleIds = tabItems.filter(isNoGoogle).map((i) => i.id);
  const checkedCount = noGoogleIds.filter((id) => checks[id]).length;
  const totalClicks = tabItems.reduce((acc, i) => acc + (i.gsc?.clicks ?? 0), 0);

  if (authLoading) return <div className="p-8 text-[14px] text-sec">Carregando...</div>;
  if (!isAdmin) {
    return (
      <div className="solid-panel p-8 text-center text-[14px] text-sec">
        Acesso restrito ao administrador da agência.
      </div>
    );
  }
  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 glass-tile rounded-xl" />
        <div className="h-24 solid-panel" />
        <div className="h-72 solid-panel" />
      </div>
    );
  }

  const thClass = "pb-3 pr-4 rf-label text-on-surface-variant whitespace-nowrap font-normal";
  const domain = (data?.site?.domain ?? "").replace(/\/$/, "");
  const pillClass = (active: boolean) =>
    `inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[13px] whitespace-nowrap cursor-pointer transition-colors duration-150 ${
      active
        ? "bg-primary border border-positive/40 text-on-surface font-medium"
        : "bg-surface-deep/60 border border-white/15 text-on-surface/85 hover:border-white/30"
    }`;

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="rf-label text-on-surface-variant mb-2">Conteúdo · {data?.site?.name ?? ""}</p>
          <h1 className="rf-display text-on-surface mb-2">Serviços &amp; <em className="accent-word">Páginas</em></h1>
          <p className="text-[14px] text-sec max-w-[640px] flex items-center gap-1.5 flex-wrap">
            Tudo que o WordPress guarda além dos posts do blog, cruzado com o Search Console por URL.
            <HelpTooltip helpKey="servicos.silos" align="left" />
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSync()}
            className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 text-accent-text ${syncing ? "animate-spin" : ""}`} strokeWidth={1.75} />
            <span>{syncing ? "Atualizando..." : "Atualizar do WordPress"}</span>
          </button>
          <HelpTooltip helpKey="servicos.sincronizar" align="right" />
        </div>
      </section>

      <section id="post-types" className="solid-panel p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            aria-expanded={typesOpen || items.length === 0}
            onClick={() => setTypesOpen((o) => !o)}
            className="inline-flex items-center gap-2 text-[13px] font-medium text-on-surface cursor-pointer"
          >
            <ChevronDown
              className={`h-4 w-4 text-accent-text transition-transform ${typesOpen || items.length === 0 ? "" : "-rotate-90"}`}
            />
            Tipos de conteúdo a sincronizar
            <span className="text-[12px] font-normal text-sec">({syncTypes.length} marcados)</span>
          </button>
          <HelpTooltip helpKey="servicos.post-types" align="right" />
        </div>
        {(typesOpen || items.length === 0) && (
          <>
            <div className="flex flex-wrap gap-2">
              {Array.from(
                new Map(
                  [
                    { slug: "post", name: "Posts" },
                    ...syncTypes.map((slug) => ({ slug, name: slug })),
                    ...wpTypes,
                  ].map((t) => [t.slug, t] as const)
                ).values()
              ).map((t) => {
                const known = wpTypes.find((w) => w.slug === t.slug);
                const checked = syncTypes.includes(t.slug) || t.slug === "post";
                return (
                  <label
                    key={t.slug}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-[12px] ${
                      t.slug === "post" ? "opacity-70" : "cursor-pointer"
                    } ${checked ? "border-accent text-on-surface" : "border-white/10 text-sec"}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={t.slug === "post"}
                      onChange={() => toggleType(t.slug)}
                    />
                    <span>{known?.name || t.name}</span>
                    <span className="font-mono-code text-[11px] opacity-60">{t.slug}</span>
                  </label>
                );
              })}
            </div>
            {typesError && <p className="text-[12px] text-accent">{typesError}</p>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12px] text-sec">Posts sempre entram. “Salvar e atualizar” grava a escolha e busca os itens no WordPress.</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={detecting}
                  onClick={() => void detectTypes()}
                  className="btn-secondary h-8 px-3 text-[12px] cursor-pointer disabled:opacity-50"
                >
                  {detecting ? "Detectando..." : "Detectar post types"}
                </button>
                <button
                  type="button"
                  disabled={savingTypes || syncing}
                  onClick={() => void saveTypesAndSync()}
                  className="btn-secondary h-8 px-3 text-[12px] cursor-pointer disabled:opacity-50"
                >
                  {savingTypes ? "Salvando..." : "Salvar e atualizar"}
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {error && (
        <div role="alert" className="solid-panel p-4 text-[13px] text-accent-text border border-accent/40">
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <div className="solid-panel p-8 text-center text-[14px] text-sec space-y-2">
          <p>Nenhum serviço ou página sincronizado neste site ainda.</p>
          <p>Marque os tipos de conteúdo no quadro acima e clique em “Salvar e atualizar”.</p>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-tile rounded-[20px] p-5">
              <p className="rf-label text-on-surface-variant mb-2 flex items-center gap-1.5">
                Itens <HelpTooltip helpKey="servicos.tipo" align="left" />
              </p>
              <p className="text-[28px] text-on-surface tabular-nums">{tabItems.length}</p>
              <p className="text-[12px] text-sec">{publishedCount} publicados</p>
            </div>
            <div className="glass-tile rounded-[20px] p-5">
              <p className="rf-label text-on-surface-variant mb-2 flex items-center gap-1.5">
                Cliques no Google <HelpTooltip helpKey="servicos.cliques" align="left" />
              </p>
              <p className="text-[28px] text-on-surface tabular-nums">{hasGsc ? nf.format(totalClicks) : "—"}</p>
              <p className="text-[12px] text-sec">{hasGsc ? "somando todos os itens" : "sem dados do Search Console"}</p>
            </div>
            <div className="glass-tile rounded-[20px] p-5">
              <p className="rf-label text-on-surface-variant mb-2 flex items-center gap-1.5">
                Sem aparição no Google <HelpTooltip helpKey="servicos.sem-google" align="left" />
              </p>
              <p className={`text-[28px] tabular-nums ${noGoogleCount > 0 ? "text-accent-text" : "text-on-surface"}`}>
                {hasGsc ? noGoogleCount : "—"}
              </p>
              <p className="text-[12px] text-sec">publicados sem impressões no período</p>
            </div>
          </section>

          <section className="solid-panel p-6 flex flex-col gap-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div role="tablist" aria-label="Tipos de conteúdo" className="flex flex-wrap items-center gap-2">
                {types.map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={typeFilter === t}
                    onClick={() => {
                      setSelectedType(t);
                      setOnlyNoGoogle(false);
                    }}
                    className={pillClass(typeFilter === t)}
                  >
                    {typeLabel(t)} ({items.filter((i) => i.post_type === t).length})
                  </button>
                ))}
                <HelpTooltip helpKey="servicos.abas" align="left" />
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por título ou URL..."
                    className="input-dark pl-8 pr-3 py-1.5 text-[13px] w-56"
                  />
                </div>
                <HelpTooltip helpKey="servicos.ordenar" align="right" />
                {hasGsc && noGoogleCount > 0 && (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={checking}
                      onClick={() => void handleCheck(noGoogleIds)}
                      className="btn-secondary h-8 px-3 text-[12px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <Stethoscope className={`h-3.5 w-3.5 text-accent-text ${checking ? "animate-pulse" : ""}`} strokeWidth={1.75} />
                      <span>
                        {checking ? "Verificando..." : `Diagnosticar sem aparição (${checkedCount}/${noGoogleCount})`}
                      </span>
                    </button>
                    <HelpTooltip helpKey="servicos.diagnostico" align="right" />
                  </div>
                )}
                {hasGsc && (
                  <label className="inline-flex items-center gap-2 text-[12px] text-on-surface px-3 py-1.5 rounded-full bg-surface-deep border border-white/[.08] cursor-pointer select-none tabular-nums">
                    <input
                      type="checkbox"
                      checked={onlyNoGoogle}
                      onChange={(e) => setOnlyNoGoogle(e.target.checked)}
                      className="accent-accent rounded"
                    />
                    <span>Só sem aparição ({noGoogleCount})</span>
                  </label>
                )}
              </div>
            </div>

            {!hasGsc && (
              <p className="text-[12px] text-sec">
                Ainda não há métricas do Search Console para este site. Conecte o Google em{" "}
                <Link href="/onboarding" className="text-accent-text underline underline-offset-2">
                  Onboarding &amp; APIs
                </Link>{" "}
                ou importe o CSV em Dados &amp; Marcos.
              </p>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[.08]">
                    <th scope="col" className={thClass}>
                      <span className="inline-flex items-center gap-1.5"><SortBtn k="title">Serviço e URL</SortBtn> <HelpTooltip helpKey="servicos.url" align="left" /></span>
                    </th>
                    <th scope="col" className={thClass}>Tipo</th>
                    <th scope="col" className={thClass}>
                      <span className="inline-flex items-center gap-1.5">Status <HelpTooltip helpKey="servicos.status" align="left" /></span>
                    </th>
                    <th scope="col" className={`${thClass} text-right`}>
                      <span className="inline-flex items-center gap-1.5"><SortBtn k="clicks">Cliques</SortBtn> <HelpTooltip helpKey="servicos.cliques" align="right" /></span>
                    </th>
                    <th scope="col" className={`${thClass} text-right`}>
                      <span className="inline-flex items-center gap-1.5"><SortBtn k="impressions">Impressões</SortBtn> <HelpTooltip helpKey="servicos.impressoes" align="right" /></span>
                    </th>
                    <th scope="col" className={`${thClass} text-right`}>
                      <span className="inline-flex items-center gap-1.5"><SortBtn k="position">Posição</SortBtn> <HelpTooltip helpKey="servicos.posicao" align="right" /></span>
                    </th>
                    <th scope="col" className={thClass}>
                      <span className="inline-flex items-center gap-1.5">Silo de destino <HelpTooltip helpKey="servicos.silo-destino" align="right" /></span>
                    </th>
                    <th scope="col" className={`${thClass} pr-0`}>
                      <span className="inline-flex items-center gap-1.5">Diagnóstico <HelpTooltip helpKey="servicos.diagnostico" align="right" /></span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[.06] text-[13px]">
                  {filtered.map((item) => (
                    <tr key={item.id} className="table-row-48 hover:bg-white/[.02] transition-colors">
                      <td className="py-2.5 pr-4">
                        <div className="text-on-surface flex items-center gap-1.5">
                          <span>{item.title}</span>
                          <a
                            href={`${domain}${item.path}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-on-surface-variant hover:text-accent-text shrink-0 transition-colors"
                            title="Abrir no site"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                        <span className="font-mono-code text-[12px] text-sec block">{item.path}</span>
                      </td>
                      <td className="py-2.5 pr-4">
                        <span className="px-2.5 py-0.5 rounded-full bg-primary text-[12px] text-on-surface">{typeLabel(item.post_type)}</span>
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[12px] ${
                            item.status === "published"
                              ? "bg-outline/30 border border-outline/50 text-on-surface"
                              : "border border-accent text-accent-text"
                          }`}
                        >
                          {STATUS_LABEL[item.status] ?? item.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums"><ClicksCell item={item} /></td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-on-surface">
                        {item.gsc ? nf.format(item.gsc.impressions) : <span className="text-on-surface-variant">—</span>}
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-on-surface">
                        {item.gsc ? item.gsc.position.toFixed(1).replace(".", ",") : <span className="text-on-surface-variant">—</span>}
                      </td>
                      <td className="py-2.5 pr-4">
                        <select
                          value={item.target_silo_id ?? ""}
                          onChange={(e) => void handleTargetSilo(item.id, e.target.value || null)}
                          aria-label={`Silo de destino de ${item.title}`}
                          className="input-dark px-2 py-1 text-[12px] w-44 cursor-pointer"
                        >
                          <option value="">— sem silo —</option>
                          {(data?.silos ?? []).map((s) => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 min-w-[200px]">
                        <DiagnosisCell item={item} check={checks[item.id]} noGoogle={isNoGoogle(item)} />
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-sec">Nenhum item com esses filtros.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
