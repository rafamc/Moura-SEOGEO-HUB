"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  FileJson,
  ListChecks,
  Sparkles,
  Upload,
} from "lucide-react";
import type {
  BridgeImportApplyResult,
  BridgeImportPreview,
  ClaudeActionRecord,
  ClaudeActionStatus,
  ClaudeBridgeLogRecord,
  ClaudeEvaluationRecord,
  ClaudeVeredito,
  SiteRecord,
} from "@/lib/types";

interface BridgeStateResponse {
  evaluations: ClaudeEvaluationRecord[];
  evaluationsByAchadoId: Record<string, ClaudeEvaluationRecord>;
  actions: ClaudeActionRecord[];
  history: ClaudeBridgeLogRecord[];
}

interface ClaudeBridgePanelProps {
  activeSiteId: string;
  activeSite: SiteRecord | null;
}

const VEREDITO_META: Record<
  ClaudeVeredito,
  { label: string; badgeClass: string }
> = {
  util: {
    label: "Útil",
    badgeClass: "bg-outline text-on-surface border border-outline",
  },
  ja_sabia: {
    label: "Já sabia",
    badgeClass: "bg-primary text-on-surface border border-[rgba(255,255,255,0.22)]",
  },
  ruido: {
    label: "Ruído",
    badgeClass: "border border-accent text-accent-text-hover bg-accent/10",
  },
  falso: {
    label: "Falso",
    badgeClass: "bg-accent text-on-accent border border-accent",
  },
};

