import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/shared/back-link";
import { fmtKzt, fmtQty, fmtUnits, plural } from "@/components/shared/format";
import { Shelf } from "@/components/shelf/shelf";
import { ShelfHead } from "@/components/shelf/shelf-head";
import { deadPack, newPack, packs } from "@/components/shelf/items";
import { getSkuImages } from "@/lib/data";
import { getOutlet, getOutletPlan, getOutlets, getRepName } from "@/lib/explore-data";

export const dynamicParams = false;

/** Пыльных пачек на полке не больше 12, остальное — списком. */
const DEAD_ON_SHELF = 12;

export function generateStaticParams() {
  return getOutlets().map((o) => ({ id: o.outlet_id }));
}

export async function generateMetadata({ params }: PageProps<"/outlet/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: `Точка ${id} — Полка` };
}

export default async function OutletPage({ params }: PageProps<"/outlet/[id]">) {
  const { id } = await params;
  const o = getOutlet(id);
  if (!o) notFound();

  const plan = getOutletPlan(id);
  const repName = getRepName(o.rep_id);
  const images = getSkuImages();
  const newKzt = plan.new.reduce((s, r) => s + r.amount_kzt, 0);
  const frozen = plan.do_not_sell.reduce((s, r) => s + (r.frozen_kzt ?? 0), 0);
  const dead = [...plan.do_not_sell].sort((a, b) => (b.frozen_kzt ?? 0) - (a.frozen_kzt ?? 0));
  const current = [...plan.current].sort((a, b) => b.amount_kzt - a.amount_kzt);
  const curKzt = current.reduce((s, r) => s + r.amount_kzt, 0);

  const newShelf = packs(plan.new.map((r) => newPack(r, images, { here: true })));
  const deadShelf = packs(dead.slice(0, DEAD_ON_SHELF).map((r) => deadPack(r, images, { here: true })));
  const meta = [o.type, `район ${o.district}`, o.locality, o.area_m2 != null ? `${fmtQty(o.area_m2)} м²` : null].filter(Boolean).join(", ");

  return (
    <>
      <BackLink href="/outlet/">Все точки</BackLink>

      <section aria-labelledby="hero">
        <h1 id="hero" className="text-[32px] leading-tight font-medium sm:text-[48px]">
          Точка {o.outlet_id}
        </h1>
        <p className="mt-2 max-w-3xl text-base text-pretty text-muted-foreground sm:text-lg">
          {meta[0].toUpperCase() + meta.slice(1)}. ТП{" "}
          <Link href={`/rep/${o.rep_id}/`} className="font-medium text-foreground underline decoration-shelf-edge underline-offset-4 hover:decoration-foreground">
            {repName ?? o.rep_id}
          </Link>
          .{o.is_key_account ? " Ключевой клиент (сеть)." : ""}
          {o.is_new ? " Новая точка: истории мало, прогноз менее надёжен." : ""}
        </p>
        <div className="mt-5">
          <h2 className="text-base font-semibold">Кто сюда ходит</h2>
          {o.profile.length > 0 ? (
            <>
              <ul className="mt-2 flex flex-wrap gap-2">
                {o.profile.map((p) => (
                  <li key={p} className="rounded-[2px] bg-secondary px-2 py-1 text-sm">
                    {p}
                  </li>
                ))}
              </ul>
              <p className="mt-2 max-w-2xl text-sm text-pretty text-muted-foreground">
                По фактическим продажам: точка берёт товары-маркеры аудитории минимум в 1,5 раза больше, чем типичная точка того же типа.
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">Ничего не выделяется: обычная точка своего типа или мало данных.</p>
          )}
        </div>
      </section>

      <div className="rack mt-10 sm:mt-14">
        <section aria-labelledby="sh-new" className="rack-level">
          <ShelfHead id="sh-new" title="Поставить" figure={newShelf.length > 0 ? `+${fmtKzt(newKzt)}` : undefined}>
            {newShelf.length > 0
              ? `${newShelf.length} ${plural(newShelf.length, ["постановка", "постановки", "постановок"])} из плана ТП на месяц. Нажмите на пачку — на обороте шанс и почему.`
              : "В плане ТП новых постановок сюда нет."}
          </ShelfHead>
          {newShelf.length > 0 ? <Shelf items={newShelf} label={`Поставить в точку ${o.outlet_id}`} /> : null}
        </section>

        {plan.do_not_sell.length > 0 ? (
          <section aria-labelledby="sh-dead" className="rack-level">
            <ShelfHead id="sh-dead" title="Не продавать" figure={frozen > 0 ? `−${fmtKzt(frozen)}` : undefined} tone="stop">
              {fmtQty(plan.do_not_sell.length)} {plural(plan.do_not_sell.length, ["товар лежит", "товара лежат", "товаров лежат"])} без
              движения{frozen > 0 ? "; на стикере — сколько денег магазина в нём заморожено" : ""}.
              {plan.do_not_sell.length > deadShelf.length ? ` На полке — ${deadShelf.length} самых дорогих, все — в списке ниже.` : ""}
            </ShelfHead>
            {deadShelf.length > 0 ? <Shelf items={deadShelf} label={`Не продавать в точку ${o.outlet_id}`} /> : null}
            {plan.do_not_sell.length > deadShelf.length ? (
              <details className="mt-4">
                <summary className="inline-flex h-10 cursor-pointer items-center text-sm font-medium underline decoration-shelf-edge underline-offset-4">
                  Показать все {plan.do_not_sell.length}
                </summary>
                <ul className="mt-2 border-t">
                  {dead.map((r) => (
                    <li key={r.sku_id} className="border-b py-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <Link href={`/sku/${r.sku_id}/`} prefetch={false} className="min-w-0 font-medium underline-offset-4 hover:underline">
                          {r.sku_name}
                        </Link>
                        {r.frozen_kzt != null && r.frozen_kzt > 0 ? (
                          <span className="shrink-0 text-sm font-medium text-stop tabular-nums">−{fmtKzt(r.frozen_kzt)}</span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm text-pretty text-muted-foreground">{r.reason}</p>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </section>
        ) : null}
      </div>

      <div className="mt-16 grid gap-12 sm:mt-20 lg:grid-cols-2 lg:gap-10">
        {o.top_skus.length > 0 ? (
          <section aria-labelledby="h-top" className="min-w-0">
            <ShelfHead id="h-top" title="Что берёт больше всего">
              Средние продажи в месяц по товарам, которые здесь уже стоят.
            </ShelfHead>
            <ul className="border-t">
              {o.top_skus.map((s) => (
                <li key={s.sku_id} className="flex items-baseline justify-between gap-3 border-b py-3">
                  <Link href={`/sku/${s.sku_id}/`} prefetch={false} className="min-w-0 truncate underline-offset-4 hover:underline">
                    {s.sku_name}
                  </Link>
                  <span className="shrink-0 font-medium tabular-nums">{fmtUnits(s.units)} в месяц</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {current.length > 0 ? (
          <section aria-labelledby="h-cur" className="min-w-0">
            <ShelfHead id="h-cur" title="Берут сейчас" figure={fmtKzt(curKzt)}>
              Ожидание на следующий месяц по каждому товару.
            </ShelfHead>
            <ul className="border-t">
              {current.map((r) => (
                <li key={r.sku_id} className="flex items-baseline justify-between gap-3 border-b py-3">
                  <span className="min-w-0">
                    <Link href={`/sku/${r.sku_id}/`} prefetch={false} className="underline-offset-4 hover:underline">
                      {r.sku_name}
                    </Link>
                    <span className="block text-sm text-pretty text-muted-foreground">{r.reason}</span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="font-medium">{fmtKzt(r.amount_kzt)}</span>
                    <span className="block text-sm text-muted-foreground">{fmtUnits(r.units)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}
