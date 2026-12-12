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
        <EmptyState title="Нет данных">JSON в web/public/data ещё не выгружены.</EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {svs.map((sv) => (
            <li key={sv.supervisor_id} className="min-w-0">
              <Link
                href={`/supervisor/${sv.supervisor_id}/`}
                className="block h-full rounded-2xl bg-card p-6 shadow-card transition-shadow duration-150 hover:shadow-lift"
              >
                <div className="flex items-baseline justify-between">
                  <span className="font-display text-xl font-semibold">{sv.supervisor_id}</span>
                  <span className="text-xs text-muted-foreground">{sv.reps.length} ТП</span>
                </div>
                <div className="mt-1 truncate text-sm text-muted-foreground">{sv.reps.map((r) => r.rep_name).join(", ")}</div>
                <div className="mt-4 font-display text-3xl font-semibold text-money">+{fmtKztShort(sv.new.amount_kzt)}</div>
                <div className="text-xs text-muted-foreground">новыми постановками за месяц</div>
                <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-4 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Сейчас</dt>
                    <dd className="font-medium">{fmtKztShort(sv.current.amount_kzt)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Не продавать</dt>
                    <dd className="font-medium text-stop">{sv.do_not_sell_count}</dd>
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
