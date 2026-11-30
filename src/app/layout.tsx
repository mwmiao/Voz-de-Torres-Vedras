import type { Metadata, Viewport } from "next";
import { Alegreya, Source_Sans_3 } from "next/font/google";
import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import "./globals.css";

const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font-body" });
const display = Alegreya({ subsets: ["latin"], variable: "--font-display", weight: ["500", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:1400"),
  title: { default: "Voz de Torres Vedras", template: "%s · Voz de Torres Vedras" },
  description: "Dados públicos de Torres Vedras, com fontes oficiais: orçamento, contratos, reuniões, decisões, segurança e alertas.",
  openGraph: { type: "website", locale: "pt_PT", siteName: "Voz de Torres Vedras" },
};

export const viewport: Viewport = { themeColor: "#1f3f8a" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-PT" className={`${sans.variable} ${display.variable}`}>
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-surface focus:p-3">
          Saltar para o conteúdo
        </a>
        <Header />
        <main id="conteudo" className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
