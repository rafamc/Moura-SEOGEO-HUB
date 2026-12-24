"use client";

import React, { useState } from "react";
import { AlertTriangle, ChevronDown, Megaphone, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import type { SiloRecord } from "@/lib/types";
import { MAX_SITE_CTAS, type SiteCta } from "@/lib/site-ctas";
import { isValidPaletteHex, type SitePalette } from "@/lib/verticals/content-template";

const PALETTE_FIELDS: Array<{ key: "primary" | "accent" | "dark"; label: string; hint: string }> = [
  { key: "primary", label: "Cor base", hint: "capa e fechamento" },
  { key: "accent", label: "Destaque", hint: "títulos de atenção e botão" },
  { key: "dark", label: "Fundo escuro", hint: "slides do miolo" },
];

/**
 * Configuração editorial do site ativo: silos (com vocabulário controlado) e CTAs.
 * Tudo grava só no site ativo — nada é compartilhado entre clientes.
 */

interface SiloDraft {
  id: string | null;
  name: string;
  slug: string;
  role: "trafego" | "autoridade";
  hub_url: string;
  schema_rule: string;
  description: string;
}

const EMPTY_SILO: SiloDraft = {
  id: null,
  name: "",
  slug: "",
  role: "trafego",
  hub_url: "",
  schema_rule: "BlogPosting padrão (sem FAQPage)",
  description: "",
};

const EMPTY_CTA: SiteCta = { id: "", label: "", url: "", copy: "" };

function newCtaId(label: string): string {
  const base = label
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return `${base || "cta"}-${Date.now().toString(36)}`;
}

export function EditorialSetup({
  siteId,
  siteSlug,
  verticalLabel,
  silos,
  ctas,
  palette,
  onChanged,
}: {
  siteId: string;
  siteSlug: string;
  verticalLabel: string;
  silos: SiloRecord[];
  ctas: SiteCta[];
  palette: SitePalette | null;
  onChanged: () => Promise<void> | void;
}) {
  const needsSetup = silos.length === 0 || ctas.length === 0;
  const [open, setOpen] = useState(needsSetup);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [siloDraft, setSiloDraft] = useState<SiloDraft | null>(null);
  const [ctaDraft, setCtaDraft] = useState<SiteCta | null>(null);
  const [palDraft, setPalDraft] = useState({
    primary: palette?.primary ?? "",
    accent: palette?.accent ?? "",
    dark: palette?.dark ?? "",
    font: palette?.font ?? "",
  });
  const palValid = PALETTE_FIELDS.every((f) => isValidPaletteHex(palDraft[f.key]));

  async function call(url: string, init: RequestInit, okMsg: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init });
      const json = (await res.json().catch(() => ({}))) as { error?: string; created?: number };
      if (!res.ok) throw new Error(json.error || "Falha ao salvar.");
      setNotice(typeof json.created === "number" ? okMsg.replace("{n}", String(json.created)) : okMsg);
      await onChanged();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function seedDefaults() {
    await call(
      "/api/silos",
      { method: "POST", body: JSON.stringify({ siteId, action: "seed_defaults" }) },
      `{n} silo(s) padrão da vertical ${verticalLabel} criados.`
    );
  }

  async function saveSilo() {
    if (!siloDraft) return;
    const silo = {
      name: siloDraft.name,
      slug: siloDraft.slug,
      role: siloDraft.role,
      hub_url: siloDraft.hub_url,
      schema_rule: siloDraft.schema_rule,
      description: siloDraft.description,
    };
    const ok = siloDraft.id
      ? await call("/api/silos", { method: "PATCH", body: JSON.stringify({ siteId, id: siloDraft.id, silo }) }, "Silo atualizado.")
      : await call("/api/silos", { method: "POST", body: JSON.stringify({ siteId, silo }) }, "Silo criado.");
    if (ok) setSiloDraft(null);
  }

  async function deleteSilo(s: SiloRecord) {
    const msg = `Excluir o silo "${s.name}"? Os ${s.post_count ?? 0} post(s) e ${s.pauta_count ?? 0} pauta(s) dele ficam "sem silo".`;
    if (!window.confirm(msg)) return;
    await call(`/api/silos?siteId=${encodeURIComponent(siteId)}&id=${encodeURIComponent(s.id)}`, { method: "DELETE" }, "Silo excluído.");
  }

  async function putCtas(next: SiteCta[], okMsg: string) {
    return call("/api/sites/ctas", { method: "PUT", body: JSON.stringify({ siteId, ctas: next }) }, okMsg);
  }

  async function saveCta() {
    if (!ctaDraft) return;
    const exists = ctaDraft.id && ctas.some((c) => c.id === ctaDraft.id);
    const item: SiteCta = { ...ctaDraft, id: ctaDraft.id || newCtaId(ctaDraft.label) };
    const next = exists ? ctas.map((c) => (c.id === item.id ? item : c)) : [...ctas, item];
    const ok = await putCtas(next, exists ? "CTA atualizado." : "CTA cadastrado.");
    if (ok) setCtaDraft(null);
  }

  async function deleteCta(c: SiteCta) {
    if (!window.confirm(`Excluir o CTA "${c.label}"?`)) return;
    await putCtas(
      ctas.filter((x) => x.id !== c.id),
      "CTA excluído."
    );
  }

  async function savePalette() {
    await call(
      "/api/sites/palette",
      { method: "PUT", body: JSON.stringify({ siteId, palette: { ...palDraft, font: palDraft.font.trim() || undefined } }) },
      "Paleta salva. O carrossel do Gerador já usa estas cores."
    );
  }

  const label = "block text-[12px] font-medium text-sec mb-1.5";
  const input = "input-dark w-full px-3 py-2 text-[13px]";

  return (
    <section aria-label="Configuração editorial do site" className="solid-panel rf-card p-6 flex flex-col gap-5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex items-center justify-between gap-4 text-left cursor-pointer"
      >
        <div>
          <p className="rf-label text-on-surface-variant mb-1.5">Configuração · {siteSlug}</p>
          <h2 className="text-[22px] font-normal text-on-surface">Silos e CTAs deste site</h2>
          <div className="h-px w-12 bg-accent mt-2" />
          <p className="text-[13px] text-sec mt-2.5">
            {silos.length} silo(s) · {ctas.length} CTA(s) · {palette ? "paleta definida" : "sem paleta"}. Os silos viram o vocabulário controlado do Sincronizar
            WordPress; os CTAs fecham os textos do Gerador multicanal.
          </p>
        </div>
        <ChevronDown className={`h-5 w-5 text-sec shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <>
          {error && (
            <div role="alert" className="rounded-xl border border-accent/50 bg-accent/10 px-4 py-2.5 text-[13px] text-accent-text flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {notice && <p className="text-[12px] font-medium text-positive">{notice}</p>}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* SILOS */}
            <div className="glass-2 p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[15px] heading-tight text-on-surface">Silos</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void seedDefaults()}
                    className="btn-secondary h-9 px-3 text-[12px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    title={`Cria os silos padrão da vertical ${verticalLabel} que ainda não existem neste site`}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-accent-text" />
                    <span>Criar silos padrão da vertical</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setSiloDraft({ ...EMPTY_SILO })}
                    className="btn-amber h-9 px-3 text-[12px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Novo silo</span>
                  </button>
                </div>
              </div>

              {silos.length === 0 && !siloDraft && (
                <p className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-[13px] text-accent-text">
                  Este site ainda não tem silos. Use <strong>Criar silos padrão da vertical</strong> ({verticalLabel}) e
                  depois ajuste nomes e hubs.
                </p>
              )}

              {silos.length > 0 && (
                <ul className="flex flex-col divide-y divide-white/[.06]">
                  {silos.map((s) => (
                    <li key={s.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-medium text-on-surface">{s.name}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                              s.role === "autoridade" ? "bg-accent/15 text-accent-text" : "bg-primary text-positive"
                            }`}
                          >
                            {s.role === "autoridade" ? "Autoridade" : "Tráfego"}
                          </span>
                        </div>
                        <p className="text-[12px] text-sec truncate">
                          <span className="font-mono-code">{s.slug}</span> · hub{" "}
                          <span className="font-mono-code">{s.hub_url || "—"}</span> · {s.schema_rule || "sem regra"}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Editar silo ${s.name}`}
                          onClick={() =>
                            setSiloDraft({
                              id: s.id,
                              name: s.name,
                              slug: s.slug,
                              role: s.role,
                              hub_url: s.hub_url ?? "",
                              schema_rule: s.schema_rule ?? "",
                              description: s.description ?? "",
                            })
                          }
                          className="p-1.5 rounded-lg text-sec hover:text-on-surface hover:bg-white/[.06] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Excluir silo ${s.name}`}
                          onClick={() => void deleteSilo(s)}
                          className="p-1.5 rounded-lg text-sec hover:text-accent-text hover:bg-white/[.06] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {siloDraft && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveSilo();
                  }}
                  className="rounded-xl bg-surface-deep/70 border border-white/[.08] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  <div className="sm:col-span-2 flex items-center justify-between">
                    <span className="text-[13px] font-medium text-on-surface">
                      {siloDraft.id ? "Editar silo" : "Novo silo"}
                    </span>
                    <button type="button" aria-label="Fechar" onClick={() => setSiloDraft(null)} className="text-sec hover:text-on-surface cursor-pointer">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div>
                    <label htmlFor="silo-name" className={label}>Nome (= categoria no WordPress)</label>
                    <input id="silo-name" required value={siloDraft.name} onChange={(e) => setSiloDraft({ ...siloDraft, name: e.target.value })} className={input} />
                  </div>
                  <div>
                    <label htmlFor="silo-slug" className={label}>Slug (vazio = gerado do nome)</label>
                    <input id="silo-slug" value={siloDraft.slug} onChange={(e) => setSiloDraft({ ...siloDraft, slug: e.target.value })} className={`${input} font-mono-code text-[12px]`} />
                  </div>
                  <div>
                    <label htmlFor="silo-role" className={label}>Papel</label>
                    <select id="silo-role" value={siloDraft.role} onChange={(e) => setSiloDraft({ ...siloDraft, role: e.target.value as SiloDraft["role"] })} className={`${input} cursor-pointer`}>
                      <option value="trafego" className="bg-surface">Tráfego</option>
                      <option value="autoridade" className="bg-surface">Autoridade</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="silo-hub" className={label}>Hub (página pilar)</label>
                    <input id="silo-hub" placeholder="/servicos/" value={siloDraft.hub_url} onChange={(e) => setSiloDraft({ ...siloDraft, hub_url: e.target.value })} className={`${input} font-mono-code text-[12px]`} />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="silo-schema" className={label}>Regra de schema (escreva &quot;FAQPage permitido&quot; ou &quot;sem FAQPage&quot;)</label>
                    <input id="silo-schema" value={siloDraft.schema_rule} onChange={(e) => setSiloDraft({ ...siloDraft, schema_rule: e.target.value })} className={input} />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="silo-desc" className={label}>Descrição</label>
                    <input id="silo-desc" value={siloDraft.description} onChange={(e) => setSiloDraft({ ...siloDraft, description: e.target.value })} className={input} />
                  </div>
                  <div className="sm:col-span-2 flex justify-end gap-2">
                    <button type="button" onClick={() => setSiloDraft(null)} className="btn-secondary h-9 px-4 text-[12px] cursor-pointer">Cancelar</button>
                    <button type="submit" disabled={busy || !siloDraft.name.trim()} className="btn-amber h-9 px-4 text-[12px] cursor-pointer disabled:opacity-50">
                      {busy ? "Salvando..." : "Salvar silo"}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* CTAs */}
            <div className="glass-2 p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[15px] heading-tight text-on-surface">CTAs</h3>
                <button
                  type="button"
                  disabled={busy || ctas.length >= MAX_SITE_CTAS}
                  onClick={() => setCtaDraft({ ...EMPTY_CTA })}
                  className="btn-amber h-9 px-3 text-[12px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Novo CTA</span>
                </button>
              </div>

              {ctas.length === 0 && !ctaDraft && (
                <p className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-[13px] text-accent-text">
                  Cadastre um CTA para este site. Sem CTA, o Gerador multicanal deixa o fechamento em branco.
                </p>
              )}

              {ctas.length > 0 && (
                <ul className="flex flex-col divide-y divide-white/[.06]">
                  {ctas.map((c) => (
                    <li key={c.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0 flex gap-2.5">
                        <Megaphone className="h-4 w-4 text-accent-text mt-0.5 shrink-0" strokeWidth={1.5} />
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-on-surface">{c.label}</p>
                          <p className="text-[12px] text-sec font-mono-code truncate">{c.url}</p>
                          {c.copy && <p className="text-[12px] text-sec line-clamp-2">{c.copy}</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" aria-label={`Editar CTA ${c.label}`} onClick={() => setCtaDraft({ ...c })} className="p-1.5 rounded-lg text-sec hover:text-on-surface hover:bg-white/[.06] cursor-pointer">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" aria-label={`Excluir CTA ${c.label}`} onClick={() => void deleteCta(c)} className="p-1.5 rounded-lg text-sec hover:text-accent-text hover:bg-white/[.06] cursor-pointer">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {ctaDraft && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveCta();
                  }}
                  className="rounded-xl bg-surface-deep/70 border border-white/[.08] p-4 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-on-surface">{ctaDraft.id ? "Editar CTA" : "Novo CTA"}</span>
                    <button type="button" aria-label="Fechar" onClick={() => setCtaDraft(null)} className="text-sec hover:text-on-surface cursor-pointer">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div>
                    <label htmlFor="cta-label" className={label}>Rótulo</label>
                    <input id="cta-label" required placeholder="Ex.: Agendar primeira sessão" value={ctaDraft.label} onChange={(e) => setCtaDraft({ ...ctaDraft, label: e.target.value })} className={input} />
                  </div>
                  <div>
                    <label htmlFor="cta-url" className={label}>URL (https://, /caminho/, mailto: ou tel:)</label>
                    <input id="cta-url" required value={ctaDraft.url} onChange={(e) => setCtaDraft({ ...ctaDraft, url: e.target.value })} className={`${input} font-mono-code text-[12px]`} />
                  </div>
                  <div>
                    <label htmlFor="cta-copy" className={label}>Frase de fechamento</label>
                    <textarea id="cta-copy" rows={3} value={ctaDraft.copy} onChange={(e) => setCtaDraft({ ...ctaDraft, copy: e.target.value })} className={`${input} resize-y`} />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setCtaDraft(null)} className="btn-secondary h-9 px-4 text-[12px] cursor-pointer">Cancelar</button>
                    <button type="submit" disabled={busy || !ctaDraft.label.trim() || !ctaDraft.url.trim()} className="btn-amber h-9 px-4 text-[12px] cursor-pointer disabled:opacity-50">
                      {busy ? "Salvando..." : "Salvar CTA"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* PALETA */}
          <form
            className="glass-2 p-5 flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void savePalette();
            }}
          >
            <div>
              <h3 className="text-[15px] heading-tight text-on-surface">Paleta do site</h3>
              <p className="text-[12px] text-sec mt-1">
                Cores da marca deste site, usadas nas instruções do carrossel. Sem paleta, o Gerador mostra marcadores neutros.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-end">
              {PALETTE_FIELDS.map((f) => (
                <div key={f.key}>
                  <label htmlFor={`pal-${f.key}`} className={label}>
                    {f.label} <span className="font-normal opacity-70">· {f.hint}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label={`${f.label} (seletor)`}
                      value={isValidPaletteHex(palDraft[f.key]) ? palDraft[f.key] : "#000000"}
                      onChange={(e) => setPalDraft({ ...palDraft, [f.key]: e.target.value.toUpperCase() })}
                      className="h-9 w-10 rounded-lg border border-white/[.12] bg-transparent cursor-pointer shrink-0"
                    />
                    <input
                      id={`pal-${f.key}`}
                      placeholder="#RRGGBB"
                      value={palDraft[f.key]}
                      onChange={(e) => setPalDraft({ ...palDraft, [f.key]: e.target.value.trim() })}
                      className={`${input} font-mono-code text-[12px]`}
                    />
                  </div>
                </div>
              ))}
              <div>
                <label htmlFor="pal-font" className={label}>Fonte dos títulos <span className="font-normal opacity-70">· opcional</span></label>
                <input id="pal-font" placeholder="Ex.: Geist 500" value={palDraft.font} onChange={(e) => setPalDraft({ ...palDraft, font: e.target.value })} className={input} />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={busy || !palValid} className="btn-amber h-9 px-4 text-[12px] cursor-pointer disabled:opacity-50">
                {busy ? "Salvando..." : "Salvar paleta"}
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  );
}
