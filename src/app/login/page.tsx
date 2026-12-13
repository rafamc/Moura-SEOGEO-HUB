"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, KeyRound, Loader2, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/";
  const callbackError = searchParams.get("error");

  const [mode, setMode] = useState<"password" | "magic">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md flex flex-col gap-5">
        {/* Brand */}
        <div className="flex items-center justify-center gap-3">
          <div className="w-10 h-10 rounded-xl glass-tile flex items-center justify-center text-[#F0A868] text-[18px] font-medium">
            M
          </div>
          <div>
            <h1 className="text-[20px] heading-tight text-[#F4F7F6]">Moura SEO/GEO Hub</h1>
            <p className="text-[12px] text-sec">Painel de Inteligência Editorial, SEO &amp; GEO</p>
          </div>
        </div>

        {/* Setup Notice when Supabase env vars are missing */}
        {configured === false ? (
          <div className="glass-surface rounded-[20px] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-[#F0A868] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-[16px] heading-tight text-[#F4F7F6]">
                  Conecte seu projeto Supabase (`moura-seogeo-hub`)
                </h2>
                <p className="text-[13px] text-sec mt-1 leading-relaxed">
                  As variáveis de ambiente do Supabase ainda não estão definidas em{" "}
                  <span className="font-mono-code text-[12px] text-[#F4F7F6]">.env.local</span>.
                </p>
              </div>
            </div>

            <div className="solid-panel p-4 space-y-2 text-[12px] text-sec">
              <p className="font-medium text-[#F4F7F6]">Passos rápidos:</p>
              <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                <li>
                  Copie <span className="font-mono-code text-[#F4F7F6]">.env.example</span> para{" "}
                  <span className="font-mono-code text-[#F4F7F6]">.env.local</span> e preencha{" "}
                  <span className="font-mono-code text-[#F0A868]">NEXT_PUBLIC_SUPABASE_URL</span>,{" "}
                  <span className="font-mono-code text-[#F0A868]">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> e{" "}
                  <span className="font-mono-code text-[#F0A868]">SUPABASE_SERVICE_ROLE_KEY</span>.
                </li>
                <li>
                  Execute as 3 migrations em{" "}
                  <span className="font-mono-code text-[#F4F7F6]">supabase/migrations/</span> no projeto{" "}
                  <span className="font-mono-code text-[#F4F7F6]">moura-seogeo-hub</span>.
                </li>
                <li>Reinicie o servidor Next.js e dê F5 nesta tela.</li>
              </ol>
            </div>
          </div>
        ) : (
          <div className="glass-surface rounded-[20px] p-6 flex flex-col gap-5">
            <div>
              <h2 className="text-[18px] heading-tight text-[#F4F7F6]">Entrar no painel</h2>
              <p className="text-[13px] text-sec mt-1">
                Acesso isolado por perfil (<span className="font-mono-code text-[12px]">admin</span> ou{" "}
                <span className="font-mono-code text-[12px]">client</span>) via Supabase Auth + RLS.
              </p>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 p-1 rounded-full glass-tile gap-1">
              <button
                type="button"
                onClick={() => {
                  setMode("password");
                  setError(null);
                  setInfo(null);
                }}
                className={`py-2 rounded-full text-[12px] font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                  mode === "password"
                    ? "bg-[#234048] border border-[rgba(255,255,255,0.22)] text-[#F4F7F6]"
                    : "text-sec hover:text-[#F4F7F6]"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>E-mail e Senha</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("magic");
                  setError(null);
                  setInfo(null);
                }}
                className={`py-2 rounded-full text-[12px] font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                  mode === "magic"
                    ? "bg-[#D77E36] text-[#141A1C]"
                    : "text-sec hover:text-[#F4F7F6]"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Magic Link</span>
              </button>
            </div>

            {error && (
              <div className="rounded-[12px] border border-[#D77E36]/55 bg-[#D77E36]/14 px-3.5 py-2.5 text-[13px] text-[#F4F7F6] flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-[#F0A868] shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="rounded-[12px] border border-emerald-400/35 bg-emerald-500/12 px-3.5 py-2.5 text-[13px] text-emerald-100 flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{info}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label htmlFor="login-email" className="block text-[12px] font-medium text-sec mb-1.5">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-[#A8B5B3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@seudominio.com.br"
                    className="input-dark w-full pl-10 pr-3.5 py-2.5 text-[13px]"
                  />
                </div>
              </div>

              {mode === "password" && (
                <div>
                  <label htmlFor="login-pass" className="block text-[12px] font-medium text-sec mb-1.5">
                    Senha
                  </label>
                  <input
                    id="login-pass"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-dark w-full px-3.5 py-2.5 text-[13px]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={busy || configured === null}
                className="btn-amber h-11 px-5 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                <span>
                  {busy
                    ? "Autenticando..."
                    : mode === "password"
                      ? "Entrar no Painel"
                      : "Enviar Magic Link por E-mail"}
                </span>
              </button>
            </form>
          </div>
        )}
      </div>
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
