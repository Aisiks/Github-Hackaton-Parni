import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PlacementCard, toLite } from "@/components/shared/plan-row";
import { fmtKzt, fmtPct } from "@/components/shared/format";
import { Section, Stat } from "@/components/insights/bars";
import { getModelQualityFull, getScoutGroups } from "@/lib/explore-data";

export const metadata: Metadata = { title: "Слоты-разведка · Полка" };

const STEPS = [
  {
    t: "Ставим пробную партию",
    d: "Пару слотов из 15 ТП отдаёт под точки, где модель не уверена: шанс продать партию средний, но ожидаемый результат в плюсе. Только минимальная партия.",
  },
  { t: "3 недели ждём дозаказ", d: "Если точка дозаказала — товар пошёл, постановка становится обычной." },
  {
    t: "Нет дозаказа — забираем",
    d: "Партию забираем, риск ограничен одной пачкой. А результат в любом случае попадает в модель — это честные данные без перекоса выбора.",
  },
];

export default function ScoutPage() {
  const groups = getScoutGroups();
  const q = getModelQualityFull();
  const rows = groups.flatMap((g) => g.rows);
  const risk = rows.reduce((s, r) => s + (r.risk_kzt ?? 0), 0);
  const plus = rows.reduce((s, r) => s + r.amount_kzt, 0);
  const pOk = rows.filter((r) => r.p_ok != null);
  const avgP = pOk.length ? pOk.reduce((s, r) => s + r.p_ok!, 0) / pOk.length : null;
  const topBias = q ? Object.entries(q.bias_by_group ?? {}).sort((a, b) => b[1] - a[1])[0] : undefined;

  return (
    <>
      <PageHeader
        title="Слоты-разведка"
        subtitle="Как система сама учится каждый месяц: часть постановок — эксперимент, а не ставка наверняка."
      />

      <div className="space-y-5">
        <Section
          title="Зачем"
          lead={
            <>
              ТП ставит товар туда, где он и так пойдёт. Поэтому в данных почти нет примеров «поставили наугад», и модель не знает, сколько
              на самом деле продаст новая точка
              {topBias ? (
                <>
                  {" "}
                  — для группы «{topBias[0]}» разница с уже стоящими точками ×{topBias[1].toString().replace(".", ",")} (
                  <Link href="/model/" className="underline underline-offset-2">
                    подробнее
                  </Link>
                  )
                </>
              ) : null}
              . Разведка каждый месяц добавляет такие примеры.
            </>
          }
        >
          <ol className="grid gap-3 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={i} className="rounded-lg border p-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-violet-100 text-sm font-semibold text-violet-800">
                  {i + 1}
                </div>
                <div className="mt-2 font-medium">{s.t}</div>
                <p className="mt-1 text-sm text-muted-foreground text-pretty">{s.d}</p>
              </li>
            ))}
          </ol>
        </Section>

        {rows.length === 0 ? (
          <EmptyState title="В текущем плане нет разведочных постановок">Они появятся в rep_*.json с полем scout: true.</EmptyState>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Разведочных постановок" value={rows.length} hint={`у ${groups.length} ТП`} />
              <Stat label="Средний шанс продать партию" value={avgP != null ? fmtPct(avgP) : "—"} hint="модель не уверена — поэтому и проверяем" />
              <Stat
                accent
                label="Максимальный риск"
                value={fmtKzt(risk)}
                hint={`если не уйдёт ни одна партия; при успехе +${fmtKzt(plus)} в месяц`}
              />
            </div>

            <Section title="Разведка по ТП" lead="Каждая — с фразой «почему» и стоп-правилом.">
              <div className="space-y-5">
                {groups.map((g) => (
                  <div key={g.rep_id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-semibold">{g.rep_name}</h3>
                      <Link href={`/rep/${g.rep_id}/`} className="shrink-0 text-sm text-primary underline-offset-4 hover:underline">
                        план ТП →
                      </Link>
                    </div>
                    <div className="mt-2 grid gap-3 sm:grid-cols-2">
                      {g.rows.map((r) => (
                        <PlacementCard key={`${r.outlet_id}-${r.sku_id}`} row={toLite(r)} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          </>
        )}
      </div>
    </>
  );
}
