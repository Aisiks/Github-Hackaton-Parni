"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PlacementCard, PlanListRow, type PlanRowKind, type PlanRowLite } from "@/components/shared/plan-row";
import { fmtQty } from "@/components/shared/format";

const PAGE: Record<PlanRowKind, number> = { new: 15, current: 30, do_not_sell: 20 };

const TABS: { kind: PlanRowKind; label: string; empty: string }[] = [
  { kind: "new", label: "Поставить", empty: "Новых постановок нет." },
  { kind: "current", label: "Берут сейчас", empty: "Нет текущих продаж." },
  { kind: "do_not_sell", label: "Не продавать", empty: "Список пуст — продавать можно везде." },
];

function matches(r: PlanRowLite, q: string) {
  return (
    r.sku_name.toLowerCase().includes(q) ||
    r.outlet_id.toLowerCase().includes(q) ||
    r.outlet_type.toLowerCase().includes(q) ||
    r.district.toLowerCase().includes(q)
  );
}

/** «Не продавать»: самые дорогие (frozen_kzt) сверху; если поля нет — порядок из выгрузки. */
function byFrozen(rows: PlanRowLite[]) {
  if (!rows.some((r) => r.frozen_kzt != null)) return rows;
  return [...rows].sort((a, b) => (b.frozen_kzt ?? 0) - (a.frozen_kzt ?? 0));
}

function MoreButton({ remaining, next, onClick }: { remaining: number; next: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-4 h-12 w-full rounded-2xl border border-border bg-card text-sm font-semibold transition-colors duration-150 hover:bg-secondary"
    >
      Ещё {next}
      <span className="ml-2 font-normal text-muted-foreground">из {fmtQty(remaining)}</span>
    </button>
  );
}

function TabBody({ rows, kind, empty }: { rows: PlanRowLite[]; kind: PlanRowKind; empty: string }) {
  const page = PAGE[kind];
  const [shown, setShown] = useState(page);
  if (rows.length === 0) return <p className="py-8 text-center text-muted-foreground">{empty}</p>;
  const visible = rows.slice(0, shown);
  const remaining = rows.length - shown;
  return (
    <>
      {kind === "new" ? (
        <ul className="grid gap-4 lg:grid-cols-2">
          {visible.map((r) => (
            <li key={`${r.outlet_id}-${r.sku_id}`}>
              <PlacementCard row={r} />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="divide-y divide-border/80 rounded-2xl bg-card px-4 shadow-card sm:px-6">
          {visible.map((r) => (
            <li key={`${r.outlet_id}-${r.sku_id}`}>
              <PlanListRow row={r} kind={kind} />
            </li>
          ))}
        </ul>
      )}
      {remaining > 0 ? (
        <MoreButton remaining={remaining} next={Math.min(page, remaining)} onClick={() => setShown((n) => n + page)} />
      ) : null}
    </>
  );
}

export function RepPlanTabs({ rows }: { rows: Record<PlanRowKind, PlanRowLite[]> }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const base = { ...rows, do_not_sell: byFrozen(rows.do_not_sell) };
  // ~1,5 тыс. строк — фильтр дешёвый, мемоизация не нужна.
  const filtered = q
    ? {
        new: base.new.filter((r) => matches(r, q)),
        current: base.current.filter((r) => matches(r, q)),
        do_not_sell: base.do_not_sell.filter((r) => matches(r, q)),
      }
    : base;

  return (
    <Tabs defaultValue="new" className="gap-4">
      <div className="sticky top-0 z-20 -mx-4 flex flex-col gap-2 bg-background/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:flex-row sm:items-center sm:px-6">
        <TabsList className="grid! h-auto! w-full grid-cols-3 rounded-2xl! bg-secondary p-1 sm:w-auto sm:min-w-[480px]">
          {TABS.map((t) => (
            <TabsTrigger
              key={t.kind}
              value={t.kind}
              className="h-auto! min-w-0 flex-col gap-0 rounded-xl! px-2 py-2 text-[13px] leading-tight data-active:shadow-card sm:flex-row sm:gap-2 sm:text-sm"
            >
              <span className="truncate">{t.label}</span>
              <span className="text-xs text-muted-foreground">{fmtQty(filtered[t.kind].length)}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        <label className="relative block w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            name="q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Точка или товар: O0095, шоколад…"
            aria-label="Найти точку или товар"
            className="h-12 w-full rounded-2xl border border-border bg-card pr-4 pl-10 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:text-sm"
          />
        </label>
      </div>
      {TABS.map((t) => (
        <TabsContent key={t.kind} value={t.kind}>
          {/* key по запросу — сбрасывает «ещё» при новом поиске */}
          <TabBody key={q} rows={filtered[t.kind]} kind={t.kind} empty={q ? "Ничего не найдено." : t.empty} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
