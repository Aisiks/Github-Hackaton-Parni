"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { DistrictStat } from "@/lib/explore-data";
import { DistrictMap } from "./district-map";

/** [outlet_id, type, district, rep_name, profile] — компактно, чтобы 3000 точек не раздували страницу. */
export type OutletLite = [string, string, string, string, string[]];

const LIMIT = 60;

export function OutletSearch({ outlets, types, districts }: { outlets: OutletLite[]; types: string[]; districts: DistrictStat[] }) {
  const [q, setQ] = useState("");
  const [type, setType] = useState<string | null>(null);
  const [district, setDistrict] = useState<string | null>(null);

  const found = useMemo(() => {
    const s = q.trim().toLowerCase();
    return outlets.filter(
      ([id, t, d, rep, prof]) =>
        (!type || t === type) &&
        (!district || d === district) &&
        (!s || id.toLowerCase().includes(s) || d.toLowerCase().includes(s) || rep.toLowerCase().includes(s) || prof.some((p) => p.includes(s))),
    );
  }, [outlets, q, type, district]);

  return (
    <div>
      {districts.length > 0 ? (
        <div className="mb-5">
          <DistrictMap districts={districts} selected={district} onSelect={setDistrict} />
        </div>
      ) : null}
      {district ? (
        <div className="mb-2 flex items-center gap-2 text-sm">
          <span>
            Район <span className="font-semibold">{district}</span>
          </span>
          <button type="button" onClick={() => setDistrict(null)} className="inline-flex min-h-6 items-center text-sm text-foreground underline decoration-shelf-edge underline-offset-4 hover:decoration-foreground">
            сбросить
          </button>
        </div>
      ) : null}
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Номер точки (O0714), район (Р12), имя ТП или аудитория"
        className="h-11 w-full rounded-[3px] border border-shelf-edge bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
        aria-label="Поиск точки"
      />
      <div className="mt-3 flex flex-wrap gap-1.5">
        {[null, ...types].map((t) => (
          <button
            key={t ?? "all"}
            type="button"
            onClick={() => setType(t)}
            className={
              "h-9 rounded-[2px] px-3 text-sm font-medium transition-colors duration-150 " +
              (type === t ? "bg-foreground text-background" : "bg-secondary text-foreground hover:bg-shelf")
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
      <ul className="mt-2 border-t">
        {found.slice(0, LIMIT).map(([id, t, d, rep, prof]) => (
          <li key={id} className="border-b">
            <Link href={`/outlet/${id}/`} prefetch={false} className="flex min-h-12 items-center gap-3 py-2.5 transition-colors duration-150 hover:bg-muted/60">
              <span className="min-w-0">
                <span className="font-medium">{id}</span>
                <span className="ml-2 text-sm text-muted-foreground">
                  {t}, {d}
                  {rep ? `, ТП ${rep}` : ""}
                </span>
                {prof.length > 0 ? <span className="block truncate text-sm text-muted-foreground">{prof.join(", ")}</span> : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
