import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { fmtKzt } from "@/components/shared/format";
import { Section } from "@/components/insights/bars";
import { SeasonCalendar, type Calendar } from "@/components/shelf/season-calendar";
import { getSkuImages, readJsonOptional } from "@/lib/data";
import { getSkus } from "@/lib/explore-data";
import type { Sku } from "@/lib/types";

export const metadata: Metadata = { title: "Товары — Полка" };

export default function SkusPage() {
  const skus = getSkus();
  if (skus.length === 0) {
    return (
      <>
        <PageHeader title="Товары" />
        <EmptyState title="Нет данных">Нет web/public/data/skus.json — запустите python pipeline/run.py.</EmptyState>
      </>
    );
  }
  const calendar = readJsonOptional<Calendar>("calendar.json");
  const groups = new Map<string, Sku[]>();
  for (const s of skus) groups.set(s.group, [...(groups.get(s.group) ?? []), s]);

  return (
    <>
      <PageHeader
        title="Товары"
        subtitle={`${skus.length} товаров в пяти группах. Сверху — когда какую группу ставить, ниже — в каких точках товар продаётся лучше.`}
      />

      {calendar ? (
        <Section
          id="calendar"
          title="Календарь постановок"
          lead="Высота пачки — продажи группы в этом месяце против среднего месяца года. Сезон — месяцы на 15% выше среднего. Жёлтый ценник — когда ставить: за месяц до сезона, чтобы к пику товар уже стоял."
        >
          <SeasonCalendar data={calendar} images={getSkuImages()} />
        </Section>
      ) : null}

      <Section title="Категории точек по товару" lead="Выберите товар: покажем, в каких точках он продаётся лучше всего и почему.">
        <div className="space-y-10">
          {[...groups.entries()].map(([g, list]) => (
            <section key={g}>
              <h3 className="text-lg font-semibold">
                {g}
                <span className="ml-2 text-sm font-normal text-muted-foreground">{list.length}</span>
              </h3>
              <ul className="mt-2 grid border-t sm:grid-cols-2 sm:gap-x-8">
                {list.map((s) => (
                  <li key={s.sku_id} className="border-b">
                    <Link
                      href={`/sku/${s.sku_id}/`} prefetch={false}
                      className="flex items-baseline justify-between gap-3 py-3 transition-colors duration-150 hover:bg-muted/60 focus-visible:bg-muted/60"
                    >
                      <span className="min-w-0 truncate font-medium">{s.name}</span>
                      <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                        {fmtKzt(s.price_kzt)}, партия {s.min_pack} шт
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Section>
    </>
  );
}
