import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/shared/back-link";
import { EmptyState } from "@/components/shared/empty-state";
import { fmtKzt, fmtPct, fmtQty } from "@/components/shared/format";
import { ShelfHead } from "@/components/shelf/shelf-head";
import { getSkuImages } from "@/lib/data";
import { getSkuCategories, getSkus, ruDecimals } from "@/lib/explore-data";

export const dynamicParams = false;

/** Фраза из pipeline начинается со строчной: делаем предложение. */
const sentence = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? "" : ".") : t);

export function generateStaticParams() {
  return getSkus().map((s) => ({ id: s.sku_id }));
}

export async function generateMetadata({ params }: PageProps<"/sku/[id]">): Promise<Metadata> {
  const { id } = await params;
  const s = getSkus().find((x) => x.sku_id === id);
  return { title: `${s?.name ?? id}: категории точек — Полка` };
}

export default async function SkuPage({ params }: PageProps<"/sku/[id]">) {
  const { id } = await params;
  const sku = getSkus().find((x) => x.sku_id === id);
  if (!sku) notFound();
  const data = getSkuCategories(id);
  const img = getSkuImages()[id];

  const cats = data?.categories ?? [];
  const regular = cats.filter((c) => c.category !== "KA");
  const ka = cats.find((c) => c.category === "KA");
  const top = Math.max(1, ...regular.map((c) => c.median_units));

  return (
    <>
      <BackLink href="/sku/">Все товары</BackLink>

      <section aria-labelledby="hero">
        <h1 id="hero" className="text-[32px] leading-tight font-medium text-balance sm:text-[48px]">
          {sku.name}
        </h1>
        <p className="mt-2 max-w-3xl text-base text-pretty text-muted-foreground sm:text-lg">
          {sku.group}, {fmtKzt(sku.price_kzt)} за штуку. Минимальная партия {sku.min_pack} шт, это{" "}
          {fmtKzt(sku.price_kzt * sku.min_pack)}.
        </p>
      </section>

      {cats.length === 0 ? (
        <div className="mt-10">
          <EmptyState title="Нет категорий для этого товара">Нет файла categories_{id}.json — запустите python pipeline/run.py.</EmptyState>
        </div>
      ) : (
        <>
          {regular.length > 0 ? (
            <section aria-labelledby="sh-cat" className="mt-10 sm:mt-14">
              <ShelfHead id="sh-cat" title="Сколько продаёт точка в каждой категории">
                Одиночные точки разбиты на {regular.length} равных корзин по продажам этого товара: A — лучшие,{" "}
                {regular[regular.length - 1].category} — слабые. Высота пачки — медиана продаж в месяц. Где товар уже стоит — по факту,
                где нет — по прогнозу. Сети — отдельно, у них своя шкала.
              </ShelfHead>
              <div className="sr-only">
                <table>
                  <caption>Медиана продаж по категориям, шт в месяц</caption>
                  <tbody>
                    {regular.map((c) => (
                      <tr key={c.category}>
                        <th scope="row">Категория {c.category}</th>
                        <td>{fmtQty(c.median_units)} шт</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul
                aria-hidden
                className="shelf shelf-static cat-shelf"
                style={{ "--max-cm": 1, "--n": regular.length } as CSSProperties}
              >
                {regular.map((c) => (
                  <li key={c.category} className="shelf-cell" style={{ "--h": c.median_units / top } as CSSProperties}>
                    {img ? (
                      <span className="pack-spot">
                        <span className="pack">
                          <span className="pack-shadow" />
                          {/* eslint-disable-next-line @next/next/no-img-element -- статический экспорт */}
                          <img src={img.src} width={img.w} height={img.h} alt="" loading="lazy" decoding="async" />
                        </span>
                      </span>
                    ) : null}
                    <span className={`tag ${c.category === "A" ? "tag-yes" : "tag-plain"}`}>
                      <b>{c.category}</b>
                      <small>{fmtQty(c.median_units)} шт</small>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="h-cats" className="mt-16 sm:mt-20">
            <ShelfHead id="h-cats" title="Кто в каждой категории" />
            <ul className="border-t">
              {[...regular, ...(ka ? [ka] : [])].map((c) => (
                <li key={c.category} className="grid gap-x-6 gap-y-2 border-b py-5 sm:grid-cols-[88px_minmax(0,1fr)_auto]">
                  <span className="font-display text-[40px] leading-none">{c.category === "KA" ? "Сети" : c.category}</span>
                  <div className="min-w-0">
                    <p className="text-base text-pretty">{sentence(ruDecimals(c.phrase.replace(/^[\d.,]+–[\d.,]+ шт\/мес;\s*/, "")))}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {fmtQty(c.n_outlets)} точек, товар уже стоит в {fmtPct(c.share_stocked)}. Пример:{" "}
                      <Link
                        href={`/outlet/${c.example_outlet}/`}
                        className="font-medium text-foreground underline decoration-shelf-edge underline-offset-4 hover:decoration-foreground"
                      >
                        точка {c.example_outlet}
                      </Link>
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <span className="text-lg font-semibold tabular-nums">{fmtQty(c.median_units)} шт в месяц</span>
                    <span className="block text-sm text-muted-foreground tabular-nums">
                      обычно {fmtQty(c.p25)}–{fmtQty(c.p75)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
