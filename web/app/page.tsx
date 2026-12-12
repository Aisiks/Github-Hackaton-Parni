import Link from "next/link";
import { getSupervisors } from "@/lib/data";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { fmtKztShort } from "@/components/shared/format";
import type { RepSummary } from "@/lib/types";

function RepCard({ rep }: { rep: RepSummary }) {
  const t = rep.totals;
  return (
    <Link
      href={`/rep/${rep.rep_id}/`}
      className="group block rounded-xl border bg-card p-4 transition-colors duration-150 hover:border-foreground/30 hover:bg-muted/50"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-base font-semibold">{rep.rep_name}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{rep.rep_id}</span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Поставить</dt>
          <dd className="font-medium tabular-nums text-emerald-700">+{fmtKztShort(t.new.amount_kzt)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Берут сейчас</dt>
          <dd className="font-medium tabular-nums">{fmtKztShort(t.current.amount_kzt)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Не продавать</dt>
          <dd className="font-medium tabular-nums">{t.do_not_sell_count}</dd>
        </div>
      </dl>
    </Link>
  );
}

export default function Home() {
  const svs = getSupervisors();
  const nReps = svs.reduce((s, sv) => s + sv.reps.length, 0);

  return (
    <>
      <PageHeader
        title="Чей план открыть?"
        subtitle={
          nReps > 0
            ? `${nReps} торговых представителей · ${svs.length} супервайзеров. Суммы — в месяц.`
            : undefined
        }
      />
      {svs.length === 0 ? (
        <EmptyState title="Нет данных">Запустите python pipeline/run.py — он положит JSON в web/public/data.</EmptyState>
      ) : (
        <div className="space-y-8">
          {svs.map((sv) => (
            <section key={sv.supervisor_id} aria-labelledby={`sv-${sv.supervisor_id}`}>
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <h2 id={`sv-${sv.supervisor_id}`} className="text-lg font-semibold">
                  Супервайзер {sv.supervisor_id}
                  <span className="ml-2 text-sm font-normal text-muted-foreground">{sv.reps.length} ТП</span>
                </h2>
                <Link
                  href={`/supervisor/${sv.supervisor_id}/`}
                  className="shrink-0 text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Сводка →
                </Link>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {sv.reps.map((r) => (
                  <li key={r.rep_id}>
                    <RepCard rep={r} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
