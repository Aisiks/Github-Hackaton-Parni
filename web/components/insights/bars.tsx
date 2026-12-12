import type { ReactNode } from "react";

export type Bar = { label: ReactNode; value: number; display: ReactNode; tone?: "primary" | "muted" | "red" | "green" | "amber"; note?: ReactNode };

const TONES = {
  primary: "bg-primary",
  muted: "bg-muted-foreground/40",
  red: "bg-red-500",
  green: "bg-emerald-500",
  amber: "bg-amber-500",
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
          <span className="relative h-5 rounded bg-muted">
            <span
              className={`absolute inset-y-0 left-0 rounded ${TONES[b.tone ?? "primary"]}`}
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

/** Карточка-секция с заголовком и пояснением. */
export function Section({ title, lead, children, id }: { title: ReactNode; lead?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="rounded-xl border bg-card p-4 sm:p-5">
      <h2 className="text-lg font-semibold tracking-tight text-balance">{title}</h2>
      {lead ? <p className="mt-1 text-sm text-muted-foreground text-pretty">{lead}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Крупная цифра с подписью. */
export function Stat({ label, value, hint, accent }: { label: ReactNode; value: ReactNode; hint?: ReactNode; accent?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${accent ? "border-primary/40 bg-primary/5" : "bg-card"}`}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {hint ? <div className="mt-1 text-xs text-muted-foreground text-pretty">{hint}</div> : null}
    </div>
  );
}

/** Тег-«пилюля» (профиль аудитории, категория и т.п.). */
export function Tag({ children, tone = "gray" }: { children: ReactNode; tone?: "gray" | "violet" | "green" | "red" | "amber" | "blue" }) {
  const tones = {
    gray: "bg-muted text-muted-foreground ring-border",
    violet: "bg-violet-50 text-violet-800 ring-violet-600/20",
    green: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
    red: "bg-red-50 text-red-800 ring-red-600/20",
    amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
    blue: "bg-sky-50 text-sky-800 ring-sky-600/20",
  } as const;
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}>{children}</span>
  );
}
