import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Golos_Text, Unbounded } from "next/font/google";
import { SiteNav } from "@/components/shared/site-nav";
import { Logo } from "@/components/shared/logo";
import { HydrationMark } from "@/components/shared/count-up";
import "./globals.css";

// Обе гарнитуры — с полной кириллицей.
const golos = Golos_Text({ variable: "--font-golos", subsets: ["latin", "cyrillic"], display: "swap" });
const unbounded = Unbounded({ variable: "--font-unbounded", subsets: ["latin", "cyrillic"], display: "swap" });

export const metadata: Metadata = {
  title: "Полка — что поставить в точку и куда не стоит",
  description: "План ТП на месяц: новые постановки в тенге, шанс продать партию и список «не продавать».",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f7f5f0",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${golos.variable} ${unbounded.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* до первой отрисовки: помечаем, что JS есть (для count-up без мигания) */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.dataset.js='1'" }} />
      </head>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-border/70">
          <div className="mx-auto flex max-w-[1120px] flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
            <Link href="/" className="flex items-center gap-2 self-start" aria-label="Полка — на главную">
              <Logo />
              <span className="font-display text-xl font-semibold tracking-tight">Полка</span>
            </Link>
            <SiteNav />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-6 pb-16 sm:px-6 sm:pt-8">{children}</main>
        <footer className="border-t border-border/70">
          <div className="mx-auto flex max-w-[1120px] flex-wrap justify-between gap-2 px-4 py-6 text-sm text-muted-foreground sm:px-6">
            <span>Полка · кейс metrix × XCELERATE</span>
            <span>Цифры — из выгрузки модели (pipeline/run.py)</span>
          </div>
        </footer>
        <HydrationMark />
      </body>
    </html>
  );
}
