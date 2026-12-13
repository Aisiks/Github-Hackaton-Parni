import type { ReactNode } from "react";

export type Bar = { label: ReactNode; value: number; display: ReactNode; tone?: "primary" | "muted" | "red" | "green" | "amber"; note?: ReactNode };

// Цвета полки: чёрный — главное, серый — фон/контроль, жёлтый ценник — «хорошо», красный — только стоп.
const TONES = {
  primary: "bg-black",
  muted: "bg-shelf",
  red: "bg-stop",
  green: "bg-tag shadow-[inset_0_0_0_1px_var(--tag-ink)]",
  amber: "bg-shelf-edge",
} as const;

/**
 * Горизонтальные полоски без JS (рендерятся на сервере). Длина ∝ value от 0 до max.
 * `marker` — вертикальная линия-ориентир (например, «×1 — перекоса нет»).
 */
export function BarList({ bars, max, marker }: { bars: Bar[]; max?: number; marker?: { value: number; label: string } }) {
  const top = max ?? Math.max(...bars.map((b) => b.value), marker?.value ?? 0) * 1.05;
  return (
    <ul className="space-y-2.5">
      {bars.map((b, i) => (
        <li key={i} className="grid grid-cols-[minmax(7rem,11rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate" title={typeof b.label === "string" ? b.label : undefined}>
            {b.label}
          </span>
          <span className="relative h-5 rounded-[2px] bg-secondary">
            <span
              className={`absolute inset-y-0 left-0 rounded-[2px] ${TONES[b.tone ?? "primary"]}`}
              style={{ width: `${Math.max(1.5, (b.value / top) * 100)}%` }}
            />
            {marker ? (
              <span
                className="absolute -inset-y-1 w-px bg-foreground/60"
                style={{ left: `${(marker.value / top) * 100}%` }}
                aria-hidden
              />
            ) : null}
          </span>
          <span className="min-w-12 text-right font-medium tabular-nums">{b.display}</span>
          {b.note ? <span className="col-span-3 -mt-1.5 text-xs text-muted-foreground">{b.note}</span> : null}
        </li>
      ))}
      {marker ? (
        <li className="grid grid-cols-[minmax(7rem,11rem)_1fr_auto] gap-3 text-xs text-muted-foreground">
          <span />
          <span className="relative h-4">
            <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${(marker.value / top) * 100}%` }}>
              ↑ {marker.label}
            </span>
          </span>
          <span className="min-w-12" />
        </li>
      ) : null}
    </ul>
  );
}

/** Секция-полка: кромка сверху, заголовок, одна строка пояснения. Без карточек и теней. */
export function Section({ title, lead, children, id }: { title: ReactNode; lead?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="pt-6 sm:pt-8">
      <div aria-hidden className="h-4 border-t-[3px] border-shelf-edge bg-shelf" />
      <h2 className="mt-6 text-2xl text-balance sm:text-[28px]">{title}</h2>
      {lead ? <p className="mt-2 max-w-3xl text-base text-pretty text-muted-foreground">{lead}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** Крупная цифра с подписью; accent — цифра на жёлтом ценнике. */
export function Stat({ label, value, hint, accent }: { label: ReactNode; value: ReactNode; hint?: ReactNode; accent?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-[40px] leading-none">
        <span className={accent ? "inline-block rounded-[2px] bg-tag px-1.5 pt-0.5 text-tag-ink" : ""}>{value}</span>
      </div>
      {hint ? <div className="mt-2 text-sm text-pretty text-muted-foreground">{hint}</div> : null}
    </div>
  );
}

/** Тег-«пилюля» (профиль аудитории, категория и т.п.). */
export function Tag({ children, tone = "gray" }: { children: ReactNode; tone?: "gray" | "violet" | "green" | "red" | "amber" | "blue" }) {
  // Ярлыки — как наклейки на полке: серая, жёлтая (ценник), красная (стоп).
  const tones = {
    gray: "bg-secondary text-black",
    violet: "bg-secondary text-black",
    green: "bg-tag text-tag-ink",
    red: "bg-stop text-white",
    amber: "bg-tag-track text-tag-ink",
    blue: "bg-secondary text-black",
  } as const;
  return (
    <span className={`inline-flex items-center rounded-[2px] px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>
  );
}
