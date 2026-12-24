"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Layers,
  Loader2,
  Mail,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import type { SiteRecord } from "@/lib/types";
import { getVerticalDefinition } from "@/lib/verticals/registry";
import { useAppContext } from "./AppProvider";

interface SiteMemberView {
  site_id: string;
  user_id: string;
  access_level: "viewer" | "editor";
  created_at: string;
  email: string;
  full_name: string | null;
  role: "admin" | "client";
}

interface SiteAccessOverviewItem {
  id: string;
  slug: string;
  name: string;
  domain: string;
  site_type: "proprio" | "cliente";
  business_vertical: string;
  member_count: number;
}

export function SiteMembersPanel({ site }: { site: SiteRecord }) {
  const { role, setActiveSiteId } = useAppContext();
  const isAdmin = role === "admin";

  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<SiteMemberView[]>([]);
  const [sitesOverview, setSitesOverview] = useState<SiteAccessOverviewItem[]>([]);

  // Invite form state
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [accessLevel, setAccessLevel] = useState<"viewer" | "editor">("viewer");
  const [mode, setMode] = useState<"invite" | "password">("invite");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    text: string;
    magicLinkUrl?: string | null;
    loginUrl?: string;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/sites/members?siteId=${site.id}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        members: SiteMemberView[];
        sitesOverview: SiteAccessOverviewItem[];
      };
      setMembers(json.members || []);
      setSitesOverview(json.sitesOverview || []);
    } finally {
      setLoading(false);
    }
  }, [site.id, isAdmin]);

  useEffect(() => {
    setFeedback(null);
    setCopiedLink(false);
    void loadMembers();
  }, [loadMembers]);

  if (!isAdmin) return null;

  async function handleInviteSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    setCopiedLink(false);

    try {
      const res = await fetch("/api/sites/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: site.id,
          email: email.trim(),
          fullName: fullName.trim() || undefined,
          accessLevel,
          mode,
          password: mode === "password" ? password : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: json.error || "Não foi possível vincular o cliente.",
        });
        return;
      }

      setFeedback({
        type: "ok",
        text: json.deliveryNote || `Cliente ${email.trim()} vinculado a ${site.slug}.`,
        magicLinkUrl: json.magicLinkUrl || null,
        loginUrl: json.loginUrl,
      });
      setEmail("");
      setFullName("");
      setPassword("");
      await loadMembers();
    } catch {
      setFeedback({
        type: "error",
        text: "Falha de rede ao vincular cliente.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemoveMember(userId: string) {
    setRemovingId(userId);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/sites/members?siteId=${encodeURIComponent(site.id)}&userId=${encodeURIComponent(userId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setFeedback({
          type: "ok",
          text: `Vínculo de acesso removido de ${site.slug}.`,
        });
        await loadMembers();
      }
    } finally {
      setRemovingId(null);
    }
  }

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // ignore
    }
  }

  const activeVerticalDef = getVerticalDefinition(site.business_vertical);

  return (
    <section
      id="gestao-clientes"
      aria-label="Gestão de Clientes e Acessos RLS"
      className="glass-surface rounded-[20px] p-6 flex flex-col gap-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl glass-tile flex items-center justify-center shrink-0">
            <Users className="h-5 w-5 text-accent-text" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[17px] heading-tight text-on-surface">
                Gestão de Clientes &amp; Acessos (RLS)
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-primary border border-[rgba(255,255,255,0.16)] text-[11px] font-medium text-positive inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" />
                <span>Somente Admin</span>
              </span>
            </div>
            <p className="text-[13px] text-sec mt-0.5">
              Convide e vincule clientes ao próprio{" "}
              <code className="font-mono-code text-[12px] text-accent-text">site_id</code>. Cada
              usuário <code className="font-mono-code text-[12px] text-on-surface">client</code>{" "}
              enxerga apenas o próprio site (Visão Cliente, Auditoria, Looker e botão Conectar
              Google OAuth).
            </p>
          </div>
        </div>
      </div>

      {/* Pilot Sites Overview Strip */}
      {sitesOverview.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {sitesOverview.map((s) => {
            const vDef = getVerticalDefinition(s.business_vertical);
            const isSelected = s.id === site.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSiteId(s.id)}
                className={`rounded-xl p-3.5 text-left border transition-colors cursor-pointer flex flex-col gap-1.5 ${
                  isSelected
                    ? "bg-primary border-accent"
                    : "solid-panel border-[rgba(255,255,255,0.10)] hover:border-[rgba(255,255,255,0.24)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-on-surface truncate">{s.slug}</span>
                  <span className="px-2 py-0.5 rounded-full glass-tile text-[11px] text-accent-text tabular-nums shrink-0">
                    {s.member_count} cliente(s)
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-positive">
                  <Layers className="h-3 w-3 shrink-0" />
                  <span className="truncate">{vDef.label}</span>
                  <span className="text-on-surface-variant">
                    · {s.site_type === "proprio" ? "Próprio" : "Cliente"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-[14px] px-4 py-3.5 border text-[13px] flex flex-col gap-2.5 ${
            feedback.type === "ok"
              ? "bg-positive/10 border-positive/30 text-positive"
              : "bg-accent/15 border-accent/50 text-on-surface"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {feedback.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 text-positive shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-accent-text shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>

          {feedback.magicLinkUrl && (
            <div className="rounded-xl bg-surface/80 border border-white/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-[11px] font-medium uppercase tracking-wider text-positive">
                  Link mágico de 1º acesso (pronto para WhatsApp)
                </div>
                <div className="font-mono-code text-[11px] text-on-surface truncate mt-0.5">
                  {feedback.magicLinkUrl}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(feedback.magicLinkUrl!)}
                className="btn-secondary h-8 px-3 text-[12px] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 text-positive" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-accent-text" />
                )}
                <span>{copiedLink ? "Copiado!" : "Copiar Link"}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Split: Invite Form + Linked Members List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Invite / Link Client Form */}
        <form
          onSubmit={handleInviteSubmit}
          className="lg:col-span-6 solid-panel p-5 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] heading-tight text-on-surface flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-accent" />
              <span>Vincular cliente em {site.slug}</span>
            </h3>
            <span className="text-[11px] text-on-surface-variant">{activeVerticalDef.shortLabel}</span>
          </div>

          {/* Mode Toggle */}
          <div className="p-1 rounded-full glass-tile grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => setMode("invite")}
              className={`py-1.5 px-3 rounded-full text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                mode === "invite"
                  ? "bg-primary border border-[rgba(255,255,255,0.20)] text-on-surface"
                  : "text-sec hover:text-on-surface"
              }`}
            >
              <Mail className="h-3.5 w-3.5 text-accent-text" />
              <span>Convite / Magic Link</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("password")}
              className={`py-1.5 px-3 rounded-full text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                mode === "password"
                  ? "bg-primary border border-[rgba(255,255,255,0.20)] text-on-surface"
                  : "text-sec hover:text-on-surface"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5 text-positive" />
              <span>Definir Senha Inicial</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="member-email" className="block text-[12px] font-medium text-sec mb-1">
                E-mail do cliente *
              </label>
              <input
                id="member-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ex.: contato@cliente.com.br"
                className="input-dark w-full px-3.5 py-2 text-[13px]"
              />
            </div>

            <div>
              <label htmlFor="member-name" className="block text-[12px] font-medium text-sec mb-1">
                Nome do responsável
              </label>
              <input
                id="member-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ex.: Aline Francis"
                className="input-dark w-full px-3.5 py-2 text-[13px]"
              />
            </div>

            <div>
              <label htmlFor="member-level" className="block text-[12px] font-medium text-sec mb-1">
                Permissão no site
              </label>
              <select
                id="member-level"
                value={accessLevel}
                onChange={(e) => setAccessLevel(e.target.value as "viewer" | "editor")}
                className="input-dark w-full px-3 py-2 text-[13px] cursor-pointer"
              >
                <option value="viewer" className="bg-surface text-on-surface">
                  Visualizador (padrão piloto)
                </option>
                <option value="editor" className="bg-surface text-on-surface">
                  Editor (pode conectar OAuth)
                </option>
              </select>
            </div>

            {mode === "password" && (
              <div className="sm:col-span-2">
                <label
                  htmlFor="member-password"
                  className="block text-[12px] font-medium text-sec mb-1"
                >
                  Senha inicial (mín. 8 caracteres) *
                </label>
                <input
                  id="member-password"
                  type="text"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Defina uma senha inicial para enviar ao cliente"
                  className="input-dark w-full px-3.5 py-2 font-mono-code text-[13px]"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || !email.trim()}
            className="btn-amber h-10 px-4 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 self-start"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            <span>
              {submitting
                ? "Vinculando..."
                : mode === "invite"
                  ? "Convidar e Vincular Cliente"
                  : "Criar Acesso e Vincular Cliente"}
            </span>
          </button>
        </form>

        {/* Linked Members Table */}
        <div className="lg:col-span-6 solid-panel p-5 flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[14px] heading-tight text-on-surface">
              Membros com acesso a{" "}
              <span className="font-mono-code text-accent-text">{site.slug}</span>
            </h3>
            <span className="text-[12px] text-on-surface-variant tabular-nums">
              {members.length} vinculado(s)
            </span>
          </div>

          {loading ? (
            <div className="py-6 text-center text-[13px] text-sec">
              Carregando membros vinculados...
            </div>
          ) : members.length === 0 ? (
            <div className="glass-tile rounded-xl p-5 text-[13px] text-sec leading-relaxed">
              Nenhum cliente vinculado a <strong className="text-on-surface">{site.slug}</strong>{" "}
              ainda. Somente você (<code className="font-mono-code text-[12px]">admin</code>)
              enxerga este site. Use o formulário ao lado para convidar o responsável.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {members.map((m) => (
                <div
                  key={m.user_id}
                  className="glass-tile rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-medium text-on-surface truncate">
                        {m.full_name || m.email}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-primary text-[10px] font-medium text-positive">
                        {m.role} · {m.access_level}
                      </span>
                    </div>
                    <div className="font-mono-code text-[12px] text-on-surface-variant truncate mt-0.5">
                      {m.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={removingId === m.user_id}
                    onClick={() => void handleRemoveMember(m.user_id)}
                    aria-label={`Remover acesso de ${m.email}`}
                    title="Remover acesso deste site"
                    className="p-2 rounded-full text-on-surface-variant hover:text-accent-text hover:bg-white/5 cursor-pointer disabled:opacity-40 shrink-0"
                  >
                    {removingId === m.user_id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
