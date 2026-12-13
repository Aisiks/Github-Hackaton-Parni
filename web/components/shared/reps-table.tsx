import Link from "next/link";
import type { RepSummary } from "@/lib/types";
import { fmtKzt, fmtKztShort, fmtQty } from "./format";

/** Плотная таблица ТП: строка целиком ведёт в план ТП. */
export function RepsTable({ reps, showSupervisor = true }: { reps: RepSummary[]; showSupervisor?: boolean }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b-2 border-black text-left text-muted-foreground">
            <th scope="col" className="py-2 pr-3 font-normal">
              ТП
            </th>
            {showSupervisor ? (
              <th scope="col" className="hidden py-2 pr-3 font-normal sm:table-cell">
                Супервайзер
              </th>
            ) : null}
            <th scope="col" className="py-2 pr-3 text-right font-normal">
              Новые, ₸ в месяц
            </th>
            <th scope="col" className="hidden py-2 pr-3 text-right font-normal md:table-cell">
              Берут сейчас
            </th>
            <th scope="col" className="py-2 text-right font-normal">
              Не продавать
            </th>
          </tr>
        </thead>
        <tbody>
          {reps.map((r) => (
            <tr key={r.rep_id} className="relative border-b border-border hover:bg-secondary">
              <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                <Link href={`/rep/${r.rep_id}/`} prefetch={false} className="font-medium after:absolute after:inset-0 hover:underline">
                  {r.rep_name}
                </Link>{" "}
                <span className="text-muted-foreground">{r.rep_id}</span>
              </th>
              {showSupervisor ? (
                <td className="hidden py-2.5 pr-3 sm:table-cell">
                  <Link href={`/supervisor/${r.supervisor_id}/`} prefetch={false} className="relative z-10 underline decoration-shelf underline-offset-4 hover:decoration-black">
                    {r.supervisor_id}
                  </Link>
                </td>
              ) : null}
              <td className="py-2.5 pr-3 text-right font-medium whitespace-nowrap">+{fmtKzt(r.totals.new.amount_kzt)}</td>
              <td className="hidden py-2.5 pr-3 text-right whitespace-nowrap md:table-cell">{fmtKztShort(r.totals.current.amount_kzt)}</td>
              <td className="py-2.5 text-right whitespace-nowrap text-stop">{fmtQty(r.totals.do_not_sell_count)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
