import type { Metadata } from "next";
import { Fraunces, Funnel_Display, Geist_Mono, Onest } from "next/font/google";
import { AppProvider } from "@/components/AppProvider";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const funnel = Funnel_Display({
  subsets: ["latin"],
  variable: "--font-funnel",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  style: "italic",
  variable: "--font-fraunces",
  display: "swap",
});

const onest = Onest({
  subsets: ["latin"],
  // fonte variável: um arquivo cobre todos os pesos (300 do Stitch incluso)
  variable: "--font-onest",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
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
