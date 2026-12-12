import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Inter } from "next/font/google";
import { SiteNav } from "@/components/shared/site-nav";
import "./globals.css";
import { cn } from "@/lib/utils";

// Inter — с кириллицей (Geist из шаблона shadcn её не имеет).
const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin", "cyrillic"],
});

export const metadata: Metadata = {
  title: "Полка — план ТП на месяц",
  description: "Что уже берут, что поставить и куда не продавать — в тенге, штуках и кг.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={cn("h-full antialiased font-sans", inter.variable)}>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
          <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 pt-3 pb-2">
            <Link href="/" className="flex items-baseline gap-2">
              <span className="text-lg font-bold tracking-tight">Полка</span>
              <span className="text-xs text-muted-foreground">план ТП на месяц</span>
            </Link>
            <SiteNav />
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:py-8">{children}</main>
        <footer className="border-t py-4 text-center text-xs text-muted-foreground">
          metrix × XCELERATE · данные: pipeline/run.py
        </footer>
      </body>
    </html>
  );
}
