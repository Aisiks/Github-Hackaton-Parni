import Link from "next/link";
import { getSupervisors } from "@/lib/data";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { fmtKztShort } from "@/components/shared/format";

export const metadata = { title: "Супервайзеры · Полка" };

export default function SupervisorsPage() {
  const svs = getSupervisors();
  return (
    <>
      <PageHeader title="Супервайзеры" subtitle="Сводка по команде: сумма плана, лучшие постановки, риски и «мёртвый» товар." />
      {svs.length === 0 ? (
        <EmptyState title="Нет данных">Запустите python pipeline/run.py</EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {svs.map((sv) => (
            <li key={sv.supervisor_id}>
              <Link
                href={`/supervisor/${sv.supervisor_id}/`}
                className="block rounded-xl border bg-card p-4 transition-colors duration-150 hover:border-foreground/30 hover:bg-muted/50"
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-base font-semibold">{sv.supervisor_id}</span>
                  <span className="text-xs text-muted-foreground">{sv.reps.length} ТП</span>
                </div>
                <div className="mt-1 truncate text-sm text-muted-foreground">{sv.reps.map((r) => r.rep_name).join(", ")}</div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Поставить</dt>
                    <dd className="font-medium tabular-nums text-emerald-700">+{fmtKztShort(sv.new.amount_kzt)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Сейчас</dt>
                    <dd className="font-medium tabular-nums">{fmtKztShort(sv.current.amount_kzt)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Не продавать</dt>
                    <dd className="font-medium tabular-nums">{sv.do_not_sell_count}</dd>
                  </div>
                </dl>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
