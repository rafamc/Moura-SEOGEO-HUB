"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import LightBox, { PHOTO_BY_SCREEN } from "@/components/LightBox";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";
  const callbackError = searchParams.get("error");

  const [mode, setMode] = useState<"password" | "magic">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(
    callbackError ? "O link de acesso expirou ou já foi usado. Solicite um novo login." : null
  );
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (!active) return;
        setConfigured(Boolean(json.configured));
        if (json.authenticated) {
          router.replace(nextPath);
        }
      })
      .catch(() => {
        if (active) setConfigured(false);
      });
    return () => {
      active = false;
    };
  }, [router, nextPath]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setError(null);
    setInfo(null);

    try {
      const supabase = createSupabaseBrowserClient();
      if (mode === "password") {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) {
          setError(
            signInErr.message === "Invalid login credentials"
              ? "E-mail ou senha inválidos."
              : signInErr.message
          );
          return;
        }
        router.replace(nextPath);
        router.refresh();
      } else {
        const origin = window.location.origin;
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {
            emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          },
        });
        if (otpErr) {
          setError(otpErr.message);
          return;
        }
        setInfo(
          `Link mágico enviado para ${email.trim()}. Abra seu e-mail e clique no link para entrar sem senha.`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado ao autenticar.");
    } finally {
      setBusy(false);
    }
  }

  const pillClass =
    "inline-flex items-center rounded-full bg-[#0F1B1F]/65 backdrop-blur-md border border-white/15 px-3.5 py-1.5 text-[13px] text-[#F4F7F6] whitespace-nowrap";

  return (
    <div className="min-h-screen flex flex-col justify-between">
      {/* Faixa principal com pesos desiguais (7 + 5) */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-6 lg:px-8 py-8 lg:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Esquerda: Box de Luz */}
          <LightBox
            photo={PHOTO_BY_SCREEN.login}
            alt="Notebook com conexões de dados em tons teal e âmbar"
            priority
            className="lg:col-span-7 min-h-[420px] lg:min-h-[640px]"
          >
            <div className="sm:max-w-[60%]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/moura-hub-logo.png" alt="Moura Hub — SEO · GEO · Conteúdo" width={943} height={218} className="h-auto w-[260px]" />
              <div className="h-px w-12 bg-[#D77E36] mt-3 mb-8" aria-hidden="true" />
              <h1 className="rf-display text-[#F4F7F6]">Inteligência editorial, SEO &amp; GEO</h1>
              <p className="mt-4 text-[15px] text-[#F4F7F6]/90">
                Painel de Inteligência Editorial, SEO &amp; GEO da Moura Digital
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className={pillClass}>GA4 + Search Console</span>
              <span className={pillClass}>Auditoria SEO/GEO</span>
              <span className={pillClass}>Acesso por perfil</span>
            </div>
          </LightBox>

          {/* Direita: cartão Vidro 2.0 */}
          <div className="lg:col-span-5 flex items-center">
            {configured === false ? (
              <article className="glass-2 w-full p-8 lg:p-9 flex flex-col gap-5">
                <div>
                  <p className="rf-label text-[#F4F7F6]/80">Configuração</p>
                  <h2 className="mt-2 text-[24px] heading-tight text-[#F4F7F6]">Conecte o Supabase</h2>
                  <div className="h-px w-12 bg-[#D77E36] mt-3" aria-hidden="true" />
                </div>
                <div className="flex items-start gap-3 text-[13px] text-sec leading-relaxed">
                  <AlertTriangle className="h-5 w-5 text-[#F0A868] shrink-0 mt-0.5" />
                  <p>
                    As variáveis de ambiente do Supabase ainda não estão definidas em{" "}
                    <span className="font-mono-code text-[12px] text-[#F4F7F6]">.env.local</span>.
                  </p>
                </div>
                <div className="solid-deep p-4 space-y-2 text-[12px] text-sec">
                  <p className="rf-label text-[#F4F7F6]">Passos rápidos</p>
                  <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                    <li>
                      Copie <span className="font-mono-code text-[#F4F7F6]">.env.example</span> para{" "}
                      <span className="font-mono-code text-[#F4F7F6]">.env.local</span> e preencha{" "}
                      <span className="font-mono-code text-[#F0A868]">NEXT_PUBLIC_SUPABASE_URL</span>,{" "}
                      <span className="font-mono-code text-[#F0A868]">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> e{" "}
                      <span className="font-mono-code text-[#F0A868]">SUPABASE_SERVICE_ROLE_KEY</span>.
                    </li>
                    <li>
                      Execute as migrations em{" "}
                      <span className="font-mono-code text-[#F4F7F6]">supabase/migrations/</span>.
                    </li>
                    <li>Reinicie o servidor Next.js e dê F5 nesta tela.</li>
                  </ol>
                </div>
              </article>
            ) : (
              <article className="glass-2 w-full p-8 lg:p-9">
                <p className="rf-label text-[#F4F7F6]/80">Acesso</p>
                <h2 className="mt-2 text-[24px] heading-tight text-[#F4F7F6]">Entrar no painel</h2>
                <div className="h-px w-12 bg-[#D77E36] mt-3 mb-6" aria-hidden="true" />

                {/* Alternador em pílula */}
                <div
                  role="tablist"
                  aria-label="Método de acesso"
                  className="inline-flex items-center rounded-full bg-[#0B1417] border border-white/10 p-1 mb-6"
                >
                  {(
                    [
                      { key: "password", label: "Senha" },
                      { key: "magic", label: "Link por e-mail" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={mode === tab.key}
                      onClick={() => {
                        setMode(tab.key);
                        setError(null);
                        setInfo(null);
                      }}
                      className={`rounded-full px-4 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        mode === tab.key
                          ? "bg-[#234048] text-[#F4F7F6] border border-white/20"
                          : "text-sec hover:text-[#F4F7F6] border border-transparent"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {error && (
                  <div className="mb-4 rounded-[12px] border border-[#D77E36]/55 bg-[#D77E36]/14 px-3.5 py-2.5 text-[13px] text-[#F4F7F6] flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-[#F0A868] shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {info && (
                  <div className="mb-4 rounded-[12px] border border-emerald-400/35 bg-emerald-500/12 px-3.5 py-2.5 text-[13px] text-emerald-100 flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{info}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                  <div>
                    <label htmlFor="login-email" className="block rf-label text-[#F4F7F6]/80 mb-2">
                      E-mail
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@seudominio.com.br"
                      className="input-dark w-full px-3.5 py-2.5 text-[14px]"
                    />
                  </div>

                  {mode === "password" && (
                    <div>
                      <label htmlFor="login-pass" className="block rf-label text-[#F4F7F6]/80 mb-2">
                        Senha
                      </label>
                      <div className="relative">
                        <input
                          id="login-pass"
                          type={showPassword ? "text" : "password"}
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="input-dark w-full px-3.5 py-2.5 pr-11 text-[14px]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#F4F7F6]/70 hover:text-[#F4F7F6] p-1 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy || configured === null}
                    className="group btn-amber mt-2 w-full h-12 px-6 text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {busy
                        ? "Autenticando..."
                        : mode === "password"
                          ? "Entrar no painel"
                          : "Enviar link de acesso"}
                    </span>
                    {!busy && (
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    )}
                  </button>
                </form>

                <p className="mt-5 text-center text-[13px] text-[#F4F7F6]/75">
                  Acesso restrito a membros autorizados
                </p>
              </article>
            )}
          </div>
        </div>
      </main>

      <footer className="py-6 px-6 text-center text-[13px] text-sec">
        © 2026 · Moura Digital ·{" "}
        <a href="/privacidade" className="underline hover:text-[#F4F7F6]">
          Privacidade
        </a>{" "}
        ·{" "}
        <a href="/termos" className="underline hover:text-[#F4F7F6]">
          Termos
        </a>
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-[13px] text-sec">
          Carregando autenticação...
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
