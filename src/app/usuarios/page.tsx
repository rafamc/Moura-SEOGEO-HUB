"use client";

import React, { useCallback, useEffect, useState } from "react";
import { KeyRound, Mail, Plus,ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { useAppContext } from "@/components/AppProvider";
import { HelpTooltip } from "@/components/HelpTooltip";
import type { HubUserView } from "@/app/api/users/route";

type SiteOption = { id: string; slug: string; name: string };
type Notice = { type: "ok" | "error"; text: string } | null;

/** Senha inicial legível (sem 0/O, 1/l) para mandar pelo WhatsApp. */
function generatePassword(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint32Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

function formatDate(iso: string | null): string {
  if (!iso) return "nunca";
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export default function UsuariosPage() {
  const { role, authLoading } = useAppContext();
  const [users, setUsers] = useState<HubUserView[]>([]);
  const [sites, setSites] = useState<SiteOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);

  // Formulário "Novo usuário"
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [siteId, setSiteId] = useState("");
  const [accessLevel, setAccessLevel] = useState<"viewer" | "editor">("editor");
  const [password, setPassword] = useState(generatePassword);

  // Ações por usuário
  const [pwdEdit, setPwdEdit] = useState<{ userId: string; value: string } | null>(null);
  const [addSite, setAddSite] = useState<{ userId: string; siteId: string } | null>(null);
  // Resultado do envio do link, mostrado no cartão de cada usuário
  const [sendResult, setSendResult] = useState<Record<string, Notice>>({});

  async function sendAccess(userId: string, userEmail: string) {
    if (!confirm(`Enviar um e-mail com link de acesso para ${userEmail}?`)) return;
    setBusy(true);
    setSendResult((cur) => ({ ...cur, [userId]: null }));
    let result: Notice;
    try {
      const res = await fetch("/api/users/send-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao enviar.");
      const hora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      result = { type: "ok", text: `Enviado às ${hora}.` };
    } catch (err) {
      result = { type: "error", text: `Falhou. ${err instanceof Error ? err.message : String(err)}` };
    }
    setSendResult((cur) => ({ ...cur, [userId]: result }));
    setBusy(false);
  }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/users", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao carregar usuários.");
      setUsers(json.users);
      setSites(json.sites);
      setSiteId((cur) => cur || json.sites[0]?.id || "");
    } catch (err) {
      setNotice({ type: "error", text: err instanceof Error ? err.message : String(err) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (role === "admin") load();
  }, [role, load]);

  /** Cria (ou reaproveita) o usuário e vincula ao site — rota que já existia. */
  async function linkToSite(params: {
    siteId: string;
    email: string;
    fullName?: string;
    accessLevel: "viewer" | "editor";
    password?: string;
  }) {
    const res = await fetch("/api/sites/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...params,
        mode: params.password ? "password" : "invite",
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Erro ao vincular usuário.");
    return json as { deliveryNote: string; loginUrl: string };
  }

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setNotice(null);
    try {
      const text = await action();
      setNotice({ type: "ok", text });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      const r = await linkToSite({ siteId, email, fullName, accessLevel, password });
      const sentPassword = password;
      setEmail("");
      setFullName("");
      setPassword(generatePassword());
      return `${r.deliveryNote} Senha inicial: ${sentPassword}`;
    });
  }

  if (authLoading || role !== "admin") {
    return (
      <div className="solid-panel p-8 text-center text-[13px] text-sec">
        {authLoading ? "Carregando..." : "Acesso restrito ao administrador."}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-2">
        <p className="rf-label text-on-surface-variant">Administração</p>
        <h1 className="rf-display text-on-surface"><em className="accent-word">Usuários</em></h1>
        <p className="text-[14px] text-sec max-w-[680px]">
          Todas as pessoas com acesso ao Hub, em todos os sites. Crie um acesso com senha inicial,
          vincule a mais sites ou troque a senha.
        </p>
      </section>

      {notice && (
        <div
          className={`rounded-[14px] px-4 py-3 border text-[13px] ${
            notice.type === "ok"
              ? "border-positive/30 bg-positive/10 text-positive"
              : "border-accent-text/40 bg-accent-text/10 text-accent-text"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* NOVO USUÁRIO */}
      <form onSubmit={handleCreate} className="glass-surface rounded-[20px] p-6 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-accent-text" />
          <h2 className="text-[17px] heading-tight text-on-surface">Novo usuário</h2>
          <HelpTooltip helpKey="usuarios.novo" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label htmlFor="u-email" className="block text-[12px] font-medium text-sec mb-1">E-mail</label>
            <input id="u-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="ex.: contato@cliente.com.br" className="input-dark w-full px-3.5 py-2 text-[13px]" />
          </div>
          <div>
            <label htmlFor="u-name" className="block text-[12px] font-medium text-sec mb-1">Nome</label>
            <input id="u-name" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)}
              placeholder="Ex.: João Silva" className="input-dark w-full px-3.5 py-2 text-[13px]" />
          </div>
          <div>
            <label htmlFor="u-site" className="block text-[12px] font-medium text-sec mb-1">Site</label>
            <select id="u-site" required value={siteId} onChange={(e) => setSiteId(e.target.value)}
              className="input-dark w-full px-3.5 py-2 text-[13px]">
              {sites.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.slug})</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="u-level" className="flex items-center gap-1 text-[12px] font-medium text-sec mb-1">
              Nível de acesso <HelpTooltip helpKey="usuarios.nivel" />
            </label>
            <select id="u-level" value={accessLevel} onChange={(e) => setAccessLevel(e.target.value as "viewer" | "editor")}
              className="input-dark w-full px-3.5 py-2 text-[13px]">
              <option value="editor">Editor (cliente)</option>
              <option value="viewer">Leitor (cliente)</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="u-pwd" className="block text-[12px] font-medium text-sec mb-1">Senha inicial</label>
            <div className="flex gap-2">
              <input id="u-pwd" type="text" required minLength={8} value={password}
                onChange={(e) => setPassword(e.target.value)} className="input-dark flex-1 px-3.5 py-2 text-[13px] font-mono-code" />
              <button type="button" onClick={() => setPassword(generatePassword())}
                className="btn-secondary h-10 px-3 text-[12px] cursor-pointer">Gerar outra</button>
            </div>
          </div>
        </div>
        <button type="submit" disabled={busy || !siteId}
          className="btn-amber h-10 px-4 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 self-start">
          <Plus className="h-4 w-4" /> Criar acesso
        </button>
      </form>

      {/* LISTA */}
      <section className="glass-surface rounded-[20px] p-6 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-accent-text" />
          <h2 className="text-[17px] heading-tight text-on-surface">Todos os usuários</h2>
          <span className="px-2 py-0.5 rounded-full glass-tile text-[11px] text-accent-text tabular-nums">{users.length}</span>
        </div>

        {loading ? (
          <p className="text-[13px] text-sec">Carregando...</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {users.map((u) => (
              <li key={u.id} className="rounded-xl border border-white/10 p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-medium text-on-surface">{u.full_name || u.email}</span>
                  <span className="text-[12px] text-sec">{u.email}</span>
                  {u.role === "admin" && (
                    <span className="px-2 py-0.5 rounded-full bg-primary text-[11px] text-positive inline-flex items-center gap-1">
                      <ShieldCheck className="h-3 w-3" /> Admin
                    </span>
                  )}
                  <span className="ml-auto text-[11px] text-sec">Último acesso: {formatDate(u.last_sign_in_at)}</span>
                </div>

                {u.role !== "admin" && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {u.sites.length === 0 && (
                        <span className="text-[12px] text-accent-text">Sem site vinculado: não verá nada ao entrar.</span>
                      )}
                      {u.sites.map((s) => (
                        <span key={s.site_id} className="px-2.5 py-1 rounded-full glass-tile text-[12px] text-on-surface inline-flex items-center gap-1.5">
                          {s.site_slug}
                          <span className="text-sec">· {s.access_level === "editor" ? "editor" : "leitor"}</span>
                          <button type="button" disabled={busy} aria-label={`Remover de ${s.site_slug}`}
                            onClick={() => {
                              if (!confirm(`Remover ${u.email} do site ${s.site_slug}? A conta continua existindo.`)) return;
                              run(async () => {
                                const res = await fetch(`/api/sites/members?siteId=${s.site_id}&userId=${u.id}`, { method: "DELETE" });
                                const json = await res.json();
                                if (!res.ok) throw new Error(json.error || "Erro ao remover.");
                                return `${u.email} removido de ${s.site_slug}.`;
                              });
                            }}
                            className="text-sec hover:text-accent-text cursor-pointer">
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {addSite?.userId === u.id ? (
                        <>
                          <select value={addSite.siteId} onChange={(e) => setAddSite({ userId: u.id, siteId: e.target.value })}
                            className="input-dark px-3 py-1.5 text-[12px]">
                            {sites.filter((s) => !u.sites.some((x) => x.site_id === s.id)).map((s) => (
                              <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                          </select>
                          <button type="button" disabled={busy || !addSite.siteId}
                            onClick={() => run(async () => {
                              await linkToSite({ siteId: addSite.siteId, email: u.email, accessLevel: "editor" });
                              setAddSite(null);
                              return `${u.email} vinculado ao novo site como editor.`;
                            })}
                            className="btn-amber h-8 px-3 text-[12px] cursor-pointer disabled:opacity-50">Vincular</button>
                          <button type="button" onClick={() => setAddSite(null)} className="btn-secondary h-8 px-3 text-[12px] cursor-pointer">Cancelar</button>
                        </>
                      ) : pwdEdit?.userId === u.id ? (
                        <>
                          <input type="text" value={pwdEdit.value} onChange={(e) => setPwdEdit({ userId: u.id, value: e.target.value })}
                            className="input-dark px-3 py-1.5 text-[12px] font-mono-code" />
                          <button type="button" disabled={busy || pwdEdit.value.length < 8}
                            onClick={() => run(async () => {
                              const res = await fetch("/api/users", {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ userId: u.id, password: pwdEdit.value }),
                              });
                              const json = await res.json();
                              if (!res.ok) throw new Error(json.error || "Erro ao trocar senha.");
                              const newPwd = pwdEdit.value;
                              setPwdEdit(null);
                              return `Senha de ${u.email} trocada para: ${newPwd}`;
                            })}
                            className="btn-amber h-8 px-3 text-[12px] cursor-pointer disabled:opacity-50">Salvar senha</button>
                          <button type="button" onClick={() => setPwdEdit(null)} className="btn-secondary h-8 px-3 text-[12px] cursor-pointer">Cancelar</button>
                        </>
                      ) : (
                        <>
                          <button type="button"
                            disabled={u.sites.length >= sites.length}
                            onClick={() => {
                              const first = sites.find((s) => !u.sites.some((x) => x.site_id === s.id));
                              setAddSite({ userId: u.id, siteId: first?.id || "" });
                            }}
                            className="btn-secondary h-8 px-3 text-[12px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40">
                            <Plus className="h-3.5 w-3.5" /> Vincular a site
                          </button>
                          <button type="button" onClick={() => setPwdEdit({ userId: u.id, value: generatePassword() })}
                            className="btn-secondary h-8 px-3 text-[12px] inline-flex items-center gap-1.5 cursor-pointer">
                            <KeyRound className="h-3.5 w-3.5" /> Trocar senha
                          </button>
                          <HelpTooltip helpKey="usuarios.trocar_senha" />
                          <button type="button" disabled={busy} onClick={() => sendAccess(u.id, u.email)}
                            className="btn-secondary h-8 px-3 text-[12px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40">
                            <Mail className="h-3.5 w-3.5" /> Enviar acesso por e-mail
                          </button>
                          <HelpTooltip helpKey="usuarios.enviar_acesso" />
                        </>
                      )}
                    </div>

                    {sendResult[u.id] && (
                      <p role="status" className={`flex items-center gap-1.5 text-[12px] ${
                        sendResult[u.id]?.type === "ok" ? "text-positive" : "text-accent-text"
                      }`}>
                        {sendResult[u.id]?.text}
                        <HelpTooltip helpKey="usuarios.resultado_envio" />
                      </p>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
