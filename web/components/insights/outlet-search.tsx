"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

/** [outlet_id, type, district, rep_name, profile] — компактно, чтобы 3000 точек не раздували страницу. */
export type OutletLite = [string, string, string, string, string[]];

const LIMIT = 60;

export function OutletSearch({ outlets, types }: { outlets: OutletLite[]; types: string[] }) {
  const [q, setQ] = useState("");
  const [type, setType] = useState<string | null>(null);

  const found = useMemo(() => {
    const s = q.trim().toLowerCase();
    return outlets.filter(
      ([id, t, d, rep, prof]) =>
        (!type || t === type) &&
        (!s || id.toLowerCase().includes(s) || d.toLowerCase().includes(s) || rep.toLowerCase().includes(s) || prof.some((p) => p.includes(s))),
    );
  }, [outlets, q, type]);

  return (
    <div>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Номер точки (O0714), район (Р12), имя ТП или аудитория"
        className="h-11 w-full rounded-lg border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
        aria-label="Поиск точки"
      />
      <div className="mt-3 flex flex-wrap gap-1.5">
        {[null, ...types].map((t) => (
          <button
            key={t ?? "all"}
            type="button"
            onClick={() => setType(t)}
            className={
              "h-8 rounded-full px-3 text-xs font-medium transition-colors duration-150 " +
              (type === t ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent")
            }
          >
            {t ?? "все типы"}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Найдено {found.length}
        {found.length > LIMIT ? `, показаны первые ${LIMIT} — уточните поиск` : ""}
      </p>
      <ul className="mt-2 divide-y rounded-xl border">
        {found.slice(0, LIMIT).map(([id, t, d, rep, prof]) => (
          <li key={id}>
            <Link href={`/outlet/${id}/`} className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-muted/50">
              <span className="min-w-0">
                <span className="font-medium">{id}</span>
                <span className="ml-2 text-sm text-muted-foreground">
                  {t} · {d}
                  {rep ? ` · ТП ${rep}` : ""}
                </span>
                {prof.length > 0 ? <span className="block truncate text-xs text-violet-700">{prof.join(" · ")}</span> : null}
              </span>
              <span className="shrink-0 text-muted-foreground" aria-hidden>
                →
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
