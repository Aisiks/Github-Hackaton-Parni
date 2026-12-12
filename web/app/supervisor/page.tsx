import Link from "next/link";
import { getSupervisors } from "@/lib/data";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { fmtKztShort } from "@/components/shared/format";

export default function SupervisorsPage() {
  const svs = getSupervisors();
  return (
    <>
      <PageHeader title="Супервайзеры" subtitle="Выберите супервайзера, чтобы увидеть сводку по его ТП." />
      {svs.length === 0 ? (
        <EmptyState title="Нет данных">Запустите python pipeline/run.py</EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {svs.map((sv) => (
            <li key={sv.supervisor_id}>
              <Link href={`/supervisor/${sv.supervisor_id}/`} className="block rounded-xl border p-4 hover:bg-muted">
                <div className="font-semibold">{sv.supervisor_id}</div>
                <div className="text-sm text-muted-foreground">
                  {sv.reps.length} ТП · новые +{fmtKztShort(sv.new.amount_kzt)}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
