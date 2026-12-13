import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRep, getReps, getSkuImages, getSwaps } from "@/lib/data";
import { BackLink } from "@/components/shared/back-link";
import { toLite } from "@/components/shared/plan-row";
import { fmtKg, fmtKzt, fmtQty, fmtUnits, plural } from "@/components/shared/format";
import { Shelf } from "@/components/shelf/shelf";
import { ShelfHead } from "@/components/shelf/shelf-head";
import { deadPack, gondolaItems, packs, swapPack } from "@/components/shelf/items";
import { Gondola } from "@/components/shelf/gondola";
import { CurrentTable, DeadList } from "./rep-lists";

export const dynamicParams = false;

/** На полке «Не продавать» — столько самых дорогих пачек; остальные списком по кнопке. */
const DEAD_ON_SHELF = 12;

export function generateStaticParams() {
  return getReps().map((r) => ({ id: r.rep_id }));
}

export async function generateMetadata({ params }: PageProps<"/rep/[id]">): Promise<Metadata> {
  const { id } = await params;
  const rep = getRep(id);
  return { title: rep ? `${rep.rep_name}: план на месяц — Полка` : "План ТП — Полка" };
}

export default async function RepPage({ params }: PageProps<"/rep/[id]">) {
  const { id } = await params;
  const rep = getRep(id);
  if (!rep) notFound();

  const t = rep.totals;
  const images = getSkuImages();
  const nScout = rep.new.filter((r) => r.scout).length;
  const guarantee = t.guarantee;

  const newShelf = gondolaItems(rep.new, images);

  const swaps = getSwaps()?.by_rep[rep.rep_id] ?? [];
  const swapShelf = packs(swaps.map((s) => swapPack(s, images)));
  const swapFrozen = swaps.reduce((s, x) => s + x.remove.frozen_kzt, 0);
  const swapAdded = swaps.reduce((s, x) => s + x.add.amount_kzt, 0);

  const dead = [...rep.do_not_sell].sort((a, b) => (b.frozen_kzt ?? 0) - (a.frozen_kzt ?? 0));
  // Самые дорогие залежи, но не больше двух пачек одного товара — иначе полка из одинаковых коробок.
  const perSku = new Map<string, number>();
  const deadTop = dead.filter((r) => {
    const n = perSku.get(r.sku_id) ?? 0;
    perSku.set(r.sku_id, n + 1);
    return n < 2;
  });
  const deadShelf = packs(deadTop.slice(0, DEAD_ON_SHELF).map((r) => deadPack(r, images)));
  const hasFrozen = dead.some((r) => r.frozen_kzt != null);
  const frozenTotal = dead.reduce((s, r) => s + (r.frozen_kzt ?? 0), 0);

  return (
    <>
      <BackLink href="/">Все ТП</BackLink>

      <section aria-labelledby="hero">
        <h1 id="hero" className="flex flex-wrap items-end gap-x-4 gap-y-3 leading-none">
          <span className="text-[30px] font-medium sm:text-[48px]">{rep.rep_name}, декабрь:</span>
          <span className="hero-tag font-display text-[52px] sm:text-[88px]">+{fmtKzt(t.new.amount_kzt)}</span>
        </h1>
        <p className="mt-4 max-w-3xl text-base text-pretty text-muted-foreground sm:text-lg">
          {rep.new.length} {plural(rep.new.length, ["новая постановка", "новые постановки", "новых постановок"])},{" "}
          {fmtUnits(t.new.units)} и {fmtKg(t.new.kg)} в месяц
          {nScout > 0 ? `, из них ${nScout} ${plural(nScout, ["проба", "пробы", "проб"])}` : ""}. {rep.rep_id}, супервайзер{" "}
          {rep.supervisor_id}
          {t.outlets != null ? `, ${fmtQty(t.outlets)} точек` : ""}.
        </p>
        {guarantee ? (
          <div className="guarantee mt-6">
            <span className="guarantee-seal" aria-hidden>
              гарантия
            </span>
            <p>
              Не продастся — заберём бесплатно. Гарантия на все {rep.new.length}{" "}
              {plural(rep.new.length, ["постановку", "постановки", "постановок"])} стоит{" "}
              <b className="font-display text-[26px] leading-none">{fmtKzt(guarantee.expected_cost_kzt)}</b>
              <span className="block text-sm text-muted-foreground">
                если не уйдёт ни одна партия, заберём на {fmtKzt(guarantee.worst_case_kzt)}
              </span>
            </p>
          </div>
        ) : null}
      </section>

      <div className="rack mt-10 sm:mt-14">
        {newShelf.length > 0 ? (
          <section aria-labelledby="sh-new" className="rack-level">
            <ShelfHead id="sh-new" title="Поставить">
              {newShelf.length} {plural(newShelf.length, ["постановка", "постановки", "постановок"])}: по три пачки на товар, проба — одна пачка с белым пунктирным ценником. Нажмите на пачку — шанс, сумма и почему.
            </ShelfHead>
            <Gondola items={newShelf} label="Поставить: новые постановки" />
          </section>
        ) : null}

        {swapShelf.length > 0 ? (
          <section aria-labelledby="sh-swap" className="rack-level">
            <ShelfHead id="sh-swap" title="Обмен" figure={`+${fmtKzt(swapAdded)}`}>
              В {swapShelf.length} {plural(swapShelf.length, ["точке", "точках", "точках"])} убираем мёртвый товар — освобождаем{" "}
              {fmtKzt(swapFrozen)} — и ставим на его место уверенный.
            </ShelfHead>
            <Shelf items={swapShelf} label="Обмен: мёртвый товар на уверенный" swapAuto />
          </section>
        ) : null}

        {rep.do_not_sell.length > 0 ? (
          <section aria-labelledby="sh-dead" className="rack-level">
            <ShelfHead
              id="sh-dead"
              title="Не продавать"
              figure={hasFrozen ? `−${fmtKzt(frozenTotal)}` : undefined}
              tone="stop"
            >
              {fmtQty(rep.do_not_sell.length)} {plural(rep.do_not_sell.length, ["позиция", "позиции", "позиций"])} лежат без движения
              {hasFrozen ? "; на стикере — сколько денег магазина в них заморожено" : ""}. На полке —{" "}
              {deadShelf.length} самых дорогих, не больше двух пачек одного товара.
            </ShelfHead>
            {deadShelf.length > 0 ? <Shelf items={deadShelf} label="Не продавать: самые дорогие залежи" /> : null}
            <DeadList rows={dead.map((r) => toLite(r))} />
          </section>
        ) : null}
      </div>

      <section aria-labelledby="sh-current" className="mt-16 sm:mt-20">
        <ShelfHead id="sh-current" title="Берут сейчас" figure={fmtKzt(t.current.amount_kzt)}>
          {fmtQty(rep.current.length)} {plural(rep.current.length, ["позиция", "позиции", "позиций"])}, {fmtUnits(t.current.units)} в
          месяц. Это склад, а не витрина: всё, что уже продаётся.
        </ShelfHead>
        <CurrentTable rows={[...rep.current].sort((a, b) => b.amount_kzt - a.amount_kzt).map((r) => toLite(r))} />
      </section>
    </>
  );
}
