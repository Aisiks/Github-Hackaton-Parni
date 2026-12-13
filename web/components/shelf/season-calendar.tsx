import type { CSSProperties } from "react";
import type { SkuImage } from "@/lib/types";

/** calendar.json: {группа: {"1".."12": индекс месяца к среднему году}} */
export type Calendar = Record<string, Record<string, number>>;

/** По одной упаковке на группу — иконка ряда (DESIGN_V3 §5). */
const GROUP_ICON: Record<string, string> = {
  "Импульс": "S01",
  "Шоколад плиточный": "S11",
  "Напитки и энергетики": "S19",
  "Снеки": "S28",
  "Корма для животных": "S37",
};

const SHORT = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const NOM = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
const PREP = ["январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"];

/** Сезон — месяцы, где продажи группы на 15% и больше выше среднего за год. */
const SEASON = 1.15;

const fmtX = (x: number) => `×${x.toFixed(2).replace(/0$/, "").replace(".", ",")}`;
const joinRu = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} и ${xs[xs.length - 1]}`);

type Run = { start: number; end: number; peak: number };

/** Сезонные отрезки по кругу года (декабрь соседствует с январём). Индексы месяцев 0..11. */
function seasonRuns(idx: number[]): Run[] {
  const hot = idx.map((v) => v >= SEASON);
  if (hot.every(Boolean)) return [];
  const first = hot.findIndex((h) => !h); // начинаем обход с «холодного» месяца, чтобы не разрезать отрезок через Новый год
  const runs: Run[] = [];
  let cur: number[] = [];
  for (let k = 1; k <= 12; k++) {
    const m = (first + k) % 12;
    if (hot[m]) cur.push(m);
    if ((!hot[m] || k === 12) && cur.length) {
      const peak = cur.reduce((a, b) => (idx[b] > idx[a] ? b : a));
      runs.push({ start: cur[0], end: cur[cur.length - 1], peak });
      cur = [];
    }
  }
  return runs.sort((a, b) => idx[b.peak] - idx[a.peak]);
}

function caption(idx: number[], runs: Run[]): string {
  if (runs.length === 0) {
    const hi = idx.indexOf(Math.max(...idx));
    const lo = idx.indexOf(Math.min(...idx));
    return `Сезона нет: от ${fmtX(idx[lo])} в ${PREP[lo]} до ${fmtX(idx[hi])} в ${PREP[hi]}. Ставить можно в любой месяц.`;
  }
  const put = runs.map((r) => PREP[(r.start + 11) % 12]);
  const what = runs.map((r) =>
    r.start === r.end
      ? `${NOM[r.peak]} ${fmtX(idx[r.peak])}`
      : `сезон ${NOM[r.start]}–${NOM[r.end]}, пик ${NOM[r.peak]} ${fmtX(idx[r.peak])}`,
  );
  return `Ставить в ${joinRu(put)}: ${what.join("; ")}.`;
}

export function SeasonCalendar({ data, images }: { data: Calendar; images: Record<string, SkuImage> }) {
  const rows = Object.entries(data)
    .map(([group, months]) => {
      const idx = Array.from({ length: 12 }, (_, m) => months[String(m + 1)] ?? 1);
      const runs = seasonRuns(idx);
      const put = new Set(runs.map((r) => (r.start + 11) % 12));
      const hot = new Set(idx.flatMap((v, m) => (v >= SEASON ? [m] : [])));
      const img = images[GROUP_ICON[group] ?? ""];
      return { group, idx, runs, put, hot, img, max: Math.max(...idx) };
    })
    .sort((a, b) => b.max - a.max);
  const top = Math.max(...rows.map((r) => r.max));

  return (
    <div className="cal">
      <div className="sr-only">
        <table>
          <caption>Сезонный индекс продаж по группам: 1 — средний месяц года</caption>
          <thead>
            <tr>
              <th scope="col">Группа</th>
              {NOM.map((m) => (
                <th key={m} scope="col">
                  {m}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.group}>
                <th scope="row">{r.group}</th>
                {r.idx.map((v, m) => (
                  <td key={m}>{fmtX(v)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {rows.map((r) => (
        <div key={r.group} className="cal-row">
          <div className="cal-head">
            <h3>{r.group}</h3>
            <p>{caption(r.idx, r.runs)}</p>
          </div>
          <ul aria-hidden className="shelf shelf-static cal-shelf cal-grid" style={{ "--max-cm": top, "--n": 12 } as CSSProperties}>
            {r.idx.map((v, m) => (
              <li key={m} className="shelf-cell" style={{ "--h": v } as CSSProperties}>
                {r.img ? (
                  <span className="pack-spot">
                    <span className="pack">
                      <span className="pack-shadow" />
                      {/* eslint-disable-next-line @next/next/no-img-element -- статический экспорт */}
                      <img src={r.img.src} width={r.img.w} height={r.img.h} alt="" loading="lazy" decoding="async" />
                    </span>
                  </span>
                ) : null}
                {r.hot.has(m) ? (
                  <span className="cal-x" data-peak={r.runs.some((x) => x.peak === m) || undefined}>
                    {fmtX(v)}
                  </span>
                ) : null}
                <span className="cal-tag" data-put={r.put.has(m) || undefined}>
                  {SHORT[m]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
