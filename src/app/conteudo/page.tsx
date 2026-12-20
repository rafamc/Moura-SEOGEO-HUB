"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import LightBox, { PHOTO_BY_SCREEN } from "@/components/LightBox";
import { MultichannelGenerator, type GeneratorPrefill } from "@/components/MultichannelGenerator";
import { HelpTooltip } from "@/components/HelpTooltip";
import { EditorialSetup } from "@/components/EditorialSetup";
import { readSiteCtas } from "@/lib/site-ctas";
import { getContentTemplateForVertical, getVerticalDefinition } from "@/lib/verticals/registry";
import { inferPostBase, readSitePalette } from "@/lib/verticals/content-template";
import type {
  ClaudeActionRecord,
  ClaudeActionStatus,
  EditorialPautaRecord,
  PostRecord,
  SiloRecord,
  SiteRecord,
} from "@/lib/types";

interface ContentResponse {
  site: SiteRecord;
  silos: SiloRecord[];
  posts: PostRecord[];
  pautas: EditorialPautaRecord[];
}

interface SyncBanner {
  postsFetched: number;
  postsUpserted: number;
  categoriesFound: number;
  tagsFound: number;
  outOfVocabPosts: number;
  outOfVocabCategories: string[];
  vocabularyEmpty?: boolean;
  siloChanges?: number;
  /** Eco local: se esta sincronização foi pedida com reatribuição de silos. */
  reassigned?: boolean;
}

interface BridgeStateLite {
  evaluations: unknown[];
  actions: ClaudeActionRecord[];
}

type BoardTab = "pautas" | "ideias" | "inventario";

/** Cores da barra de distribuição dos silos (ciclo). */
const SILO_BAR = ["bg-[#3E7788]", "bg-[#D77E36]", "bg-[#7FB8C9]", "bg-[#F0A868]", "bg-[#A8B5B3]", "bg-[#234048]"];

