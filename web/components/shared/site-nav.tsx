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

export function SiteNav() {
  const pathname = usePathname() ?? "/";
  return (
    <nav aria-label="Разделы" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
      <ul className="flex w-max gap-1.5 pb-1">
        {NAV.map((item) => {
          const active = isActive(pathname, item);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={
                  "inline-flex h-9 items-center whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition-colors duration-150 " +
                  (active
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground")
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
