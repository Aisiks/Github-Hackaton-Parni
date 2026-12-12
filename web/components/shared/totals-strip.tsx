import type { Amounts } from "@/lib/types";
import { fmtKg, fmtKzt, fmtKztShort, fmtUnits } from "./format";

/** Три итога плана: Поставить / Берут сейчас / Не продавать. Короткие суммы, точная — в подсказке. */
export function TotalsStrip({
  newAmt,
  current,
  doNotSellCount,
}: {
  newAmt: Amounts;
  current: Amounts;
  doNotSellCount: number;
}) {
  return (
    <dl className="grid grid-cols-3 gap-2 sm:gap-3">
      <div className="rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-600/15 sm:p-4">
        <dt className="text-xs font-medium text-emerald-800 sm:text-sm">Поставить</dt>
        <dd className="mt-1 text-lg font-semibold tabular-nums text-emerald-800 sm:text-2xl" title={fmtKzt(newAmt.amount_kzt)}>
          +{fmtKztShort(newAmt.amount_kzt)}
        </dd>
        <dd className="mt-0.5 text-xs tabular-nums text-emerald-800/70">
          {fmtUnits(newAmt.units)} · {fmtKg(newAmt.kg)}
        </dd>
      </div>
      <div className="rounded-xl bg-muted/60 p-3 ring-1 ring-border sm:p-4">
        <dt className="text-xs font-medium text-muted-foreground sm:text-sm">Берут сейчас</dt>
        <dd className="mt-1 text-lg font-semibold tabular-nums sm:text-2xl" title={fmtKzt(current.amount_kzt)}>
          {fmtKztShort(current.amount_kzt)}
        </dd>
        <dd className="mt-0.5 text-xs tabular-nums text-muted-foreground">
          {fmtUnits(current.units)} · {fmtKg(current.kg)}
        </dd>
      </div>
      <div className="rounded-xl bg-red-50 p-3 ring-1 ring-red-600/15 sm:p-4">
        <dt className="text-xs font-medium text-red-800 sm:text-sm">Не продавать</dt>
        <dd className="mt-1 text-lg font-semibold tabular-nums text-red-800 sm:text-2xl">{doNotSellCount}</dd>
        <dd className="mt-0.5 text-xs text-red-800/70">позиций</dd>
      </div>
    </dl>
  );
}
