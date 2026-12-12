import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { fmtKzt } from "@/components/shared/format";
import { getSkus } from "@/lib/explore-data";
import type { Sku } from "@/lib/types";

export const metadata: Metadata = { title: "Товары · Полка" };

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
  const groups = new Map<string, Sku[]>();
  for (const s of skus) groups.set(s.group, [...(groups.get(s.group) ?? []), s]);

  return (
    <>
      <PageHeader
        title="Категории точек по товару"
        subtitle={`${skus.length} товаров. Выберите товар — увидите, в каких точках он продаётся лучше всего и почему.`}
      />
      <div className="space-y-7">
        {[...groups.entries()].map(([g, list]) => (
          <section key={g}>
            <h2 className="mb-2 text-lg font-semibold">
              {g}
              <span className="ml-2 text-sm font-normal text-muted-foreground">{list.length}</span>
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {list.map((s) => (
                <li key={s.sku_id}>
                  <Link
                    href={`/sku/${s.sku_id}/`}
                    className="flex items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2.5 transition-colors duration-150 hover:border-foreground/30 hover:bg-muted/50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{s.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {fmtKzt(s.price_kzt)} · партия {s.min_pack} шт
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">{s.sku_id} →</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
