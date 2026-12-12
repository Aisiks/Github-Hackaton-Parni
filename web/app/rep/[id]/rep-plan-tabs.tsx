"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PlanRowCard, type PlanRowKind, type PlanRowLite } from "@/components/shared/plan-row";

const PAGE = 30;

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

function RowList({ rows, kind, empty }: { rows: PlanRowLite[]; kind: PlanRowKind; empty: string }) {
  const [shown, setShown] = useState(PAGE);
  if (rows.length === 0) return <p className="py-6 text-center text-muted-foreground">{empty}</p>;
  const visible = rows.slice(0, shown);
  return (
    <>
      <ul className="divide-y">
        {visible.map((r) => (
          <li key={`${r.outlet_id}-${r.sku_id}`}>
            <PlanRowCard row={r} kind={kind} />
          </li>
        ))}
      </ul>
      {rows.length > shown ? (
        <button
          type="button"
          onClick={() => setShown((n) => n + PAGE * 2)}
          className="mt-2 w-full rounded-lg border py-2.5 text-sm font-medium hover:bg-muted"
        >
          Показать ещё · осталось {rows.length - shown}
        </button>
      ) : null}
    </>
  );
}

export function RepPlanTabs({ rows }: { rows: Record<PlanRowKind, PlanRowLite[]> }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  // ~1,5 тыс. строк — фильтр дешёвый, мемоизация не нужна.
  const filtered = q
    ? {
        new: rows.new.filter((r) => matches(r, q)),
        current: rows.current.filter((r) => matches(r, q)),
        do_not_sell: rows.do_not_sell.filter((r) => matches(r, q)),
      }
    : rows;

  return (
    <Tabs defaultValue="new" className="gap-3">
      <div className="sticky top-0 z-20 -mx-4 flex flex-col gap-2 bg-background/95 px-4 pt-1 pb-2 backdrop-blur">
        <TabsList className="grid! h-auto! w-full grid-cols-3">
          {TABS.map((t) => (
            <TabsTrigger
              key={t.kind}
              value={t.kind}
              className="h-auto! min-w-0 flex-col gap-0 px-1 py-1.5 text-[13px] leading-tight sm:flex-row sm:gap-1.5 sm:text-sm"
            >
              <span className="truncate">{t.label}</span>
              <span className="text-xs tabular-nums text-muted-foreground">{filtered[t.kind].length}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Точка или товар: O0095, шоколад…"
          aria-label="Найти точку или товар"
          className="h-10 w-full rounded-lg border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:text-sm"
        />
      </div>
      {TABS.map((t) => (
        <TabsContent key={t.kind} value={t.kind}>
          {/* key по запросу — сбрасывает «показать ещё» при новом поиске */}
          <RowList key={q} rows={filtered[t.kind]} kind={t.kind} empty={q ? "Ничего не найдено." : t.empty} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
