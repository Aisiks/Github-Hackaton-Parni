import type { CSSProperties } from "react";
import type { PackImg } from "./items";

/**
 * Неинтерактивная полка-витрина (юнит-чарт): пачка = доля постановок.
 * null — пустое место на полке. Чтение для скринридера — в caption у родителя (сама полка aria-hidden).
 */
export function MiniShelf({
  slots,
}: {
  slots: ({ img: PackImg; dusty?: boolean } | null)[];
}) {
  const maxCm = Math.max(...slots.map((s) => s?.img.height_cm ?? 0), 1);
  return (
    <ul aria-hidden className="shelf shelf-mini shelf-static" style={{ "--max-cm": maxCm, "--n": slots.length } as CSSProperties}>
      {slots.map((s, i) => (
        <li key={i} className="shelf-cell">
          {s ? (
            <span className="pack-spot">
              <span className="pack" data-dusty={s.dusty || undefined} style={{ "--h": s.img.height_cm } as CSSProperties}>
                <span className="pack-shadow" />
                {/* eslint-disable-next-line @next/next/no-img-element -- статический экспорт */}
                <img src={s.img.src} width={s.img.w} height={s.img.h} alt="" loading="lazy" decoding="async" />
                {s.dusty ? <span className="mini-dot" /> : null}
              </span>
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