const ACTION_STATUS: Record<ClaudeActionStatus, { label: string; cls: string }> = {
  aberta: { label: "Aberta", cls: "border border-[#D77E36]/60 text-[#F6BA85] bg-[#D77E36]/10" },
  em_andamento: { label: "Em andamento", cls: "bg-[#234048] border border-white/15 text-[#7FB8C9]" },
  concluida: { label: "Concluída", cls: "bg-[#3E7788] text-[#F4F7F6]" },
};

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function formatDateBr(iso: string | null): string {
  if (!iso) return "Sem data";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function ConteudoPageInner() {
  const { activeSiteId, role, authLoading } = useAppContext();
  const isAdmin = role === "admin";
  const searchParams = useSearchParams();
  const initialTema = searchParams.get("tema") ?? "";
  const initialUrl = searchParams.get("url") ?? "";
  const [data, setData] = useState<ContentResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<SyncBanner | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [reassignSilos, setReassignSilos] = useState(false);
  const [bridge, setBridge] = useState<BridgeStateLite | null>(null);

  // Quadro (abas) + filtros do inventário
  const [boardTab, setBoardTab] = useState<BoardTab>("pautas");
  const [search, setSearch] = useState("");
  const [siloFilter, setSiloFilter] = useState<string>("all");
  const [onlyOutOfVocab, setOnlyOutOfVocab] = useState(false);

  // Formulário "Nova pauta"
  const [showForm, setShowForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSiloId, setNewSiloId] = useState<string>("");
  const [newQuery, setNewQuery] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [savingPauta, setSavingPauta] = useState(false);
  const [generatorPrefill, setGeneratorPrefill] = useState<GeneratorPrefill | null>(null);

  const loadContent = useCallback(async () => {
    if (!activeSiteId || !isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/content?siteId=${activeSiteId}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Erro ao carregar conteúdo.");
      const json = (await res.json()) as ContentResponse;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, [activeSiteId, isAdmin]);

  useEffect(() => {
    void loadContent();
  }, [loadContent]);

  // Ponte com o Claude (somente leitura aqui; edição fica em Dados & Marcos)
  useEffect(() => {
    if (!activeSiteId || !isAdmin) return;
    let alive = true;
    fetch(`/api/bridge/state?siteId=${activeSiteId}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<BridgeStateLite>) : null))
      .then((j) => {
        if (alive) setBridge(j);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [activeSiteId, isAdmin]);

  async function handleWpSync() {
    setSyncing(true);
    setSyncError(null);
    setSyncResult(null);
    try {
      const res = await fetch("/api/wp/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: activeSiteId, reassignSilos }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha na sincronização com o WordPress.");
      setSyncResult({ ...(json as SyncBanner), reassigned: reassignSilos });
      // Opção perigosa não fica "armada" para a próxima sincronização.
      setReassignSilos(false);
      await loadContent();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : "Erro ao sincronizar.");
    } finally {
      setSyncing(false);
    }
  }

  async function handleAddPauta(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setSavingPauta(true);
    try {
      const res = await fetch("/api/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: activeSiteId,
          title: newTitle.trim(),
          silo_id: newSiloId || null,
          target_query: newQuery.trim() || null,
          scheduled_date: newDate.trim() || null,
          notes: newNotes.trim() || null,
        }),
      });
      if (res.ok) {
        setBoardTab(newDate.trim() ? "pautas" : "ideias");
        setNewTitle("");
        setNewQuery("");
        setNewDate("");
        setNewNotes("");
        setShowForm(false);
        await loadContent();
      }
    } finally {
      setSavingPauta(false);
    }
  }

  async function handleUpdatePauta(id: string, patch: Partial<EditorialPautaRecord>) {
    await fetch("/api/content", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "pauta", id, ...patch }),
    });
    await loadContent();
  }

  async function handleDeletePauta(id: string) {
    await fetch(`/api/content?id=${id}`, { method: "DELETE" });
    await loadContent();
  }

  async function handleChangePostSilo(postId: string, siloId: string | null) {
    await fetch("/api/content", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "post", id: postId, silo_id: siloId }),
    });
    await loadContent();
  }

  /** Ponte pauta → Gerador (atrito A1): manda título, silo e consulta-alvo. */
  function sendToGenerator(p: EditorialPautaRecord) {
    setGeneratorPrefill({
      nonce: Date.now(),
      tema: p.title,
      consulta: p.target_query ?? "",
      siloId: p.silo_id,
    });
  }

  function openNewPauta() {
    setShowForm(true);
    requestAnimationFrame(() =>
      document.getElementById("quadro-pautas")?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  }

  const filteredPosts = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.posts.filter((p) => {
      if (siloFilter !== "all" && String(p.silo_id ?? "") !== siloFilter) return false;
      if (onlyOutOfVocab && !p.out_of_vocab) return false;
      if (q) {
        const hay = `${p.title} ${p.slug} ${p.wp_categories.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, search, siloFilter, onlyOutOfVocab]);

  // KPI do mês: posts publicados no mês corrente x mês anterior (dados do inventário WP)
  const monthStats = useMemo(() => {
    const now = new Date();
    const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const cur = ym(now);
    const prev = ym(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    const posts = data?.posts ?? [];
    const pautas = data?.pautas ?? [];
    return {
      monthName: MONTHS[now.getMonth()],
      current: posts.filter((p) => p.published_at?.slice(0, 7) === cur).length,
      previous: posts.filter((p) => p.published_at?.slice(0, 7) === prev).length,
      scheduled: pautas.filter((p) => p.scheduled_date?.slice(0, 7) === cur && p.status !== "publicada").length,
      inProduction: pautas.filter((p) => p.status === "em_producao").length,
    };
  }, [data]);

  // Enquanto o perfil carrega, o papel ainda é "client" por padrão: não mostrar "Acesso restrito".
  if (authLoading) {
    return <div className="p-8 text-[14px] text-sec">Carregando...</div>;
  }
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-48 solid-panel" />
          <div className="lg:col-span-4 h-48 glass-tile rounded-[20px]" />
        </div>
        <div className="h-72 solid-panel" />
      </div>
    );
  }
  if (!data) return null;

  const siteCtas = readSiteCtas(data.site.vertical_config);
  const sitePalette = readSitePalette(data.site.vertical_config);
  const postBase = inferPostBase(data.posts.map((post) => post.slug));
  const trafficSilos = data.silos.filter((s) => s.role === "trafego");
  const authoritySilos = data.silos.filter((s) => s.role === "autoridade");
  const plannedTasks = data.pautas
    .filter((p) => p.scheduled_date !== null)
    .sort((a, b) => String(a.scheduled_date).localeCompare(String(b.scheduled_date)));
  const ideasBox = data.pautas.filter((p) => p.scheduled_date === null);
  const outOfVocabCount = data.posts.filter((p) => p.out_of_vocab).length;

  const siloTotal = data.silos.reduce((acc, s) => acc + (s.post_count ?? 0), 0);
  const unassigned = data.posts.filter((p) => !p.silo_id).length;
  const selectedSilo = siloFilter === "all" ? null : data.silos.find((s) => s.id === siloFilter) ?? null;
  const delta = monthStats.current - monthStats.previous;

  const bridgeActions = (bridge?.actions ?? [])
    .filter((a) => a.status !== "concluida")
    .sort((a, b) => b.action_date.localeCompare(a.action_date));
  const bridgeOpen = bridgeActions.length;

  const pillClass = (active: boolean) =>
    `inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[13px] whitespace-nowrap cursor-pointer transition-colors duration-150 ${
      active
        ? "bg-[#234048] border border-[#7FB8C9]/40 text-[#F4F7F6] font-medium"
        : "bg-[#0B1417]/60 border border-white/15 text-[#F4F7F6]/85 hover:border-white/30"
    }`;
  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full px-4 py-1 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 ${
      active ? "bg-[#234048] text-[#F4F7F6]" : "text-sec hover:text-[#F4F7F6]"
    }`;
  const thClass = "pb-3 pr-4 rf-label text-[#A8B5B3] whitespace-nowrap font-normal";

  return (
    <div className="flex flex-col gap-8">
      {/* CABEÇALHO — rótulo + display (Stitch) */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <p className="rf-label text-[#A8B5B3] mb-2">Conteúdo · {data.site.slug}</p>
          <h1 className="rf-display text-[#F4F7F6] mb-2">Silos &amp; Pautas</h1>
          <p className="text-[14px] text-sec max-w-[640px]">
            {data.silos.length} silos ({trafficSilos.length} Tráfego · {authoritySilos.length} Autoridade), pautas
            com cadência e inventário de {data.posts.length} posts do WordPress.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleWpSync()}
            className="btn-secondary h-10 px-4 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 text-[#F0A868] ${syncing ? "animate-spin" : ""}`} strokeWidth={1.75} />
            <span>{syncing ? "Sincronizando WordPress..." : "Sincronizar WordPress"}</span>
          </button>
          <label
            className="inline-flex items-center gap-2 h-10 px-3 text-[12px] text-sec cursor-pointer select-none"
            title="Recalcula o silo de todos os posts pelas categorias do WordPress (régua de prioridade). Sobrescreve silos ajustados à mão no Hub."
          >
            <input
              type="checkbox"
              checked={reassignSilos}
              disabled={syncing}
              onChange={(e) => setReassignSilos(e.target.checked)}
              className="h-4 w-4 accent-[#F0A868] cursor-pointer"
            />
            <span>Reatribuir silos</span>
          </label>
          <button
            type="button"
            onClick={openNewPauta}
            className="btn-amber h-10 px-5 text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Nova pauta</span>
          </button>
        </div>
      </section>

      {reassignSilos && (
        <div
          role="alert"
          className="solid-panel border-l-[3px] border-l-[#D77E36] px-5 py-3 text-[13px] text-[#F0A868] flex items-center gap-2.5"
        >
          <AlertTriangle className="h-4 w-4 text-[#D77E36] shrink-0" />
          <span>
            Reatribuir silos recalcula o silo de cada post pelas categorias do WordPress e{" "}
            <strong className="font-medium">sobrescreve os ajustes manuais de silo</strong> feitos no Hub. Posts sem
            categoria reconhecida mantêm o silo atual.
          </span>
        </div>
      )}

      {/* Retorno da sincronização WP */}
      {syncResult && (
        <div className="solid-panel border-l-[3px] border-l-[#3E7788] px-5 py-4 text-[13px] text-[#F4F7F6] space-y-1.5">
          <div className="flex items-center gap-2 font-medium text-[#7FB8C9]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Sincronização ao vivo concluída (
              <span className="font-mono-code text-[12px]">{data.site.wp_rest_url}</span>)
            </span>
          </div>
          <p className="text-sec tabular-nums">
            {syncResult.postsFetched} posts lidos · {syncResult.categoriesFound} categorias · {syncResult.tagsFound}{" "}
            tags ·{" "}
            <strong className="font-medium text-[#F4F7F6]">
              {syncResult.vocabularyEmpty
                ? "auditoria de categorias pulada: este site ainda não tem silos (crie os silos abaixo)"
                : `${syncResult.outOfVocabPosts} artigos com categorias fora do vocabulário controlado`}
            </strong>
            .
          </p>
          {syncResult.reassigned && (
            <p className="text-[12px] text-[#F4F7F6] tabular-nums">
              {syncResult.siloChanges === 1
                ? "1 post mudou de silo."
                : `${syncResult.siloChanges ?? 0} posts mudaram de silo.`}
            </p>
          )}
          {syncResult.outOfVocabCategories.length > 0 && (
            <p className="text-[12px] text-[#F0A868]">
              Categorias fora do padrão detectadas: {syncResult.outOfVocabCategories.join(", ")}
            </p>
          )}
        </div>
      )}
      {syncError && (
        <div
          role="alert"
          className="solid-panel border-l-[3px] border-l-[#D77E36] px-5 py-3.5 text-[13px] text-[#F0A868] flex items-center gap-2.5"
        >
          <AlertTriangle className="h-4 w-4 text-[#D77E36] shrink-0" />
          <span>{syncError}</span>
        </div>
      )}

      {/* FAIXA 1 — Silos do site (Painel Sólido, 8) + Box de Luz: posts do mês (4) */}
      <section aria-label="Silos editoriais" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <article className="solid-panel rf-card lg:col-span-8 p-6 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-[22px] font-normal text-[#F4F7F6]">Silos do site</h2>
                <div className="h-px w-12 bg-[#D77E36] mt-2" />
              </div>
              <span className="text-[13px] text-sec whitespace-nowrap tabular-nums">
                {siloTotal} posts distribuídos
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button type="button" onClick={() => setSiloFilter("all")} className={pillClass(siloFilter === "all")}>
                <span>Todos</span>
                <span className="text-[#A8B5B3] tabular-nums">· {data.posts.length}</span>
              </button>
              {data.silos.map((silo) => (
                <button
                  key={silo.id}
                  type="button"
                  aria-pressed={siloFilter === silo.id}
                  onClick={() => setSiloFilter(siloFilter === silo.id ? "all" : silo.id)}
                  className={pillClass(siloFilter === silo.id)}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${silo.role === "autoridade" ? "bg-[#D77E36]" : "bg-[#7FB8C9]"}`}
                    aria-hidden="true"
                  />
                  <span>{silo.name}</span>
                  <span className="text-[#A8B5B3] tabular-nums">· {silo.post_count ?? 0}</span>
                </button>
              ))}
            </div>

            {selectedSilo && (
              <div className="mt-5 rounded-xl bg-[#0B1417]/70 border border-white/[.08] px-4 py-3.5 flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-medium text-[#F4F7F6]">{selectedSilo.name}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                      selectedSilo.role === "autoridade"
                        ? "bg-[#D77E36]/15 text-[#F0A868]"
                        : "bg-[#234048] text-[#7FB8C9]"
                    }`}
                  >
                    {selectedSilo.role === "autoridade" ? "Autoridade" : "Tráfego"}
                  </span>
                  <span className="text-[12px] text-sec">{selectedSilo.schema_rule ?? "BlogPosting"}</span>
                </div>
                {selectedSilo.description && <p className="text-[13px] text-sec">{selectedSilo.description}</p>}
                {selectedSilo.hub_url && (
                  <p className="text-[12px] text-sec">
                    Hub <span className="font-mono-code text-[12px] text-[#F4F7F6]">{selectedSilo.hub_url}</span>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Barra fina com a distribuição real dos posts por silo */}
          <div>
            <div
              className="w-full h-2 rounded-full bg-white/[.06] overflow-hidden flex gap-0.5"
              role="img"
              aria-label="Distribuição de posts por silo"
            >
              {siloTotal > 0 &&
                data.silos.map((silo, i) => (
                  <div
                    key={silo.id}
                    className={`h-full ${SILO_BAR[i % SILO_BAR.length]} ${
                      selectedSilo && selectedSilo.id !== silo.id ? "opacity-30" : ""
                    }`}
                    style={{ width: `${((silo.post_count ?? 0) / siloTotal) * 100}%` }}
                    title={`${silo.name}: ${Math.round(((silo.post_count ?? 0) / siloTotal) * 100)}%`}
                  />
                ))}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-sec tabular-nums">
              <span>
                {siloTotal > 0
                  ? data.silos
                      .filter((s) => (s.post_count ?? 0) > 0)
                      .map((s) => `${s.name} ${Math.round(((s.post_count ?? 0) / siloTotal) * 100)}%`)
                      .join(" · ")
                  : "Sincronize o WordPress para distribuir os posts."}
              </span>
              {unassigned > 0 ? (
                <span className="text-[#F0A868]">{unassigned} post(s) sem silo</span>
              ) : (
                <span className="text-[#7FB8C9]">Todos os posts com silo</span>
              )}
            </div>
          </div>
        </article>

        <LightBox
          photo={PHOTO_BY_SCREEN.silos}
          alt="Notebook com gráfico de publicações editoriais"
          priority
          scrim="t"
          className="lg:col-span-4 min-h-[260px]"
        >
          <div>
            <p className="rf-label text-[#F4F7F6]/85">Posts publicados no mês</p>
            <div className="h-px w-12 bg-[#D77E36] mt-2.5" />
          </div>
          <div>
            <div className="flex items-baseline gap-2.5">
              <span className="rf-kpi text-[#F4F7F6]">{monthStats.current}</span>
              <span className="text-[13px] text-[#F4F7F6]/80">em {monthStats.monthName}</span>
            </div>
            {(monthStats.previous > 0 || monthStats.current > 0) && (
              <p className={`mt-1 text-[12px] tabular-nums ${delta >= 0 ? "text-[#7FB8C9]" : "text-[#F0A868]"}`}>
                {delta >= 0 ? "↑ +" : "↓ "}
                {delta} vs. mês anterior ({monthStats.previous})
              </p>
            )}
            <p className="mt-4 pt-4 border-t border-white/15 text-[13px] text-[#F4F7F6]/85 tabular-nums">
              {monthStats.scheduled} pauta(s) agendada(s) para o mês · {monthStats.inProduction} em produção
            </p>
          </div>
        </LightBox>
      </section>

      {/* Configuração editorial do site ativo: silos + CTAs (Etapa 9) */}
      <EditorialSetup
        key={`setup-${data.site.id}`}
        siteId={data.site.id}
        siteSlug={data.site.slug}
        verticalLabel={getVerticalDefinition(data.site.business_vertical ?? null).label}
        silos={data.silos}
        ctas={siteCtas}
        palette={sitePalette}
        onChanged={loadContent}
      />

      {/* FAIXA 2 — Quadro de pautas (Painel Sólido, 8) + Ponte com o Claude (Sólido Escuro, 4) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <article id="quadro-pautas" className="solid-panel lg:col-span-8 p-6 flex flex-col gap-5 scroll-mt-24">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-[22px] font-normal text-[#F4F7F6]">Pautas &amp; Caixa de Ideias</h2>
              <div className="h-px w-12 bg-[#D77E36] mt-2" />
            </div>
            <div
              role="tablist"
              aria-label="Quadro editorial"
              className="inline-flex flex-wrap items-center rounded-full bg-[#0B1417] border border-white/[.08] p-1 self-start"
            >
              <button type="button" role="tab" aria-selected={boardTab === "pautas"} onClick={() => setBoardTab("pautas")} className={tabClass(boardTab === "pautas")}>
                Pautas <span className="text-[11px] text-[#A8B5B3] tabular-nums">{plannedTasks.length}</span>
              </button>
              <button type="button" role="tab" aria-selected={boardTab === "ideias"} onClick={() => setBoardTab("ideias")} className={tabClass(boardTab === "ideias")}>
                Caixa de ideias <span className="text-[11px] text-[#A8B5B3] tabular-nums">{ideasBox.length}</span>
              </button>
              <button type="button" role="tab" aria-selected={boardTab === "inventario"} onClick={() => setBoardTab("inventario")} className={tabClass(boardTab === "inventario")}>
                Inventário WP <span className="text-[11px] text-[#A8B5B3] tabular-nums">{data.posts.length}</span>
              </button>
            </div>
          </div>

          <p className="text-[13px] text-sec -mt-1">
            Regra operacional: <strong className="font-medium text-[#F4F7F6]">sem data = ideia</strong>;{" "}
            <strong className="font-medium text-[#F4F7F6]">com data = tarefa planejada</strong> (cadência Ter/Qui).
          </p>

          {/* Formulário Nova pauta (aberto pelo botão do cabeçalho) */}
          {showForm && (
            <form
              onSubmit={handleAddPauta}
              className="rounded-xl bg-[#0B1417]/70 border border-white/[.08] p-4 grid grid-cols-1 md:grid-cols-12 gap-3"
            >
              <div className="md:col-span-12 flex items-center justify-between">
                <span className="rf-label text-[#A8B5B3]">Nova pauta</span>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  aria-label="Fechar formulário"
                  className="text-[#A8B5B3] hover:text-[#F4F7F6] cursor-pointer p-1"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="md:col-span-6">
                <label className="block text-[12px] font-medium text-sec mb-1">Título da pauta ou ideia *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ex.: Quanto custa manter um site WordPress profissional..."
                  className="input-dark w-full px-3 py-2 text-[13px]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[12px] font-medium text-sec mb-1">Silo</label>
                <select
                  value={newSiloId}
                  onChange={(e) => setNewSiloId(e.target.value)}
                  className="input-dark w-full px-2.5 py-2 text-[13px] cursor-pointer"
                >
                  <option value="" className="bg-[#0F1B1F] text-[#F4F7F6]">
                    Selecionar...
                  </option>
                  {data.silos.map((s) => (
                    <option key={s.id} value={s.id} className="bg-[#0F1B1F] text-[#F4F7F6]">
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-[12px] font-medium text-sec mb-1">Data (vazio = ideia)</label>
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="input-dark w-full px-2.5 py-2 text-[13px]"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-[12px] font-medium text-sec mb-1">Consulta-alvo</label>
                <input
                  type="text"
                  value={newQuery}
                  onChange={(e) => setNewQuery(e.target.value)}
                  placeholder="ex: manutencao wp"
                  className="input-dark w-full px-3 py-2 text-[13px]"
                />
              </div>
              <div className="md:col-span-6">
                <label className="block text-[12px] font-medium text-sec mb-1">Notas editoriais</label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Opcional: alinhar com tabela de preços, incluir caso real..."
                  className="input-dark w-full px-3 py-2 text-[13px]"
                />
              </div>
              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={savingPauta}
                  className="btn-amber w-full h-[38px] px-4 text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>{savingPauta ? "Salvando..." : "Adicionar"}</span>
                </button>
              </div>
            </form>
          )}

          {/* ABA: Pautas (com data) */}
          {boardTab === "pautas" &&
            (plannedTasks.length === 0 ? (
              <p className="text-[13px] text-sec py-8 text-center rounded-xl bg-[#0B1417]/50 border border-white/[.06]">
                Nenhuma pauta agendada. Defina uma data em qualquer item da Caixa de ideias.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[.08]">
                      <th scope="col" className={thClass}>Data</th>
                      <th scope="col" className={thClass}>Pauta</th>
                      <th scope="col" className={thClass}>Silo</th>
                      <th scope="col" className={`${thClass} text-right pr-0`}>Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[.06]">
                    {plannedTasks.map((p) => (
                      <tr key={p.id} className="hover:bg-white/[.02] transition-colors align-top">
                        <td className="py-3 pr-4 font-mono-code text-[12px] text-[#F0A868] whitespace-nowrap tabular-nums">
                          {formatDateBr(p.scheduled_date)}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="text-[14px] text-[#F4F7F6]">{p.title}</div>
                          {p.target_query && (
                            <div className="font-mono-code text-[12px] text-sec">“{p.target_query}”</div>
                          )}
                          {p.notes && <div className="text-[12px] text-sec mt-0.5">{p.notes}</div>}
                          <div className="flex flex-wrap items-center gap-x-3">
                          <button
                            type="button"
                            onClick={() => sendToGenerator(p)}
                            aria-label={`Gerar peças para “${p.title}” no Gerador multicanal`}
                            className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-[#F0A868] hover:underline cursor-pointer"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Gerar peças</span>
                          </button>
                          <HelpTooltip helpKey="conteudo.gerar-pecas" align="left" />
                            <button
                              type="button"
                              onClick={() => void handleUpdatePauta(p.id, { scheduled_date: null })}
                              className="mt-1.5 text-[12px] text-sec hover:text-[#F0A868] underline cursor-pointer"
                            >
                              Voltar para Caixa de ideias
                            </button>
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          {p.silo_name ? (
                            <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#234048] border border-white/15 text-[11px] text-[#F4F7F6] whitespace-nowrap">
                              {p.silo_name}
                            </span>
                          ) : (
                            <span className="text-[12px] text-[#A8B5B3]">—</span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <select
                              aria-label="Status da pauta"
                              value={p.status}
                              onChange={(e) =>
                                void handleUpdatePauta(p.id, {
                                  status: e.target.value as EditorialPautaRecord["status"],
                                })
                              }
                              className="rounded-full bg-[#234048] border border-white/15 text-[12px] text-[#F4F7F6] px-3 py-1 cursor-pointer focus:outline-none focus:border-[#3E7788]"
                            >
                              <option value="planejada" className="bg-[#0F1B1F]">Planejada</option>
                              <option value="em_producao" className="bg-[#0F1B1F]">Em produção</option>
                              <option value="publicada" className="bg-[#0F1B1F]">Publicada</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => void handleDeletePauta(p.id)}
                              aria-label="Excluir pauta"
                              className="text-[#A8B5B3] hover:text-[#F0A868] cursor-pointer p-1 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {/* ABA: Caixa de ideias (sem data) */}
          {boardTab === "ideias" &&
            (ideasBox.length === 0 ? (
              <p className="text-[13px] text-sec py-8 text-center rounded-xl bg-[#0B1417]/50 border border-white/[.06]">
                Caixa de ideias vazia. Use “Nova pauta” sem data ou salve uma ideia do motor multicanal.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[.08]">
                      <th scope="col" className={thClass}>Ideia</th>
                      <th scope="col" className={thClass}>Silo</th>
                      <th scope="col" className={`${thClass} text-right pr-0`}>Agendar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[.06]">
                    {ideasBox.map((p) => (
                      <tr key={p.id} className="hover:bg-white/[.02] transition-colors align-top">
                        <td className="py-3 pr-4">
                          <div className="text-[14px] text-[#F4F7F6]">{p.title}</div>
                          {p.target_query && (
                            <div className="font-mono-code text-[12px] text-sec">“{p.target_query}”</div>
                          )}
                          {p.notes && <div className="text-[12px] text-sec mt-0.5">{p.notes}</div>}
                          <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => sendToGenerator(p)}
                            aria-label={`Gerar peças para “${p.title}” no Gerador multicanal`}
                            className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-[#F0A868] hover:underline cursor-pointer"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Gerar peças</span>
                          </button>
                          <HelpTooltip helpKey="conteudo.gerar-pecas" align="left" />
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          {p.silo_name ? (
                            <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#234048] border border-white/15 text-[11px] text-[#F4F7F6] whitespace-nowrap">
                              {p.silo_name}
                            </span>
                          ) : (
                            <span className="text-[12px] text-[#A8B5B3]">—</span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="date"
                              aria-label={`Agendar “${p.title}” para virar tarefa`}
                              onChange={(e) => {
                                if (e.target.value) void handleUpdatePauta(p.id, { scheduled_date: e.target.value });
                              }}
                              className="rounded-[8px] bg-[#0F1B1F] border border-white/15 text-[12px] text-[#F4F7F6] px-2.5 py-1 focus:outline-none focus:border-[#3E7788]"
                            />
                            <button
                              type="button"
                              onClick={() => void handleDeletePauta(p.id)}
                              aria-label="Excluir ideia"
                              className="text-[#A8B5B3] hover:text-[#F0A868] cursor-pointer p-1 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {/* ABA: Inventário WordPress */}
          {boardTab === "inventario" && (
            <>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <p className="text-[12px] text-sec tabular-nums">
                  {filteredPosts.length} de {data.posts.length} posts
                  {selectedSilo ? ` · silo ${selectedSilo.name}` : ""} · {outOfVocabCount} fora do vocabulário
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-[#A8B5B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar por título ou slug..."
                      className="input-dark pl-8 pr-3 py-1.5 text-[13px] w-56"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-[12px] text-[#F4F7F6] px-3 py-1.5 rounded-full bg-[#0B1417] border border-white/[.08] cursor-pointer select-none tabular-nums">
                    <input
                      type="checkbox"
                      checked={onlyOutOfVocab}
                      onChange={(e) => setOnlyOutOfVocab(e.target.checked)}
                      className="accent-[#D77E36] rounded"
                    />
                    <span>Fora do vocabulário ({outOfVocabCount})</span>
                  </label>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[.08]">
                      <th scope="col" className={thClass}>Data</th>
                      <th scope="col" className={thClass}>Título e slug</th>
                      <th scope="col" className={thClass}>Silo</th>
                      <th scope="col" className={thClass}>Categoria WP</th>
                      <th scope="col" className={`${thClass} text-right pr-0`}>Taxonomia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[.06] text-[13px]">
                    {filteredPosts.map((post) => (
                      <tr key={post.id} className="table-row-48 hover:bg-white/[.02] transition-colors">
                        <td className="py-2.5 pr-4 font-mono-code text-[12px] whitespace-nowrap text-sec tabular-nums">
                          {formatDateBr(post.published_at)}
                        </td>
                        <td className="py-2.5 pr-4">
                          <div className="text-[#F4F7F6] flex items-center gap-1.5">
                            <span>{post.title}</span>
                            <a
                              href={`${data.site.domain.replace(/\/$/, "")}${post.slug}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#A8B5B3] hover:text-[#F0A868] shrink-0 transition-colors"
                              title="Abrir no site"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </div>
                          <span className="font-mono-code text-[12px] text-sec block">{post.slug}</span>
                        </td>
                        <td className="py-2.5 pr-4">
                          <select
                            aria-label={`Silo de ${post.title}`}
                            value={post.silo_id ?? ""}
                            onChange={(e) => void handleChangePostSilo(post.id, e.target.value || null)}
                            className="rounded-[8px] bg-[#0F1B1F] border border-white/15 text-[12px] text-[#F4F7F6] px-2.5 py-1 cursor-pointer focus:outline-none focus:border-[#3E7788]"
                          >
                            <option value="" className="bg-[#0F1B1F]">Sem silo</option>
                            {data.silos.map((s) => (
                              <option key={s.id} value={s.id} className="bg-[#0F1B1F]">
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 pr-4">
                          <div className="flex flex-wrap gap-1.5">
                            {post.wp_categories.length === 0 ? (
                              <span className="text-[12px] text-[#A8B5B3]">—</span>
                            ) : (
                              post.wp_categories.map((cat) => (
                                <span key={cat} className="px-2.5 py-0.5 rounded-full bg-[#234048] text-[12px] text-[#F4F7F6]">
                                  {cat}
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          {post.out_of_vocab ? (
                            <span className="px-2.5 py-0.5 rounded-full border border-[#D77E36] text-[12px] font-medium text-[#F0A868]">
                              revisar taxonomia
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#3E7788]/30 border border-[#3E7788]/50 text-[12px] text-[#F4F7F6]">
                              OK
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </article>

        {/* Ponte com o Claude — leitura das ações importadas (gestão completa em Dados & Marcos) */}
        <aside className="solid-deep lg:col-span-4 p-6 flex flex-col gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[22px] font-normal text-[#F4F7F6]">Ponte com o Claude</h2>
              <div className="h-px w-12 bg-[#D77E36] mt-2" />
            </div>
            <span className="text-[12px] text-sec tabular-nums whitespace-nowrap mt-1.5">
              {bridgeOpen} aberta(s)
            </span>
          </div>

          {bridgeActions.length === 0 ? (
            <p className="text-[13px] text-sec leading-relaxed">
              Nenhuma ação pendente vinda do Claude. Exporte a auditoria e importe o retorno para ver as sugestões
              aqui.
            </p>
          ) : (
            <ul className="divide-y divide-white/[.08]">
              {bridgeActions.slice(0, 4).map((a) => (
                <li key={a.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${ACTION_STATUS[a.status].cls}`}>
                      {ACTION_STATUS[a.status].label}
                    </span>
                    <span className="font-mono-code text-[11px] text-[#A8B5B3] tabular-nums">
                      {formatDateBr(a.action_date)}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#F4F7F6]/90 leading-snug">{a.acao}</p>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-auto pt-4 border-t border-white/[.08] flex items-center justify-between gap-3">
            <span className="text-[12px] text-sec tabular-nums">
              {bridge?.evaluations.length ?? 0} avaliação(ões) importada(s)
            </span>
            <Link href="/dados#ponte-claude" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#F0A868] hover:underline">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>Abrir a Ponte</span>
            </Link>
          </div>
        </aside>
      </section>

      {/* FAIXA 3 — Motor multicanal (briefing Vidro 2.0, 5 + resultado Painel Sólido, 7) */}
      <MultichannelGenerator
        key={`gerador-${data.site.id}`}
        silos={data.silos}
        ctas={siteCtas}
        contentTemplate={getContentTemplateForVertical(data.site.business_vertical ?? null)}
        palette={sitePalette}
        postBase={postBase}
        initialTema={initialTema}
        initialUrl={initialUrl}
        prefill={generatorPrefill}
        onSaveAsPauta={async (payload) => {
          const res = await fetch("/api/content", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              siteId: activeSiteId,
              title: payload.title,
              silo_id: payload.silo_id,
              target_query: payload.target_query,
              scheduled_date: null,
              notes: payload.notes,
            }),
          });
          if (res.ok) {
            setBoardTab("ideias");
            await loadContent();
          }
        }}
      />
    </div>
  );
}

export default function ConteudoPage() {
  return (
    <Suspense
      fallback={<div className="p-8 text-[13px] text-sec">Carregando silos, motor multicanal e pautas...</div>}
    >
      <ConteudoPageInner />
    </Suspense>
  );
}
