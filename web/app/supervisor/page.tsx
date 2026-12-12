import Link from "next/link";
import { getSupervisors } from "@/lib/data";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { fmtKzt, fmtKztShort, fmtQty } from "@/components/shared/format";

export const metadata = { title: "Супервайзеры — Полка" };

export default function SupervisorsPage() {
  const svs = getSupervisors();
  return (
    <>
      <PageHeader title="Супервайзеры" subtitle="Сводка по команде: сумма плана, лучшие постановки, где заморожены деньги и разведка." />
      {svs.length === 0 ? (
        <EmptyState title="Нет данных">JSON в web/public/data ещё не выгружены.</EmptyState>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-2 border-black text-left text-muted-foreground">
                <th scope="col" className="py-2 pr-3 font-normal">
                  Супервайзер
                </th>
                <th scope="col" className="hidden py-2 pr-3 font-normal md:table-cell">
                  ТП
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  Новые, ₸ в месяц
                </th>
                <th scope="col" className="hidden py-2 pr-3 text-right font-normal sm:table-cell">
                  Берут сейчас
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  Не продавать
                </th>
              </tr>
            </thead>
            <tbody>
              {svs.map((sv) => (
                <tr key={sv.supervisor_id} className="relative border-b border-border align-top hover:bg-secondary">
                  <th scope="row" className="py-3 pr-3 text-left font-normal">
                    <Link
                      href={`/supervisor/${sv.supervisor_id}/`}
                      className="font-medium after:absolute after:inset-0 hover:underline"
                    >
                      {sv.supervisor_id}
                    </Link>
                    <div className="text-muted-foreground md:hidden">{sv.reps.length} ТП</div>
                  </th>
                  <td className="hidden py-3 pr-3 text-muted-foreground md:table-cell">{sv.reps.map((r) => r.rep_name).join(", ")}</td>
                  <td className="py-3 pr-3 text-right font-medium whitespace-nowrap">+{fmtKzt(sv.new.amount_kzt)}</td>
                  <td className="hidden py-3 pr-3 text-right whitespace-nowrap sm:table-cell">{fmtKztShort(sv.current.amount_kzt)}</td>
                  <td className="py-3 text-right whitespace-nowrap text-stop">{fmtQty(sv.do_not_sell_count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
