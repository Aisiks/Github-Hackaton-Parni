"use client";

/*
  Машина времени: что было бы, если бы летом ТП ставили товар только при нашем шансе от порога.
  Переключатель порога (30 / 50 / 70%) — пачки на «нашей» полке исчезают и возвращаются (opacity + −8 px, 200 мс);
  reduced-motion — только opacity.
*/

import { useState, type CSSProperties } from "react";
import { fmtKztShort, fmtPct, fmtQty, plural } from "@/components/shared/format";
import type { TpBacktestThreshold } from "@/lib/types";
import type { PackImg } from "./items";

export type TimeMachineData = {
  n: number;
  dead_share_tp: number;
  frozen_kzt_tp: number;
  thresholds: { p: number; t: TpBacktestThreshold }[];
};

const SLOTS = 20;

/** Мёртвые места у ТП — равномерно по полке, детерминированно. */
function spread(k: number, n: number): number[] {
  const out: number[] = [];
  for (let j = 0; j < k; j++) out.push(Math.min(n - 1, Math.floor(((j + 0.5) * n) / k)));
  return out;
}

function Mini({ slots }: { slots: { img: PackImg; dusty: boolean; gone: boolean }[] }) {
  const maxCm = Math.max(...slots.map((s) => s.img.height_cm), 1);
  return (
    <ul aria-hidden className="shelf shelf-mini shelf-static" style={{ "--max-cm": maxCm, "--n": slots.length } as CSSProperties}>
      {slots.map((s, i) => (
        <li key={i} className="shelf-cell">
          <span className="pack-spot">
            <span
              className="pack pack-fade"
              data-dusty={s.dusty || undefined}
              data-gone={s.gone || undefined}
              style={{ "--h": s.img.height_cm } as CSSProperties}
            >
              <span className="pack-shadow" />
              {/* eslint-disable-next-line @next/next/no-img-element -- статический экспорт */}
              <img src={s.img.src} width={s.img.w} height={s.img.h} alt="" loading="lazy" decoding="async" />
              {s.dusty ? <span className="mini-dot" /> : null}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function TimeMachine({ data, imgs }: { data: TimeMachineData; imgs: PackImg[] }) {
  const ths = data.thresholds;
  const [p, setP] = useState(ths.find((x) => x.p === 0.5)?.p ?? ths[0]?.p);
  const cur = ths.find((x) => x.p === p) ?? ths[0];
  if (!cur || imgs.length === 0) return null;
  const t = cur.t;

  const pics = Array.from({ length: SLOTS }, (_, i) => imgs[i % imgs.length]);
  const tpDead = Math.round(data.dead_share_tp * SLOTS);
  const deadIdx = spread(tpDead, SLOTS);
  const kept = Math.round((t.kept_n / data.n) * SLOTS);
  const keptDead = Math.round(t.dead_share * kept);
  const liveIdx = pics.map((_, i) => i).filter((i) => !deadIdx.includes(i));
  const keepLive = new Set(spread(Math.min(liveIdx.length, kept - keptDead), liveIdx.length).map((j) => liveIdx[j]));
  const keepDead = new Set(spread(Math.min(deadIdx.length, keptDead), deadIdx.length).map((j) => deadIdx[j]));

  const tpSlots = pics.map((img, i) => ({ img, dusty: deadIdx.includes(i), gone: false }));
  const ourSlots = pics.map((img, i) => ({
    img,
    dusty: deadIdx.includes(i),
    gone: !(keepLive.has(i) || keepDead.has(i)),
  }));
  const perPack = Math.round(data.n / SLOTS / 10) * 10;

  return (
    <div>
      <div role="radiogroup" aria-label="Ставим, если наш шанс не ниже" className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-muted-foreground">Ставим, если шанс от</span>
        {ths.map((x) => (
          <button
            key={x.p}
            type="button"
            role="radio"
            aria-checked={x.p === p}
            onClick={() => setP(x.p)}
            className={`btn-press h-11 min-w-16 rounded-[3px] px-4 font-display text-xl ${
              x.p === p ? "bg-tag text-tag-ink" : "border border-black bg-white hover:bg-secondary"
            }`}
          >
            {fmtPct(x.p)}
          </button>
        ))}
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-4" aria-live="polite">
        <div>
          <dt className="text-sm text-muted-foreground">Не заморозили бы</dt>
          <dd className="mt-1 font-display text-[36px] leading-none sm:text-[44px]">{fmtKztShort(t.frozen_avoided_kzt)}</dd>
          <dd className="mt-1 text-sm">{fmtPct(t.frozen_avoided_share)} от {fmtKztShort(data.frozen_kzt_tp)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Поставили бы</dt>
          <dd className="mt-1 font-display text-[36px] leading-none sm:text-[44px]">{fmtQty(t.kept_n)}</dd>
          <dd className="mt-1 text-sm">из {fmtQty(data.n)} постановок ТП</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Не продались бы</dt>
          <dd className="mt-1 font-display text-[36px] leading-none text-stop sm:text-[44px]">{fmtPct(t.dead_share)}</dd>
          <dd className="mt-1 text-sm">у ТП — {fmtPct(data.dead_share_tp)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Продажи</dt>
          <dd className="mt-1 font-display text-[36px] leading-none sm:text-[44px]">−{fmtPct(1 - t.sales_kept_share)}</dd>
          <dd className="mt-1 text-sm">столько продаж ТП потеряли бы</dd>
        </div>
      </dl>

      <div className="mt-8 grid gap-6">
        <figure>
          <Mini slots={tpSlots} />
          <figcaption className="mt-2 text-sm">
            Как поставили ТП: {tpDead} из {SLOTS} пачек не продались за 2 месяца
          </figcaption>
        </figure>
        <figure>
          <Mini slots={ourSlots} />
          <figcaption className="mt-2 text-sm">
            Как поставили бы мы при шансе от {fmtPct(p)}: {kept} {plural(kept, ["пачка", "пачки", "пачек"])}, из них {keptDead}{" "}
            {plural(keptDead, ["не продалась", "не продались", "не продались"])}
          </figcaption>
        </figure>
        <p className="text-sm text-muted-foreground">
          Одна пачка — около {fmtQty(perPack)} постановок. Серая с красной точкой — за 2 месяца не продано ни одной партии.
        </p>
      </div>
    </div>
  );
}
