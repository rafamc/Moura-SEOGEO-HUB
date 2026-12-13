import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppProvider } from "@/components/AppProvider";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-geist",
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
    <html lang="pt-BR" suppressHydrationWarning className={`dark ${geist.variable} ${geistMono.variable}`}>
      <body suppressHydrationWarning className="min-h-screen antialiased text-[#F4F7F6]">
        <div className="orb-teal" aria-hidden="true" />
        <div className="orb-amber" aria-hidden="true" />
        <div className="relative z-10 min-h-screen">
          <AppProvider>
            <AppShell>{children}</AppShell>
          </AppProvider>
        </div>
      </body>
    </html>
  );
}