function formatDateBr(iso: string): string {
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function ClaudeBridgePanel({
  activeSiteId,
  activeSite,
}: ClaudeBridgePanelProps) {
  // Export controls
  const [exportScope, setExportScope] = useState<"active" | "all">("active");
  const [exporting, setExporting] = useState(false);
  const [copying, setCopying] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Import controls
  const [jsonInput, setJsonInput] = useState("");
  const [selectedFilename, setSelectedFilename] = useState("moura-ponte-retorno.json");
  const [validating, setValidating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [preview, setPreview] = useState<BridgeImportPreview | null>(null);
  const [applyFeedback, setApplyFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Saved bridge state (actions, evaluations, history)
  const [bridgeState, setBridgeState] = useState<BridgeStateResponse | null>(null);
  const [updatingActionId, setUpdatingActionId] = useState<string | null>(null);

  const loadBridgeState = useCallback(async () => {
    try {
      const scopeParam = exportScope === "all" ? "all" : String(activeSiteId);
      const res = await fetch(`/api/bridge/state?siteId=${scopeParam}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as BridgeStateResponse;
      setBridgeState(json);
    } catch {
      // ignore transient load error
    }
  }, [activeSiteId, exportScope]);

  useEffect(() => {
    void loadBridgeState();
  }, [loadBridgeState]);

  async function handleExportDownload() {
    setExporting(true);
    setExportFeedback(null);
    try {
      const siteParam = exportScope === "all" ? "all" : String(activeSiteId);
      const res = await fetch(
        `/api/bridge/export?siteId=${siteParam}&download=1`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Falha ao exportar JSON.");
      }
      const filename =
        res.headers.get("X-Bridge-Filename") ||
        `seo-geo_${new Date().toISOString().slice(0, 10)}.json`;
      const text = await res.text();
      const blob = new Blob([text], { type: "application/json;charset=utf-8" });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(blobUrl);

      setExportFeedback({
        ok: true,
        message: `Arquivo ${filename} baixado com dados reais (sem demo, sem segredos).`,
      });
      await loadBridgeState();
    } catch (err) {
      setExportFeedback({
        ok: false,
        message: err instanceof Error ? err.message : "Erro ao baixar JSON.",
      });
    } finally {
      setExporting(false);
    }
  }

  async function handleCopyJson() {
    setCopying(true);
    setExportFeedback(null);
    try {
      const siteParam = exportScope === "all" ? "all" : String(activeSiteId);
      const res = await fetch(
        `/api/bridge/export?siteId=${siteParam}&record=1`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Falha ao gerar JSON.");
      }
      const text = await res.text();
      await navigator.clipboard.writeText(text);
      setExportFeedback({
        ok: true,
        message: "JSON moura-ponte v1 copiado para a área de transferência.",
      });
      await loadBridgeState();
    } catch (err) {
      setExportFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : "Não foi possível copiar o JSON.",
      });
    } finally {
      setCopying(false);
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFilename(file.name);
    setPreview(null);
    setApplyFeedback(null);
    try {
      const text = await file.text();
      setJsonInput(text);
    } catch {
      setApplyFeedback({
        ok: false,
        message: "Não foi possível ler o arquivo selecionado.",
      });
    }
  }

  async function handleValidatePreview() {
    if (!jsonInput.trim()) return;
    setValidating(true);
    setApplyFeedback(null);
    try {
      const res = await fetch("/api/bridge/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payload: jsonInput,
          dryRun: true,
          filename: selectedFilename,
        }),
      });
      const json = (await res.json()) as BridgeImportPreview;
      setPreview(json);
    } catch (err) {
      setPreview({
        valid: false,
        errors: [
          err instanceof Error
            ? err.message
            : "Falha ao validar JSON de retorno.",
        ],
        sourceGeneratedAt: null,
        summary: {
          avaliacoesTotal: 0,
          avaliacoesNovas: 0,
          avaliacoesAtualizacoes: 0,
          avaliacoesDuplicadas: 0,
          avaliacoesNaoEncontradas: 0,
          acoesTotal: 0,
          acoesNovas: 0,
          acoesDuplicadas: 0,
        },
        avaliacoes: [],
        acoes: [],
      });
    } finally {
      setValidating(false);
    }
  }

  async function handleConfirmApply() {
    if (!jsonInput.trim() || !preview?.valid) return;
    setApplying(true);
    setApplyFeedback(null);
    try {
      const res = await fetch("/api/bridge/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payload: jsonInput,
          dryRun: false,
          filename: selectedFilename,
        }),
      });
      const json = (await res.json()) as BridgeImportApplyResult;
      if (!res.ok || !json.applied) {
        setPreview(json);
        setApplyFeedback({
          ok: false,
          message:
            json.errors?.[0] || "Não foi possível aplicar a importação.",
        });
        return;
      }

      const c = json.appliedCounts;
      setApplyFeedback({
        ok: true,
        message: `Importação aplicada: ${c.evaluationsInserted} avaliações novas, ${c.evaluationsUpdated} atualizadas, ${c.evaluationsSkipped} duplicadas ignoradas · ${c.actionsInserted} ações novas, ${c.actionsSkipped} duplicadas ignoradas.`,
      });
      setPreview(null);
      setJsonInput("");
      await loadBridgeState();
    } catch (err) {
      setApplyFeedback({
        ok: false,
        message:
          err instanceof Error ? err.message : "Erro ao aplicar importação.",
      });
    } finally {
      setApplying(false);
    }
  }

  async function handleUpdateActionStatus(
    id: string,
    status: ClaudeActionStatus
  ) {
    setUpdatingActionId(id);
    try {
      const res = await fetch("/api/bridge/state", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        await loadBridgeState();
      }
    } finally {
      setUpdatingActionId(null);
    }
  }

  const actions = bridgeState?.actions ?? [];
  const evaluationsCount = bridgeState?.evaluations.length ?? 0;
  const openActionsCount = actions.filter((a) => a.status !== "concluida").length;

  return (
    <section
      id="ponte-claude"
      aria-label="Ponte JSON com Claude"
      className="glass-surface rounded-[20px] p-6 flex flex-col gap-6"
    >
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl glass-tile flex items-center justify-center shrink-0 mt-0.5">
            <ArrowLeftRight className="h-5 w-5 text-accent-text" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[17px] heading-tight text-on-surface">
                Ponte JSON ↔ Claude (
                <code className="font-mono-code text-[14px] text-accent-text">
                  moura-ponte
                </code>{" "}
                v1)
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-primary border border-[rgba(255,255,255,0.18)] text-[11px] font-medium text-on-surface tabular-nums">
                {evaluationsCount} avaliações · {openActionsCount} ações abertas
              </span>
            </div>
            <p className="text-[13px] text-sec mt-1">
              Exporte achados técnicos e métricas reais (
              <code className="font-mono-code text-[12px] text-accent-text-hover">
                valor: null
              </code>{" "}
              quando não medido) para o Claude, e importe vereditos e ações
              validadas sem sobrescrever nem duplicar o banco local.
            </p>
          </div>
        </div>

        {/* Scope Selector + Export Actions */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Escopo da exportação"
            value={exportScope}
            onChange={(e) =>
              setExportScope(e.target.value as "active" | "all")
            }
            className="input-dark rounded-full text-[12px] px-3.5 py-2 cursor-pointer"
          >
            <option value="active" className="bg-surface text-on-surface">
              Site ativo ({activeSite?.slug ?? `#${activeSiteId}`})
            </option>
            <option value="all" className="bg-surface text-on-surface">
              Todos os sites
            </option>
          </select>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportDownload()}
            className="btn-amber h-9 px-4 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            <span>
              {exporting ? "Exportando..." : "Exportar para o Claude"}
            </span>
          </button>

          <button
            type="button"
            disabled={copying}
            onClick={() => void handleCopyJson()}
            className="btn-secondary h-9 px-4 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{copying ? "Copiando..." : "Copiar JSON"}</span>
          </button>
        </div>
      </div>

      {exportFeedback && (
        <div
          className={`text-[12px] flex items-center gap-2 px-3.5 py-2.5 rounded-xl ${
            exportFeedback.ok
              ? "glass-tile border-outline text-on-surface"
              : "border border-accent/60 bg-accent/15 text-accent-text-hover"
          }`}
        >
          {exportFeedback.ok ? (
            <CheckCircle2 className="h-4 w-4 text-outline shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-accent shrink-0" />
          )}
          <span>{exportFeedback.message}</span>
        </div>
      )}

      {/* Two-Column Body: Import Return (Left) + Validated Actions (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Importar do Claude (moura-ponte-retorno) */}
        <div className="lg:col-span-7 solid-panel p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileJson className="h-4 w-4 text-accent-text" />
              <h3 className="text-[14px] heading-tight text-on-surface">
                Importar do Claude (
                <code className="font-mono-code text-[12px] text-accent-text">
                  moura-ponte-retorno
                </code>
                )
              </h3>
            </div>
            <span className="text-[11px] text-on-surface-variant">
              Idempotente · não-destrutivo
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <label className="flex-1 rounded-xl border border-dashed border-[rgba(255,255,255,0.22)] bg-surface/40 px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:border-[rgba(255,255,255,0.34)] transition-colors">
              <span className="inline-flex items-center gap-2 text-[12px] text-sec truncate">
                <Upload className="h-4 w-4 text-accent-text shrink-0" />
                <span className="truncate">
                  {jsonInput.trim()
                    ? `Arquivo/JSON carregado (${selectedFilename})`
                    : "Selecionar arquivo .json de retorno"}
                </span>
              </span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleFileSelect(e)}
                className="sr-only"
              />
              <span className="px-2.5 py-1 rounded-full bg-primary text-on-surface text-[11px] font-medium shrink-0">
                Escolher .json
              </span>
            </label>
          </div>

          <textarea
            rows={5}
            aria-label="Colar JSON moura-ponte-retorno"
            value={jsonInput}
            onChange={(e) => {
              setJsonInput(e.target.value);
              setPreview(null);
              setApplyFeedback(null);
            }}
            placeholder={`Cole aqui o JSON de retorno gerado pelo Claude...\n{\n  "formato": "moura-ponte-retorno",\n  "versao": 1,\n  "app": "seo-geo",\n  "avaliacoes": [{ "achado_id": "...", "veredito": "util", "nota": "..." }],\n  "acoes": [{ "dominio": "rafaelmoura.net", "acao": "...", "data": "2026-12-11" }]\n}`}
            className="input-dark w-full rounded-xl font-mono-code text-[12px] p-3.5"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-on-surface-variant">
              Valida formato, versão, vereditos e duplicatas antes de gravar.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {jsonInput.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setJsonInput("");
                    setPreview(null);
                    setApplyFeedback(null);
                    setSelectedFilename("moura-ponte-retorno.json");
                  }}
                  className="btn-secondary h-9 px-3.5 text-[12px] cursor-pointer"
                >
                  Limpar
                </button>
              )}
              <button
                type="button"
                disabled={validating || !jsonInput.trim()}
                onClick={() => void handleValidatePreview()}
                className="btn-secondary h-9 px-4 text-[12px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Eye className="h-3.5 w-3.5 text-accent-text" />
                <span>
                  {validating ? "Validando..." : "Validar e Pré-visualizar"}
                </span>
              </button>
            </div>
          </div>

          {/* Preview Result Box */}
          {preview && (
            <div
              className={`rounded-xl p-4 flex flex-col gap-3 ${
                preview.valid
                  ? "glass-tile border-outline"
                  : "border border-accent/70 bg-accent/12"
              }`}
            >
              {!preview.valid ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-[13px] font-medium text-accent-text-hover">
                    <AlertTriangle className="h-4 w-4 text-accent shrink-0" />
                    <span>JSON rejeitado na validação ({preview.errors.length})</span>
                  </div>
                  <ul className="list-disc list-inside text-[12px] text-accent-text-hover space-y-1">
                    {preview.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[13px] font-medium text-on-surface">
                      <Sparkles className="h-4 w-4 text-accent-text" />
                      <span>Pré-visualização pronta (nenhum dado alterado ainda)</span>
                    </div>
                    <span className="text-[11px] font-mono-code text-on-surface-variant">
                      moura-ponte-retorno v1
                    </span>
                  </div>

                  {/* Summary Counters Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 tabular-nums text-[12px]">
                    <div className="rounded-lg bg-surface/70 border border-[rgba(255,255,255,0.08)] p-2.5">
                      <div className="text-on-surface-variant text-[11px]">Avaliações novas</div>
                      <div className="text-[18px] font-medium text-on-surface">
                        {preview.summary.avaliacoesNovas}
                      </div>
                    </div>
                    <div className="rounded-lg bg-surface/70 border border-[rgba(255,255,255,0.08)] p-2.5">
                      <div className="text-on-surface-variant text-[11px]">Atualizações</div>
                      <div className="text-[18px] font-medium text-accent-text">
                        {preview.summary.avaliacoesAtualizacoes}
                      </div>
                    </div>
                    <div className="rounded-lg bg-surface/70 border border-[rgba(255,255,255,0.08)] p-2.5">
                      <div className="text-on-surface-variant text-[11px]">
                        Aval. duplicadas (ignoradas)
                      </div>
                      <div className="text-[18px] font-medium text-sec">
                        {preview.summary.avaliacoesDuplicadas}
                      </div>
                    </div>
                    <div className="rounded-lg bg-surface/70 border border-[rgba(255,255,255,0.08)] p-2.5">
                      <div className="text-on-surface-variant text-[11px]">
                        IDs não encontrados
                      </div>
                      <div
                        className={`text-[18px] font-medium ${
                          preview.summary.avaliacoesNaoEncontradas > 0
                            ? "text-accent-text-hover"
                            : "text-sec"
                        }`}
                      >
                        {preview.summary.avaliacoesNaoEncontradas}
                      </div>
                    </div>
                    <div className="rounded-lg bg-surface/70 border border-[rgba(255,255,255,0.08)] p-2.5">
                      <div className="text-on-surface-variant text-[11px]">Ações novas</div>
                      <div className="text-[18px] font-medium text-on-surface">
                        {preview.summary.acoesNovas}
                      </div>
                    </div>
                    <div className="rounded-lg bg-surface/70 border border-[rgba(255,255,255,0.08)] p-2.5">
                      <div className="text-on-surface-variant text-[11px]">
                        Ações duplicadas (ignoradas)
                      </div>
                      <div className="text-[18px] font-medium text-sec">
                        {preview.summary.acoesDuplicadas}
                      </div>
                    </div>
                  </div>

                  {/* Itemized breakdown */}
                  {(preview.avaliacoes.length > 0 || preview.acoes.length > 0) && (
                    <div className="max-h-48 overflow-y-auto flex flex-col gap-1.5 pr-1 text-[12px]">
                      {preview.avaliacoes.map((ev, idx) => (
                        <div
                          key={`${ev.achado_id}-${idx}`}
                          className="rounded-lg bg-surface/65 border border-[rgba(255,255,255,0.08)] px-3 py-2 flex flex-col gap-1"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                VEREDITO_META[ev.veredito].badgeClass
                              }`}
                            >
                              {VEREDITO_META[ev.veredito].label}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                ev.action === "duplicada"
                                  ? "glass-tile text-on-surface-variant"
                                  : ev.action === "atualizacao"
                                    ? "border border-accent-text/60 text-accent-text"
                                    : "bg-primary text-on-surface"
                              }`}
                            >
                              {ev.action === "duplicada"
                                ? "Duplicada (ignorada)"
                                : ev.action === "atualizacao"
                                  ? "Atualização"
                                  : "Nova"}
                            </span>
                            {!ev.matched && (
                              <span className="px-2 py-0.5 rounded-full border border-accent/60 text-accent-text-hover text-[10px]">
                                ID não encontrado no banco atual
                              </span>
                            )}
                          </div>
                          <div className="font-mono-code text-[11px] text-on-surface break-all">
                            {ev.findingTitle ? `${ev.findingTitle} (${ev.achado_id})` : ev.achado_id}
                          </div>
                          {ev.nota && (
                            <div className="text-[11px] text-sec">{ev.nota}</div>
                          )}
                        </div>
                      ))}

                      {preview.acoes.map((act, idx) => (
                        <div
                          key={`${act.dedupeKey}-${idx}`}
                          className="rounded-lg bg-surface/65 border border-[rgba(255,255,255,0.08)] px-3 py-2 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono-code text-[11px] text-accent-text">
                                {act.dominio}
                              </span>
                              <span className="font-mono-code text-[11px] text-on-surface-variant tabular-nums">
                                {formatDateBr(act.data)}
                              </span>
                            </div>
                            <div className="text-[12px] text-on-surface mt-0.5">
                              {act.acao}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                              act.action === "duplicada"
                                ? "glass-tile text-on-surface-variant"
                                : "bg-outline text-on-surface"
                            }`}
                          >
                            {act.action === "duplicada"
                              ? "Duplicada (ignorada)"
                              : "Ação nova"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPreview(null)}
                      className="btn-secondary h-9 px-4 text-[12px] cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={applying}
                      onClick={() => void handleConfirmApply()}
                      className="btn-amber h-9 px-5 text-[13px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        {applying
                          ? "Aplicando..."
                          : "Confirmar e Aplicar Importação"}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {applyFeedback && (
            <div
              className={`text-[12px] flex items-center gap-2 px-3.5 py-2.5 rounded-xl ${
                applyFeedback.ok
                  ? "glass-tile border-outline text-on-surface"
                  : "border border-accent/60 bg-accent/15 text-accent-text-hover"
              }`}
            >
              {applyFeedback.ok ? (
                <CheckCircle2 className="h-4 w-4 text-outline shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-accent shrink-0" />
              )}
              <span>{applyFeedback.message}</span>
            </div>
          )}
        </div>

        {/* Ações Validadas pelo Claude */}
        <div className="lg:col-span-5 solid-panel p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-accent-text" />
              <h3 className="text-[14px] heading-tight text-on-surface tabular-nums">
                Ações Validadas pelo Claude ({actions.length})
              </h3>
            </div>
            <span className="text-[11px] text-on-surface-variant">
              {exportScope === "all" ? "Todos os sites" : activeSite?.slug ?? "Site ativo"}
            </span>
          </div>

          {actions.length === 0 ? (
            <div className="rounded-xl glass-tile p-5 text-[12px] text-sec leading-relaxed">
              Nenhuma ação importada ainda para este escopo. Exporte o JSON{" "}
              <code className="font-mono-code text-accent-text">moura-ponte</code>{" "}
              para o Claude e importe o arquivo{" "}
              <code className="font-mono-code text-accent-text">
                moura-ponte-retorno
              </code>{" "}
              para registrar aqui as decisões validadas.
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5 max-h-[360px] overflow-y-auto pr-1">
              {actions.map((act) => (
                <li
                  key={act.id}
                  className="rounded-xl glass-tile p-3.5 flex flex-col gap-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-code text-[11px] text-accent-text">
                      {act.dominio}
                    </span>
                    <span className="font-mono-code text-[11px] text-on-surface-variant tabular-nums">
                      {formatDateBr(act.action_date)}
                    </span>
                  </div>

                  <p
                    className={`text-[13px] leading-relaxed ${
                      act.status === "concluida"
                        ? "line-through text-on-surface-variant"
                        : "text-on-surface"
                    }`}
                  >
                    {act.acao}
                  </p>

                  {/* 3-State Status Toggle */}
                  <div className="p-0.5 rounded-full bg-surface/70 border border-[rgba(255,255,255,0.10)] inline-flex items-center self-start">
                    {(
                      [
                        { key: "aberta", label: "Aberta", icon: Clock },
                        { key: "em_andamento", label: "Em andamento", icon: Sparkles },
                        { key: "concluida", label: "Concluída", icon: Check },
                      ] as const
                    ).map((st) => {
                      const Icon = st.icon;
                      const isActive = act.status === st.key;
                      return (
                        <button
                          key={st.key}
                          type="button"
                          disabled={updatingActionId === act.id}
                          onClick={() =>
                            void handleUpdateActionStatus(act.id, st.key)
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors duration-150 disabled:opacity-60 ${
                            isActive
                              ? st.key === "em_andamento"
                                ? "bg-accent text-on-accent"
                                : st.key === "concluida"
                                  ? "bg-outline text-on-surface"
                                  : "bg-primary text-on-surface border border-[rgba(255,255,255,0.18)]"
                              : "text-sec hover:text-on-surface"
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          <span>{st.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Compact Recent Bridge Log */}
          {bridgeState && bridgeState.history.length > 0 && (
            <div className="pt-3 border-t border-[rgba(255,255,255,0.08)] flex flex-col gap-2">
              <span className="text-[11px] uppercase tracking-wider text-on-surface-variant">
                Últimas trocas da ponte
              </span>
              <div className="flex flex-wrap gap-1.5">
                {bridgeState.history.slice(0, 4).map((h) => (
                  <span
                    key={h.id}
                    className="px-2.5 py-1 rounded-full bg-surface/70 border border-[rgba(255,255,255,0.10)] text-[11px] text-sec inline-flex items-center gap-1.5"
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        h.direction === "export" ? "bg-accent-text" : "bg-outline"
                      }`}
                    />
                    <span className="uppercase text-[10px] text-on-surface-variant">
                      {h.direction === "export" ? "EXP" : "IMP"}
                    </span>
                    <span className="font-mono-code text-on-surface truncate max-w-[150px]">
                      {h.filename}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
