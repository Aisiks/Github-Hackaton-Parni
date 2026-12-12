"use client";

import { useState } from "react";
import { StopRow, TagShelf, type PlanRowKind, type PlanRowLite } from "@/components/shared/plan-row";
import { Shelf } from "@/components/shelf/shelf";
import type { ShelfItem } from "@/components/shelf/items";
import { fmtKzt, fmtQty } from "@/components/shared/format";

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
      className="mt-6 h-12 w-full rounded-[3px] border border-black text-sm font-medium hover:bg-secondary"
    >
      Показать ещё {next}
      <span className="ml-1 font-normal text-muted-foreground">из {fmtQty(remaining)}</span>
    </button>
  );
}

/** «Берут сейчас» — простая плотная таблица. */
function CurrentTable({ rows }: { rows: PlanRowLite[] }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b-2 border-black text-left text-muted-foreground">
            <th scope="col" className="py-2 pr-3 font-normal">
              Товар
            </th>
            <th scope="col" className="hidden py-2 pr-3 font-normal md:table-cell">
              Точка
            </th>
            <th scope="col" className="hidden py-2 pr-3 font-normal lg:table-cell">
              Как берёт
            </th>
            <th scope="col" className="py-2 pr-3 text-right font-normal whitespace-nowrap">
              шт в мес
            </th>
            <th scope="col" className="py-2 text-right font-normal whitespace-nowrap">
              ₸ в месяц
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.outlet_id}-${r.sku_id}`} className="border-b border-border align-top">
              <th scope="row" className="py-2 pr-3 text-left font-normal">
                <div className="font-medium">{r.sku_name}</div>
                <div className="text-muted-foreground md:hidden">
                  {r.outlet_id}, {r.outlet_type}, {r.district}
                </div>
              </th>
              <td className="hidden py-2 pr-3 md:table-cell">
                <span className="font-medium">{r.outlet_id}</span>
                <span className="text-muted-foreground">
                  , {r.outlet_type}, {r.district}
                </span>
              </td>
              <td className="hidden py-2 pr-3 text-muted-foreground lg:table-cell">{r.reason}</td>
              <td className="py-2 pr-3 text-right whitespace-nowrap">{fmtQty(r.units)}</td>
              <td className="py-2 text-right font-medium whitespace-nowrap">{fmtKzt(r.amount_kzt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TabBody({
  rows,
  kind,
  empty,
  shelf,
}: {
  rows: PlanRowLite[];
  kind: PlanRowKind;
  empty: string;
  shelf?: ShelfItem[];
}) {
  const page = PAGE[kind];
  const [shown, setShown] = useState(page);
  if (rows.length === 0) return <p className="py-8 text-center text-muted-foreground">{empty}</p>;
  const visible = rows.slice(0, shown);
  const remaining = rows.length - shown;
  return (
    <>
      {kind === "new" && shelf && shelf.length > 0 ? (
        <Shelf items={shelf} label="Поставить: новые постановки" />
      ) : kind === "new" ? (
        <TagShelf rows={visible} />
      ) : kind === "current" ? (
        <CurrentTable rows={visible} />
      ) : (
        <ul className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
          {visible.map((r) => (
            <li key={`${r.outlet_id}-${r.sku_id}`} className="min-w-0">
              <StopRow row={r} />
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

export function RepPlanTabs({
  rows,
  newItems,
}: {
  rows: Record<PlanRowKind, PlanRowLite[]>;
  newItems?: (ShelfItem | null)[];
}) {
  const [tab, setTab] = useState<PlanRowKind>("new");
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
  const active = TABS.find((t) => t.kind === tab)!;

  return (
    <div>
      <div className="sticky top-0 z-20 -mx-4 flex flex-col gap-3 border-b border-border bg-white px-4 pt-2 sm:-mx-6 sm:flex-row sm:items-end sm:justify-between sm:px-6">
        <div role="tablist" aria-label="План ТП" className="grid grid-cols-3 gap-3 sm:flex sm:gap-8">
          {TABS.map((t) => {
            const on = t.kind === tab;
            return (
              <button
                key={t.kind}
                type="button"
                role="tab"
                id={`tab-${t.kind}`}
                aria-selected={on}
                aria-controls={`panel-${t.kind}`}
                onClick={() => setTab(t.kind)}
                className={
                  "-mb-px flex h-14 min-w-0 flex-col items-start justify-center border-b-[3px] text-left text-[15px] leading-tight whitespace-nowrap sm:h-12 sm:flex-row sm:items-center sm:gap-1.5 sm:text-base " +
                  (on ? "border-black font-medium text-black" : "border-transparent text-muted-foreground hover:text-black")
                }
              >
                {t.label}
                <span className={t.kind === "do_not_sell" ? "text-stop" : "text-muted-foreground"}>
                  {fmtQty(filtered[t.kind].length)}
                </span>
              </button>
            );
          })}
        </div>
        <input
          type="search"
          name="q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Точка или товар: O0095, шоколад"
          aria-label="Найти точку или товар"
          className="mb-2 h-11 w-full rounded-[3px] border border-input bg-white px-3 text-base outline-none focus-visible:border-black sm:mb-1.5 sm:max-w-xs sm:text-sm"
        />
      </div>
      <div role="tabpanel" id={`panel-${active.kind}`} aria-labelledby={`tab-${active.kind}`} className="pt-6">
        {/* key по вкладке и запросу — сбрасывает «ещё» */}
        <TabBody
          key={`${active.kind}-${q}`}
          rows={filtered[active.kind]}
          kind={active.kind}
          empty={q ? "Ничего не найдено." : active.empty}
          shelf={
            active.kind === "new" && newItems
              ? newItems.filter((it, i): it is ShelfItem => it != null && (!q || matches(rows.new[i], q)))
              : undefined
          }
        />
      </div>
    </div>
  );
}
