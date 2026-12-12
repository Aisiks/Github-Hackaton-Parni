import type { PlanRow } from "@/lib/types";
import { fmtKzt, fmtPct, fmtUnits } from "./format";

export type PlanRowKind = "new" | "current" | "do_not_sell";

/** Поля строки, которые реально нужны на экране (меньше данных в браузер). */
export type PlanRowLite = Pick<
  PlanRow,
  | "outlet_id"
  | "outlet_type"
  | "district"
  | "sku_id"
  | "sku_name"
  | "units"
  | "amount_kzt"
  | "kg"
  | "reason"
  | "p_ok"
  | "risk_kzt"
  | "scout"
  | "frozen_kzt"
> & { rep_name?: string };

export function toLite(r: PlanRow, extra?: { rep_name?: string }): PlanRowLite {
  const lite: PlanRowLite = {
    outlet_id: r.outlet_id,
    outlet_type: r.outlet_type,
    district: r.district,
    sku_id: r.sku_id,
    sku_name: r.sku_name,
    units: r.units,
    amount_kzt: r.amount_kzt,
    kg: r.kg,
    reason: r.reason,
  };
  if (r.p_ok != null) lite.p_ok = r.p_ok;
  if (r.risk_kzt != null) lite.risk_kzt = r.risk_kzt;
  if (r.scout) lite.scout = true;
  if (r.frozen_kzt != null) lite.frozen_kzt = r.frozen_kzt;
  if (extra?.rep_name) lite.rep_name = extra.rep_name;
  return lite;
}

/** Точка одной строкой: «O2687, магазин у дома, Р01, ТП Айгерим». */
export function OutletChip({ row }: { row: PlanRowLite }) {
  return (
    <span className="text-sm text-muted-foreground">
      <span className="font-medium text-foreground">{row.outlet_id}</span>, {row.outlet_type}, {row.district}
      {row.rep_name ? <>, ТП {row.rep_name}</> : null}
    </span>
  );
}

/** Кромка полки: серый торец с тёмной верхней линией 3 px. На ней висят ценники. */
export function ShelfEdge({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`h-4 border-t-[3px] border-shelf-edge bg-shelf ${className}`} />;
}

/** Тонкая полоска шанса на ценнике: трек тёмно-жёлтый, заливка чёрная. */
export function ChanceBar({ p }: { p: number }) {
  const pct = Math.max(0, Math.min(1, p)) * 100;
  return (
    <div
      className="h-1 w-full bg-tag-track"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label="Шанс, что партия уйдёт за 2 месяца"
    >
      <div className="h-full bg-black" style={{ width: `${pct}%` }} />
    </div>
  );
}

/**
 * Ценник новой постановки — главная сущность продукта, его используют все экраны.
 * Шанс и точка → полоска шанса → товар → ₸ в месяц → линия отрыва → сколько заморозим.
 * Разведка — белый ценник с чёрной пунктирной рамкой без верха и подписью «проба».
 * hang — порядковый номер для анимации «повисания» (только на главной).
 */
export function PlacementCard({
  row,
  hang,
  showReason = true,
}: {
  row: PlanRowLite;
  hang?: number;
  showReason?: boolean;
}) {
  const scout = !!row.scout;
  const risk = row.risk_kzt != null && row.risk_kzt > 0 ? row.risk_kzt : null;
  return (
    <div className="@container min-w-0">
      <article
        className={
          "rounded-b-[3px] px-3 pt-2.5 pb-3 @[260px]:px-4 " +
          (scout ? "border-2 border-t-0 border-dashed border-black bg-white text-black" : "bg-tag text-tag-ink") +
          (hang != null ? " tag-hang" : "")
        }
        style={hang != null ? { animationDelay: `${hang * 90}ms` } : undefined}
      >
        <div className="flex items-start justify-between gap-3 text-xs leading-snug">
          <div className="flex shrink-0 items-center gap-1.5 font-medium">
            {scout ? <span className="bg-black px-1 text-white">проба</span> : null}
            {row.p_ok != null ? <span>шанс {fmtPct(row.p_ok)}</span> : null}
          </div>
          <div className="min-w-0 text-right">
            <div className="font-medium">{row.outlet_id}</div>
            <div>
              {row.outlet_type}, {row.district}
            </div>
            {row.rep_name ? <div>ТП {row.rep_name}</div> : null}
          </div>
        </div>
        {row.p_ok != null ? (
          <div className="mt-2">
            <ChanceBar p={row.p_ok} />
          </div>
        ) : null}
        <h3 className="mt-3 text-[15px] leading-snug font-medium">{row.sku_name}</h3>
        <div className="mt-1 font-display text-[38px] leading-none whitespace-nowrap @[240px]:text-[44px]">
          +{fmtKzt(row.amount_kzt)}
        </div>
        <div className="mt-1 text-sm">в месяц, {fmtUnits(row.units)}</div>
        {risk != null ? (
          <div className="mt-3 border-t border-dashed border-current pt-2 text-[13px] leading-snug">
            не уйдёт — заморозим {fmtKzt(risk)}
          </div>
        ) : null}
      </article>
      {showReason ? <p className="mt-2 text-sm text-pretty text-muted-foreground">{row.reason}</p> : null}
    </div>
  );
}

/** Ряд ценников под кромкой полки: 1 колонка на телефоне, 2 — на планшете, 3 — на десктопе. */
export function TagShelf({ rows }: { rows: PlanRowLite[] }) {
  return (
    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((r) => (
        <li key={`${r.rep_name ?? ""}-${r.outlet_id}-${r.sku_id}`} className="min-w-0 pb-8">
          <ShelfEdge />
          <div className="px-3 sm:px-4">
            <PlacementCard row={r} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** «Не продавать»: красная верхняя линия 3 px, красная сумма заморозки и одна фраза. */
export function StopRow({ row }: { row: PlanRowLite }) {
  const frozen = row.frozen_kzt != null && row.frozen_kzt > 0 ? row.frozen_kzt : null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-t-[3px] border-stop pt-2.5">
      <div className="min-w-0">
        <div className="leading-snug font-medium">{row.sku_name}</div>
        <div className="mt-0.5 leading-snug">
          <OutletChip row={row} />
        </div>
      </div>
      {frozen != null ? (
        <div className="text-right font-display text-[28px] leading-none whitespace-nowrap text-stop">−{fmtKzt(frozen)}</div>
      ) : (
        <span />
      )}
      <p className="col-span-2 mt-1.5 text-sm text-pretty">{row.reason}</p>
    </div>
  );
}
