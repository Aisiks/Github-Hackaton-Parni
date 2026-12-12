"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = { href: string; label: string; match: string[] };

// Порядок и названия — из CLAUDE.md. Track A: /, /rep, /supervisor. Track B: /outlet, /sku, /model, /scout.
const NAV: NavItem[] = [
  { href: "/", label: "План ТП", match: ["/", "/rep"] },
  { href: "/supervisor/", label: "Супервайзер", match: ["/supervisor"] },
  { href: "/outlet/", label: "Точки", match: ["/outlet"] },
  { href: "/sku/", label: "Товары", match: ["/sku"] },
  { href: "/model/", label: "Где модель ошибается", match: ["/model"] },
  { href: "/scout/", label: "Разведка", match: ["/scout"] },
];

function isActive(pathname: string, item: NavItem): boolean {
  const p = pathname.replace(/\/+$/, "") || "/";
  return item.match.some((m) => (m === "/" ? p === "/" : p === m || p.startsWith(`${m}/`)));
}

/** Разделы — текстом; активный подчёркнут чёрной линией 3 px, как кромка. */
export function SiteNav() {
  const pathname = usePathname() ?? "/";
  return (
    <nav aria-label="Разделы" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
      <ul className="flex w-max gap-5">
        {NAV.map((item) => {
          const active = isActive(pathname, item);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={
                  "-mb-px inline-flex h-11 items-center border-b-[3px] text-[15px] whitespace-nowrap " +
                  (active ? "border-black font-medium text-black" : "border-transparent text-muted-foreground hover:text-black")
                }
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
