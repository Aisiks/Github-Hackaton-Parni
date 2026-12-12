import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { BackLink } from "@/components/shared/back-link";
import { EmptyState } from "@/components/shared/empty-state";
import { fmtKzt, fmtPct, fmtQty } from "@/components/shared/format";
import { BarList, Section, Tag } from "@/components/insights/bars";
import { getSkuCategories, getSkus, ruDecimals } from "@/lib/explore-data";

export const dynamicParams = false;

export function generateStaticParams() {
  return getSkus().map((s) => ({ id: s.sku_id }));
}

export async function generateMetadata({ params }: PageProps<"/sku/[id]">): Promise<Metadata> {
  const { id } = await params;
  const s = getSkus().find((x) => x.sku_id === id);
  return { title: `${s?.name ?? id} — категории · Полка` };
}

const CAT_TONE: Record<string, "green" | "blue" | "gray" | "amber" | "red" | "violet"> = {
  A: "green",
  B: "green",
  C: "blue",
  D: "gray",
  E: "amber",
  F: "red",
  KA: "violet",
};

export default async function SkuPage({ params }: PageProps<"/sku/[id]">) {
  const { id } = await params;
  const sku = getSkus().find((x) => x.sku_id === id);
  if (!sku) notFound();
  const data = getSkuCategories(id);

  const cats = data?.categories ?? [];
  const regular = cats.filter((c) => c.category !== "KA");
  const ka = cats.find((c) => c.category === "KA");

  return (
    <>
      <BackLink href="/sku/">Все товары</BackLink>
      <PageHeader
        eyebrow={`${sku.group} · ${sku.sku_id}`}
        title={sku.name}
        subtitle={`${fmtKzt(sku.price_kzt)} за шт · минимальная партия ${sku.min_pack} шт (${fmtKzt(sku.price_kzt * sku.min_pack)})`}
      />

      {cats.length === 0 ? (
        <EmptyState title="Нет категорий для этого товара">Нет файла categories_{id}.json — запустите python pipeline/run.py.</EmptyState>
      ) : (
        <div className="space-y-5">
          {regular.length > 0 ? (
            <Section
              title="Сколько продаёт точка в каждой категории"
              lead={`Все одиночные точки разбиты на ${regular.length} равные корзины по потенциалу продаж этого товара: A — лучшие, ${regular[regular.length - 1].category} — слабые. Где товар уже стоит — по факту, где нет — по прогнозу. Сети — отдельно.`}
            >
              <BarList
                bars={regular.map((c) => ({
                  label: `Категория ${c.category}`,
                  value: c.median_units,
                  display: `${fmtQty(c.median_units)} шт`,
                  tone: c.category === "A" || c.category === "B" ? "green" : c.category === "C" || c.category === "D" ? "primary" : "amber",
                }))}
              />
              <p className="mt-2 text-xs text-muted-foreground">Медиана продаж, шт в месяц.</p>
            </Section>
          ) : null}

          <ul className="space-y-3">
            {[...regular, ...(ka ? [ka] : [])].map((c) => (
              <li key={c.category} className="rounded-xl border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Tag tone={CAT_TONE[c.category] ?? "gray"}>{c.category === "KA" ? "Сети" : `Категория ${c.category}`}</Tag>
                    <span className="text-sm text-muted-foreground">{fmtQty(c.n_outlets)} точек</span>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-semibold tabular-nums">{fmtQty(c.median_units)} шт/мес</span>
                    <span className="ml-2 text-xs text-muted-foreground tabular-nums">
                      обычно {fmtQty(c.p25)}–{fmtQty(c.p75)}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-sm text-pretty">{ruDecimals(c.phrase.replace(/^[\d.,]+–[\d.,]+ шт\/мес;\s*/, ""))}</p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>товар уже стоит в {fmtPct(c.share_stocked)} точек категории</span>
                  <span>
                    пример:{" "}
                    <Link href={`/outlet/${c.example_outlet}/`} className="font-medium text-foreground underline-offset-2 hover:underline">
                      точка {c.example_outlet}
                    </Link>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
