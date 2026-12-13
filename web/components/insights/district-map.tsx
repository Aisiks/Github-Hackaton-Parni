"use client";

import { useState } from "react";
import { fmtKztShort, fmtPct } from "@/components/shared/format";
import type { DistrictStat } from "@/lib/explore-data";

type Metric = "new" | "frozen" | "current";

const METRICS: { key: Metric; label: string; get: (d: DistrictStat) => number; color: string; hint: string }[] = [
  { key: "new", label: "Поставить", get: (d) => d.new_kzt, color: "255 212 0", hint: "сумма новых постановок из планов ТП, ₸ в месяц" },
  { key: "frozen", label: "Заморожено", get: (d) => d.frozen_kzt, color: "226 35 26", hint: "деньги магазинов в товаре из списка «не продавать»" },
  { key: "current", label: "Берут сейчас", get: (d) => d.current_kzt, color: "138 147 156", hint: "ожидаемые продажи стоящего товара, ₸ в месяц" },
];

/**
 * Схема районов: координат в данных нет, поэтому это сетка, а не настоящая карта.
 * Насыщенность клетки ∝ выбранной сумме. Клик по району — фильтр списка точек.
 */
export function DistrictMap({
  districts,
  selected,
  onSelect,
}: {
  districts: DistrictStat[];
  selected: string | null;
  onSelect: (d: string | null) => void;
}) {
  const [metric, setMetric] = useState<Metric>("new");
  const m = METRICS.find((x) => x.key === metric)!;
  const max = Math.max(...districts.map(m.get), 1);

  return (
    <div className="border-t-[3px] border-shelf-edge pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Районы</h2>
        <div className="flex gap-1" role="tablist" aria-label="Что показывать на схеме">
          {METRICS.map((x) => (
            <button
              key={x.key}
              type="button"
              role="tab"
              aria-selected={metric === x.key}
              onClick={() => setMetric(x.key)}
              className={
                "h-9 rounded-[2px] px-3 text-sm font-medium transition-colors duration-150 " +
                (metric === x.key ? "bg-foreground text-background" : "bg-secondary text-foreground hover:bg-shelf")
              }
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-muted-foreground text-pretty">
        Схема, а не карта: координат в данных нет. Цвет — {m.hint}. Нажмите на район, чтобы увидеть его точки.
      </p>

      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
        {districts.map((d) => {
          const v = m.get(d);
          const a = 0.08 + 0.72 * (v / max);
          const active = selected === d.district;
          return (
            <li key={d.district}>
              <button
                type="button"
                onClick={() => onSelect(active ? null : d.district)}
                aria-pressed={active}
                className={
                  "flex h-full w-full flex-col rounded-[3px] p-2.5 text-left ring-1 transition-shadow duration-150 hover:ring-foreground/40 " +
                  (active ? "ring-2 ring-foreground" : "ring-border")
                }
                style={{ backgroundColor: `rgb(${m.color} / ${a.toFixed(2)})` }}
              >
                <span className="flex items-baseline justify-between gap-1">
                  <span className="font-semibold">{d.district}</span>
                  <span className="text-[11px] text-foreground/70">{d.locality}</span>
                </span>
                <span className="mt-1 text-sm font-medium tabular-nums">{fmtKztShort(v)}</span>
                <span className="text-[11px] text-foreground/70">
                  {d.n} точек{metric === "new" ? `, ${d.new_count} пост.` : metric === "frozen" ? `, ${d.dns_count} поз.` : ""}
                </span>
                {d.top_profile ? (
                  <span className="mt-1 truncate text-[11px] text-foreground/80" title={d.top_profile.tag}>
                    {d.top_profile.tag}, {fmtPct(d.top_profile.share)}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
