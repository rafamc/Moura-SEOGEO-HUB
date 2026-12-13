"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { MultichannelGenerator } from "@/components/MultichannelGenerator";
import type { EditorialPautaRecord, PostRecord, SiloRecord, SiteRecord } from "@/lib/types";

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
}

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

  // Filters for posts
  const [search, setSearch] = useState("");
  const [siloFilter, setSiloFilter] = useState<string>("all");
  const [onlyOutOfVocab, setOnlyOutOfVocab] = useState(false);

  // New pauta form
  const [newTitle, setNewTitle] = useState("");
  const [newSiloId, setNewSiloId] = useState<string>("");
  const [newQuery, setNewQuery] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [savingPauta, setSavingPauta] = useState(false);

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

  async function handleWpSync() {
    setSyncing(true);
    setSyncError(null);
    setSyncResult(null);
    try {
      const res = await fetch("/api/wp/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: activeSiteId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha na sincronização com o WordPress.");
      setSyncResult(json as SyncBanner);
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
        setNewTitle("");
        setNewQuery("");
        setNewDate("");
        setNewNotes("");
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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-32 glass-tile rounded-[20px]" />
          <div className="h-32 glass-tile rounded-[20px]" />
          <div className="h-32 glass-tile rounded-[20px]" />
        </div>
        <div className="h-72 solid-panel" />
      </div>
    );
  }
  if (!data) return null;

  const trafficSilos = data.silos.filter((s) => s.role === "trafego");
  const authoritySilos = data.silos.filter((s) => s.role === "autoridade");
  const plannedTasks = data.pautas.filter((p) => p.scheduled_date !== null);
  const ideasBox = data.pautas.filter((p) => p.scheduled_date === null);
  const outOfVocabCount = data.posts.filter((p) => p.out_of_vocab).length;

  return (
    <div className="flex flex-col gap-7">
      {/* Page Header + Amber Sync CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] sm:text-[28px] leading-tight heading-tight text-[#F4F7F6]">
            Silos &amp; Pautas
          </h1>
          <p className="text-[14px] text-sec mt-1">
            Arquitetura de {data.silos.length} silos ({trafficSilos.length} Tráfego ·{" "}
            {authoritySilos.length} Autoridade), motor multicanal e inventário de{" "}
            {data.posts.length} posts do WordPress.
          </p>
        </div>

        <button
          type="button"
          disabled={syncing}
          onClick={() => void handleWpSync()}
          className="btn-amber h-10 px-5 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
        >
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} strokeWidth={1.75} />
          <span>{syncing ? "Sincronizando WordPress..." : "Sincronizar WordPress"}</span>
        </button>
      </div>

      {/* WP Sync result / error banners */}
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
            {syncResult.postsFetched} posts lidos · {syncResult.categoriesFound} categorias ·{" "}
            {syncResult.tagsFound} tags ·{" "}
            <strong className="font-medium text-[#F4F7F6]">
              {syncResult.outOfVocabPosts} artigos com categorias fora do vocabulário controlado
            </strong>
            .
          </p>
          {syncResult.outOfVocabCategories.length > 0 && (
            <p className="text-[12px] text-[#F0A868]">
              Categorias fora do padrão detectadas:{" "}
              {syncResult.outOfVocabCategories.join(", ")}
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

      {/* 1. Silo Cards Grid (3 columns; max 6 blurred glass-surface + remaining glass-tile) */}
      <section aria-label="Silos Editoriais" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 items-stretch">
        {data.silos.map((silo, idx) => {
          const isAuthority = silo.role === "autoridade";
          const allowsFaq = silo.schema_rule?.includes("FAQPage permitido");
          return (
            <article
              key={silo.id}
              className={`lg:col-span-4 rounded-[20px] p-5 flex flex-col justify-between gap-3 ${
                idx < 6 ? "glass-surface" : "glass-tile"
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[15px] heading-tight text-[#F4F7F6]">{silo.name}</h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[12px] font-medium shrink-0 ${
                      isAuthority
                        ? "bg-[rgba(215,126,54,0.18)] text-[#F0A868]"
                        : "bg-[#234048] text-[#F4F7F6]"
                    }`}
                  >
                    {isAuthority ? "Autoridade" : "Tráfego"}
                  </span>
                </div>
                {silo.description && (
                  <p className="text-[13px] text-sec line-clamp-2">{silo.description}</p>
                )}
                {silo.hub_url && (
                  <p className="text-[12px] text-sec">
                    Hub{" "}
                    <span className="font-mono-code text-[12px] text-[#F4F7F6]">
                      {silo.hub_url}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-[rgba(255,255,255,0.08)]">
                {allowsFaq ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-[rgba(215,126,54,0.18)] text-[12px] font-medium text-[#F0A868]">
                    FAQPage permitido
                  </span>
                ) : (
                  <span className="text-[12px] text-sec truncate">
                    {silo.schema_rule ?? "BlogPosting"}
                  </span>
                )}
                <span className="text-[12px] text-sec tabular-nums shrink-0">
                  {silo.post_count ?? 0} posts
                </span>
              </div>
            </article>
          );
        })}
      </section>

      {/* 2. Motor Multicanal */}
      <MultichannelGenerator
        silos={data.silos}
        initialTema={initialTema}
        initialUrl={initialUrl}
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
          if (res.ok) await loadContent();
        }}
      />

      {/* 3. Pautas & Caixa de Ideias */}
      <section aria-label="Quadro de Pautas" className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-[18px] leading-[24px] heading-tight text-[#F4F7F6]">
              Pautas &amp; Caixa de Ideias
            </h2>
            <p className="text-[13px] text-sec mt-0.5">
              Regra operacional: <strong className="font-medium text-[#F4F7F6]">sem data = ideia</strong>{" "}
              (Caixa de Ideias);{" "}
              <strong className="font-medium text-[#F4F7F6]">com data = tarefa planejada</strong>{" "}
              (Cadência Ter/Qui).
            </p>
          </div>
        </div>

        {/* Add Pauta Form */}
        <form
          onSubmit={handleAddPauta}
          className="solid-panel p-5 grid grid-cols-1 md:grid-cols-12 gap-3.5"
        >
          <div className="md:col-span-4">
            <label className="block text-[12px] font-medium text-sec mb-1">
              Título da pauta ou ideia *
            </label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Ex.: Quanto custa manter um site WordPress profissional..."
              className="input-dark w-full px-3 py-2 text-[13px]"
            />
          </div>
          <div className="md:col-span-2">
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
          <div className="md:col-span-2">
            <label className="block text-[12px] font-medium text-sec mb-1">
              Consulta-alvo
            </label>
            <input
              type="text"
              value={newQuery}
              onChange={(e) => setNewQuery(e.target.value)}
              placeholder="ex: manutencao wp"
              className="input-dark w-full px-3 py-2 text-[13px]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[12px] font-medium text-sec mb-1">
              Data (vazio = ideia)
            </label>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="input-dark w-full px-2.5 py-2 text-[13px]"
            />
          </div>
          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={savingPauta}
              className="btn-amber w-full h-[38px] px-4 text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>Adicionar</span>
            </button>
          </div>
          <div className="md:col-span-12">
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Notas editoriais opcionais (ex.: alinhar com tabela de preços, incluir caso real...)"
              className="input-dark w-full px-3 py-2 text-[12px]"
            />
          </div>
        </form>

        {/* 2-Column Board */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Planned Tasks (WITH DATE) */}
          <div className="lg:col-span-6 solid-panel p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#D77E36]" />
                <h3 className="text-[15px] heading-tight text-[#F4F7F6]">
                  Tarefas Planejadas ({plannedTasks.length})
                </h3>
              </div>
              <span className="text-[12px] text-sec">sem data = ideia, com data = tarefa</span>
            </div>

            {plannedTasks.length === 0 ? (
              <p className="text-[13px] text-sec py-6 text-center glass-tile rounded-xl">
                Nenhuma pauta agendada. Defina uma data em qualquer item da Caixa de Ideias.
              </p>
            ) : (
              <div className="divide-y divide-[rgba(255,255,255,0.06)]">
                {plannedTasks.map((p) => (
                  <div key={p.id} className="py-3.5 first:pt-1 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[#F4F7F6]">{p.title}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[12px] text-sec tabular-nums">
                          <span className="font-mono-code text-[#F0A868]">
                            {formatDateBr(p.scheduled_date)}
                          </span>
                          {p.silo_name && (
                            <span className="px-2 py-0.5 rounded-full bg-[#234048] text-[#F4F7F6] text-[11px]">
                              {p.silo_name}
                            </span>
                          )}
                          {p.target_query && (
                            <span className="font-mono-code text-[11px] text-[#A8B5B3]">
                              “{p.target_query}”
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeletePauta(p.id)}
                        aria-label="Excluir pauta"
                        className="text-[#A8B5B3] hover:text-[#F0A868] cursor-pointer p-1 shrink-0 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {p.notes && <p className="text-[12px] text-sec">{p.notes}</p>}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <select
                        aria-label="Status da pauta"
                        value={p.status}
                        onChange={(e) =>
                          void handleUpdatePauta(p.id, {
                            status: e.target.value as EditorialPautaRecord["status"],
                          })
                        }
                        className="rounded-full bg-[#234048] border border-[rgba(255,255,255,0.14)] text-[12px] text-[#F4F7F6] px-3 py-1 cursor-pointer focus:outline-none focus:border-[#3E7788]"
                      >
                        <option value="planejada" className="bg-[#0F1B1F]">
                          Planejada
                        </option>
                        <option value="em_producao" className="bg-[#0F1B1F]">
                          Em produção
                        </option>
                        <option value="publicada" className="bg-[#0F1B1F]">
                          Publicada
                        </option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleUpdatePauta(p.id, { scheduled_date: null })}
                        className="text-[12px] text-sec hover:text-[#F0A868] underline cursor-pointer"
                      >
                        Voltar para Caixa de Ideias
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Ideas Box (NO DATE) */}
          <div className="lg:col-span-6 solid-panel p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-[#D77E36]" />
                <h3 className="text-[15px] heading-tight text-[#F4F7F6]">
                  Caixa de Ideias ({ideasBox.length})
                </h3>
              </div>
              <span className="text-[12px] text-sec">sem data = ideia, com data = tarefa</span>
            </div>

            {ideasBox.length === 0 ? (
              <p className="text-[13px] text-sec py-6 text-center glass-tile rounded-xl">
                Caixa de ideias vazia.
              </p>
            ) : (
              <div className="divide-y divide-[rgba(255,255,255,0.06)]">
                {ideasBox.map((p) => (
                  <div key={p.id} className="py-3.5 first:pt-1 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[#F4F7F6]">{p.title}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[12px] text-sec">
                          {p.silo_name && (
                            <span className="px-2 py-0.5 rounded-full bg-[#234048] text-[#F4F7F6] text-[11px]">
                              {p.silo_name}
                            </span>
                          )}
                          {p.target_query && (
                            <span className="font-mono-code text-[11px] text-[#A8B5B3]">
                              “{p.target_query}”
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeletePauta(p.id)}
                        aria-label="Excluir ideia"
                        className="text-[#A8B5B3] hover:text-[#F0A868] cursor-pointer p-1 shrink-0 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {p.notes && <p className="text-[12px] text-sec">{p.notes}</p>}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <label className="text-[12px] text-sec">Agendar para virar tarefa:</label>
                      <input
                        type="date"
                        aria-label="Promover para tarefa"
                        onChange={(e) => {
                          if (e.target.value) {
                            void handleUpdatePauta(p.id, { scheduled_date: e.target.value });
                          }
                        }}
                        className="rounded-[8px] bg-[#0F1B1F] border border-[rgba(255,255,255,0.14)] text-[12px] text-[#F4F7F6] px-2.5 py-1 focus:outline-none focus:border-[#3E7788]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. Inventory Table of 44 Posts */}
      <section aria-label="Inventário WordPress" className="solid-panel p-6 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-[15px] heading-tight text-[#F4F7F6]">
              Inventário WordPress ({filteredPosts.length} de {data.posts.length} posts)
            </h2>
            <p className="text-[12px] text-sec mt-0.5 tabular-nums">
              {outOfVocabCount} artigos com categorias WordPress fora do vocabulário controlado dos silos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[#A8B5B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por título ou slug..."
                className="input-dark pl-8 pr-3 py-1.5 text-[13px] w-60 sm:w-64"
              />
            </div>

            <select
              aria-label="Filtrar por silo"
              value={siloFilter}
              onChange={(e) => setSiloFilter(e.target.value)}
              className="input-dark px-3 py-1.5 text-[12px] cursor-pointer"
            >
              <option value="all" className="bg-[#0F1B1F] text-[#F4F7F6]">
                Todos os silos
              </option>
              {data.silos.map((s) => (
                <option key={s.id} value={s.id} className="bg-[#0F1B1F] text-[#F4F7F6]">
                  {s.name}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 text-[12px] text-[#F4F7F6] px-3 py-1.5 rounded-full glass-tile cursor-pointer select-none tabular-nums">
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
              <tr className="border-b border-[rgba(255,255,255,0.08)] text-[12px] font-medium text-sec">
                <th scope="col" className="py-2.5 pr-3">
                  Data
                </th>
                <th scope="col" className="py-2.5 px-3">
                  Título e Slug
                </th>
                <th scope="col" className="py-2.5 px-3">
                  Silo
                </th>
                <th scope="col" className="py-2.5 px-3">
                  Categoria WP
                </th>
                <th scope="col" className="py-2.5 pl-3">
                  Taxonomia
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(255,255,255,0.06)] text-[13px]">
              {filteredPosts.map((post) => (
                <tr
                  key={post.id}
                  className="table-row-48 hover:bg-white/[0.03] transition-colors"
                >
                  <td className="py-2.5 pr-3 font-mono-code text-[12px] whitespace-nowrap text-sec tabular-nums">
                    {formatDateBr(post.published_at)}
                  </td>
                  <td className="py-2.5 px-3">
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
                    <span className="font-mono-code text-[12px] text-sec block">
                      {post.slug}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <select
                      aria-label={`Silo de ${post.title}`}
                      value={post.silo_id ?? ""}
                      onChange={(e) =>
                        void handleChangePostSilo(
                          post.id,
                          e.target.value || null
                        )
                      }
                      className="rounded-[8px] bg-[#0F1B1F] border border-[rgba(255,255,255,0.14)] text-[12px] text-[#F4F7F6] px-2.5 py-1 cursor-pointer focus:outline-none focus:border-[#3E7788]"
                    >
                      <option value="" className="bg-[#0F1B1F]">
                        Sem silo
                      </option>
                      {data.silos.map((s) => (
                        <option key={s.id} value={s.id} className="bg-[#0F1B1F]">
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex flex-wrap gap-1.5">
                      {post.wp_categories.length === 0 ? (
                        <span className="text-[12px] text-[#A8B5B3]">—</span>
                      ) : (
                        post.wp_categories.map((cat) => (
                          <span
                            key={cat}
                            className="px-2.5 py-0.5 rounded-full bg-[#234048] text-[12px] text-[#F4F7F6]"
                          >
                            {cat}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 pl-3 whitespace-nowrap">
                    {post.out_of_vocab ? (
                      <span className="px-2.5 py-0.5 rounded-full border border-[#D77E36] text-[12px] font-medium text-[#F0A868]">
                        revisar taxonomia
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full glass-tile text-[12px] text-[#F4F7F6]">
                        OK
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function ConteudoPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-[13px] text-sec">
          Carregando silos, motor multicanal e pautas...
        </div>
      }
    >
      <ConteudoPageInner />
    </Suspense>
  );
}
