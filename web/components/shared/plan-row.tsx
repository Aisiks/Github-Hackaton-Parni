import { Search, Snowflake } from "lucide-react";
import type { PlanRow } from "@/lib/types";
import { fmtKg, fmtKzt, fmtPct, fmtUnits } from "./format";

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

/** Точка чипом: «O2947 · сеть · Р01» (+ ТП, если строка из сводки супервайзера). */
export function OutletChip({ row }: { row: PlanRowLite }) {
  const outlet = (
    <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-secondary px-2 py-0.5 text-xs text-foreground/75">
      <span className="font-medium text-foreground">{row.outlet_id}</span>
      <span aria-hidden>·</span>
      {row.outlet_type}
      <span aria-hidden>·</span>
      {row.district}
    </span>
  );
  if (!row.rep_name) return outlet;
  // ТП — отдельным чипом: на узком экране переносится строкой ниже, а не обрезается.
  return (
    <span className="inline-flex max-w-full flex-wrap gap-1">
      {outlet}
      <span className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-foreground">
        ТП {row.rep_name}
      </span>
    </span>
  );
}

/** Полоска-шкала шанса: зелёная заливка = p_ok. */
export function ChanceBar({ p }: { p: number }) {
  const pct = Math.max(0, Math.min(1, p)) * 100;
  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 text-xs text-muted-foreground">шанс продать за 2 мес</span>
      <div
        className="h-2 min-w-16 flex-1 overflow-hidden rounded-full bg-money-soft"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        aria-label="Шанс, что партия уйдёт за 2 месяца"
      >
        <div className="h-full rounded-full bg-money" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right text-sm font-semibold text-money">{fmtPct(p)}</span>
    </div>
  );
}

export function RiskChip({ kzt }: { kzt: number }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-risk-soft px-2 py-1 text-xs font-medium text-risk-ink ring-1 ring-risk/25 ring-inset">
      <Snowflake className="size-3.5 text-risk" aria-hidden />
      если не уйдёт — заморозим {fmtKzt(kzt)}
    </span>
  );
}

/** Карточка новой постановки (главная сущность продукта). */
export function PlacementCard({ row }: { row: PlanRowLite }) {
  return (
    <article
      className={
        "flex h-full min-w-0 flex-col gap-3 rounded-2xl bg-card p-4 sm:p-6 " +
        (row.scout ? "border-2 border-dashed border-foreground/25" : "shadow-card")
      }
    >
      {row.scout ? (
        <div className="flex items-start gap-2 text-sm font-medium text-foreground">
          <Search className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Разведка <span className="font-normal text-muted-foreground">· пробная партия, нет дозаказа 3 недели — забрать</span>
          </span>
        </div>
      ) : null}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <h3 className="font-sans text-base leading-snug font-semibold tracking-normal">{row.sku_name}</h3>
          <OutletChip row={row} />
        </div>
        <div className="shrink-0 text-right">
          <div className="font-display text-lg font-semibold text-money sm:text-xl">+{fmtKzt(row.amount_kzt)}</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {fmtUnits(row.units)}/мес · {fmtKg(row.kg)}
          </div>
        </div>
      </div>
      {row.p_ok != null ? <ChanceBar p={row.p_ok} /> : null}
      {row.risk_kzt != null && row.risk_kzt > 0 ? (
        <div>
          <RiskChip kzt={row.risk_kzt} />
        </div>
      ) : null}
      <p className="text-sm text-foreground/85 text-pretty">{row.reason}</p>
    </article>
  );
}

/** Компактная строка для длинных списков «Берут сейчас» и «Не продавать». */
export function PlanListRow({ row, kind }: { row: PlanRowLite; kind: Exclude<PlanRowKind, "new"> }) {
  return (
    <div className="flex flex-col gap-2 py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <div className="leading-snug font-semibold">{row.sku_name}</div>
          <OutletChip row={row} />
        </div>
        {kind === "current" ? (
          <div className="shrink-0 text-right">
            <div className="font-semibold">{fmtKzt(row.amount_kzt)}</div>
            <div className="mt-1 text-xs text-muted-foreground">{fmtUnits(row.units)}/мес</div>
          </div>
        ) : row.frozen_kzt != null && row.frozen_kzt > 0 ? (
          <div className="shrink-0 text-right">
            <div className="font-semibold text-stop">{fmtKzt(row.frozen_kzt)}</div>
            <div className="mt-1 text-xs text-muted-foreground">заморожено</div>
          </div>
        ) : null}
      </div>
      <p className="text-sm text-foreground/85 text-pretty">{row.reason}</p>
    </div>
  );
}
