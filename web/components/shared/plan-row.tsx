import type { PlanRow } from "@/lib/types";
import { fmtKg, fmtKzt, fmtPct, fmtUnits } from "./format";

export type PlanRowKind = "new" | "current" | "do_not_sell";

/** Поля строки, которые реально нужны на экране (меньше данных в браузер). */
export type PlanRowLite = Pick<
  PlanRow,
  "outlet_id" | "outlet_type" | "district" | "sku_id" | "sku_name" | "units" | "amount_kzt" | "kg" | "reason" | "p_ok" | "risk_kzt" | "scout"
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
  if (extra?.rep_name) lite.rep_name = extra.rep_name;
  return lite;
}

function Pill({ tone, children }: { tone: "green" | "amber" | "red" | "violet" | "gray"; children: React.ReactNode }) {
  const tones = {
    green: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
    amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
    red: "bg-red-50 text-red-800 ring-red-600/20",
    violet: "bg-violet-50 text-violet-800 ring-violet-600/20",
    gray: "bg-muted text-muted-foreground ring-border",
  } as const;
  return (
    <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}>
      {children}
    </span>
  );
}

function chanceTone(p: number) {
  if (p >= 0.7) return "green" as const;
  if (p >= 0.4) return "amber" as const;
  return "red" as const;
}

/** Карточка одной строки плана: товар, точка (тип, район), шт/мес, ₸, «почему» и бейджи. */
export function PlanRowCard({ row, kind }: { row: PlanRowLite; kind: PlanRowKind }) {
  const showMoney = kind !== "do_not_sell";
  return (
    <div className="flex flex-col gap-1.5 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium leading-snug">{row.sku_name}</div>
          <div className="text-xs text-muted-foreground">
            Точка {row.outlet_id} · {row.outlet_type} · {row.district}
            {row.rep_name ? ` · ТП ${row.rep_name}` : null}
          </div>
        </div>
        {showMoney ? (
          <div className="shrink-0 text-right">
            <div className={`font-semibold tabular-nums ${kind === "new" ? "text-emerald-700" : ""}`}>
              {kind === "new" ? "+" : ""}
              {fmtKzt(row.amount_kzt)}
            </div>
            <div className="text-xs text-muted-foreground tabular-nums">
              {fmtUnits(row.units)}/мес · {fmtKg(row.kg)}
            </div>
          </div>
        ) : null}
      </div>
      <p className={`text-sm text-pretty ${kind === "do_not_sell" ? "text-red-800" : "text-muted-foreground"}`}>{row.reason}</p>
      {row.p_ok != null || row.risk_kzt != null || row.scout ? (
        <div className="flex flex-wrap gap-1.5">
          {row.scout ? <Pill tone="violet">Разведка</Pill> : null}
          {row.p_ok != null ? <Pill tone={chanceTone(row.p_ok)}>шанс {fmtPct(row.p_ok)}</Pill> : null}
          {row.risk_kzt != null && row.risk_kzt > 0 ? <Pill tone="gray">риск заморозки {fmtKzt(row.risk_kzt)}</Pill> : null}
        </div>
      ) : null}
    </div>
  );
}
