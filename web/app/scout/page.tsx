import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { fmtKzt, fmtPct, plural } from "@/components/shared/format";
import { Shelf } from "@/components/shelf/shelf";
import { ShelfHead } from "@/components/shelf/shelf-head";
import { newPack, packs } from "@/components/shelf/items";
import { getSkuImages } from "@/lib/data";
import { getModelQualityFull, getScoutGroups } from "@/lib/explore-data";

export const metadata: Metadata = { title: "Слоты-разведка — Полка" };

/** Пачек на полке; все пробы — в таблице ниже. */
const ON_SHELF = 15;

const STEPS = [
  {
    t: "Ставим пробную партию",
    d: "Пару слотов из 15 ТП отдаёт под точки, где модель не уверена: шанс средний, но ожидаемый результат в плюсе. Только минимальная партия.",
  },
  { t: "3 недели ждём дозаказ", d: "Точка дозаказала — товар пошёл, постановка становится обычной." },
  {
    t: "Нет дозаказа — забираем",
    d: "Риск — одна партия. А результат в любом случае попадает в модель: это честные данные без перекоса выбора.",
  },
];

export default function ScoutPage() {
  const groups = getScoutGroups();
  const q = getModelQualityFull();
  const images = getSkuImages();
  const rows = groups.flatMap((g) => g.rows.map((r) => ({ ...r, rep_name: g.rep_name })));
  const risk = rows.reduce((s, r) => s + (r.risk_kzt ?? 0), 0);
  const plus = rows.reduce((s, r) => s + r.amount_kzt, 0);
  const pOk = rows.filter((r) => r.p_ok != null);
  const avgP = pOk.length ? pOk.reduce((s, r) => s + r.p_ok!, 0) / pOk.length : null;
  const topBias = q ? Object.entries(q.bias_by_group ?? {}).sort((a, b) => b[1] - a[1])[0] : undefined;
  // Самые денежные пробы, но не больше двух пачек одного товара: иначе полка — сплошь «Набор конфет».
  const perSku = new Map<string, number>();
  const shelfRows = [...rows]
    .sort((a, b) => b.amount_kzt - a.amount_kzt)
    .filter((r) => {
      const n = perSku.get(r.sku_id) ?? 0;
      perSku.set(r.sku_id, n + 1);
      return n < 2;
    })
    .slice(0, ON_SHELF);
  const shelf = packs(shelfRows.map((r) => newPack(r, images, { rep_name: r.rep_name })));

  return (
    <>
      <section aria-labelledby="hero">
        <h1 id="hero" className="text-[32px] leading-tight font-medium text-balance sm:text-[48px]">
          Слоты-разведка
        </h1>
        <p className="mt-2 max-w-3xl text-base text-pretty text-muted-foreground sm:text-lg">
          ТП ставит товар туда, где он и так пойдёт, поэтому модель почти не видит, как продаёт новая точка
          {topBias ? (
            <>
              {" "}
              (для группы «{topBias[0]}» разница ×{topBias[1].toString().replace(".", ",")},{" "}
              <Link href="/model/" className="text-foreground underline decoration-shelf-edge underline-offset-4 hover:decoration-foreground">
                где модель ошибается
              </Link>
              )
            </>
          ) : null}
          . Разведка каждый месяц добавляет такие примеры.
        </p>
      </section>

      <ol className="mt-10 grid gap-8 border-t-[3px] border-shelf-edge pt-6 sm:grid-cols-3 sm:gap-10">
        {STEPS.map((s, i) => (
          <li key={s.t} className="min-w-0">
            <span aria-hidden className="font-display text-[44px] leading-none">
              {i + 1}
            </span>
            <h2 className="mt-2 text-lg font-semibold">{s.t}</h2>
            <p className="mt-1 text-sm text-pretty text-muted-foreground sm:text-base">{s.d}</p>
          </li>
        ))}
      </ol>

      {rows.length === 0 ? (
        <div className="mt-12">
          <EmptyState title="В текущем плане нет разведочных постановок">Они появятся в rep_*.json с полем scout: true.</EmptyState>
        </div>
      ) : (
        <>
          <dl className="mt-12 grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3">
            <div>
              <dt className="text-sm text-muted-foreground">Разведочных постановок</dt>
              <dd className="mt-1 font-display text-[40px] leading-none">{rows.length}</dd>
              <dd className="mt-1 text-sm text-muted-foreground">
                у {groups.length} {plural(groups.length, ["ТП", "ТП", "ТП"])}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Средний шанс продать партию</dt>
              <dd className="mt-1 font-display text-[40px] leading-none">{avgP != null ? fmtPct(avgP) : "нет данных"}</dd>
              <dd className="mt-1 text-sm text-muted-foreground">модель не уверена, поэтому и проверяем</dd>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <dt className="text-sm text-muted-foreground">Если не уйдёт ни одна партия</dt>
              <dd className="mt-1 font-display text-[40px] leading-none text-stop">{fmtKzt(risk)}</dd>
              <dd className="mt-1 text-sm text-muted-foreground">при успехе +{fmtKzt(plus)} в месяц</dd>
            </div>
          </dl>

          <div className="rack mt-12 sm:mt-16">
            <section aria-labelledby="sh-scout" className="rack-level">
              <ShelfHead id="sh-scout" title="Пробы с самым большим плюсом">
                {shelf.length} из {rows.length}, не больше двух пачек одного товара. Белый пунктирный ценник — проба. Нажмите на пачку — на обороте шанс, риск и почему.
              </ShelfHead>
              <Shelf items={shelf} label="Пробы с самым большим плюсом" />
            </section>
          </div>

          <section aria-labelledby="h-all" className="mt-16 sm:mt-20">
            <ShelfHead id="h-all" title="Все пробы по ТП" />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b-2 border-foreground text-left text-muted-foreground">
                    <th scope="col" className="py-2 pr-4 font-normal">
                      Товар
                    </th>
                    <th scope="col" className="py-2 pr-4 font-normal">
                      Точка
                    </th>
                    <th scope="col" className="py-2 pr-4 text-right font-normal">
                      Шанс
                    </th>
                    <th scope="col" className="py-2 pr-4 text-right font-normal">
                      В месяц
                    </th>
                    <th scope="col" className="py-2 text-right font-normal">
                      Риск
                    </th>
                  </tr>
                </thead>
                {groups.map((g) => (
                  <tbody key={g.rep_id}>
                    <tr>
                      <th scope="rowgroup" colSpan={5} className="pt-5 pb-1 text-left text-base font-semibold">
                        <Link href={`/rep/${g.rep_id}/`} prefetch={false} className="inline-flex min-h-6 items-center underline decoration-shelf-edge underline-offset-4 hover:decoration-foreground">
                          {g.rep_name}
                        </Link>
                      </th>
                    </tr>
                    {g.rows.map((r) => (
                      <tr key={`${r.outlet_id}-${r.sku_id}`} className="border-b">
                        <td className="py-2 pr-4">{r.sku_name}</td>
                        <td className="py-2 pr-4">
                          <Link href={`/outlet/${r.outlet_id}/`} prefetch={false} className="inline-flex min-h-6 items-center underline-offset-4 hover:underline">
                            {r.outlet_id}
                          </Link>
                          <span className="text-muted-foreground">, {r.outlet_type}</span>
                        </td>
                        <td className="py-2 pr-4 text-right tabular-nums">{r.p_ok != null ? fmtPct(r.p_ok) : ""}</td>
                        <td className="py-2 pr-4 text-right font-medium tabular-nums">+{fmtKzt(r.amount_kzt)}</td>
                        <td className="py-2 text-right text-muted-foreground tabular-nums">
                          {r.risk_kzt != null ? fmtKzt(r.risk_kzt) : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
