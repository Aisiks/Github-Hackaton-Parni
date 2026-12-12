import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Fira_Sans, Fira_Sans_Extra_Condensed } from "next/font/google";
import { SiteNav } from "@/components/shared/site-nav";
import { Logo } from "@/components/shared/logo";
import "./globals.css";

// Одна гарнитура, разная ширина: обычная — текст, Extra Condensed 800 — деньги, как на ценнике.
const fira = Fira_Sans({
  variable: "--font-fira",
  weight: ["400", "500"],
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
});
const firaXc = Fira_Sans_Extra_Condensed({
  variable: "--font-fira-xc",
  weight: ["800"],
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Полка — что поставить в точку и куда не стоит",
  description: "План ТП на месяц: новые постановки в тенге, шанс продать партию и список «не продавать».",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${fira.variable} ${firaXc.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-border">
          <div className="mx-auto flex max-w-[1120px] flex-col gap-2 px-4 pt-4 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
            <Link href="/" className="flex items-center gap-2 self-start lg:pb-4" aria-label="Полка — на главную">
              <Logo />
              <span className="text-xl font-medium">Полка</span>
            </Link>
            <SiteNav />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-6 pb-16 sm:px-6 sm:pt-10">{children}</main>
        <footer className="border-t border-border">
          <div className="mx-auto flex max-w-[1120px] flex-wrap justify-between gap-2 px-4 py-6 text-sm text-muted-foreground sm:px-6">
            <span>Полка. Кейс metrix, хакатон XCELERATE</span>
            <span>Все цифры — из выгрузки модели, pipeline/run.py</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
