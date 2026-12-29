import type { Metadata } from "next";
import localFont from "next/font/local";
import { AppProvider } from "@/components/AppProvider";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

// Fontes dentro do projeto (src/app/fonts): o build não depende de baixar nada do Google.
// São variáveis: um arquivo cobre todos os pesos.
const funnel = localFont({
  src: "./fonts/funnel-display.woff2",
  weight: "300 800",
  variable: "--font-funnel",
  display: "swap",
});

const fraunces = localFont({
  src: "./fonts/fraunces-italic.woff2",
  weight: "100 900",
  style: "italic",
  variable: "--font-fraunces",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});

const onest = localFont({
  src: "./fonts/onest.woff2",
  weight: "100 900",
  variable: "--font-onest",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/geist-mono.woff2",
  weight: "400 500",
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Moura Content Hub — Monitoramento Editorial, SEO & GEO",
  description:
    "Painel de conteúdo, métricas reais (Ficha SITE), auditoria contínua de SEO/GEO e Looker Studio para rafaelmoura.net e clientes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className={`dark ${onest.variable} ${funnel.variable} ${fraunces.variable} ${geistMono.variable}`}>
      <body suppressHydrationWarning className="min-h-screen antialiased text-on-surface">
        <div className="relative z-10 min-h-screen">
          <AppProvider>
            <AppShell>{children}</AppShell>
          </AppProvider>
        </div>
      </body>
    </html>
  );
}
