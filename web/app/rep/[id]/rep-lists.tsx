"use client";

import { useState } from "react";
import { StopRow, type PlanRowLite } from "@/components/shared/plan-row";
import { fmtKzt, fmtQty } from "@/components/shared/format";

const PAGE = 30;

function MoreButton({ remaining, onClick }: { remaining: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="btn-press mt-6 h-12 w-full rounded-[3px] border border-black text-sm font-medium hover:bg-secondary"
    >
      Показать ещё {Math.min(PAGE, remaining)}
      <span className="ml-1 font-normal text-muted-foreground">из {fmtQty(remaining)}</span>
    </button>
  );
}

/** «Не продавать» целиком: полка показывает 12 самых дорогих, остальное — списком по кнопке. */
export function DeadList({ rows }: { rows: PlanRowLite[] }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);
  if (rows.length === 0) return null;
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={false}
        className="btn-press mt-4 h-12 rounded-[3px] border border-black px-6 text-sm font-medium hover:bg-secondary"
      >
        Показать все {fmtQty(rows.length)}
      </button>
    );
  }
  const visible = rows.slice(0, shown);
  return (
    <div className="mt-6">
      <ul className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
        {visible.map((r) => (
          <li key={`${r.outlet_id}-${r.sku_id}`} className="min-w-0">
            <StopRow row={r} />
          </li>
        ))}
      </ul>
      {rows.length > shown ? <MoreButton remaining={rows.length - shown} onClick={() => setShown((n) => n + PAGE)} /> : null}
    </div>
  );
}

/** «Берут сейчас» — склад, не витрина: плотная таблица. */
export function CurrentTable({ rows }: { rows: PlanRowLite[] }) {
  const [shown, setShown] = useState(PAGE);
  if (rows.length === 0) return <p className="py-6 text-muted-foreground">Нет текущих продаж.</p>;
  const visible = rows.slice(0, shown);
  return (
    <>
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
            {visible.map((r) => (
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
      {rows.length > shown ? <MoreButton remaining={rows.length - shown} onClick={() => setShown((n) => n + PAGE)} /> : null}
    </>
  );
}
