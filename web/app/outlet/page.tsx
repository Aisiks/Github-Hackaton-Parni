import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { OutletSearch, type OutletLite } from "@/components/insights/outlet-search";
import { getDistrictStats, getOutlets, getRepName } from "@/lib/explore-data";

export const metadata: Metadata = { title: "Точки — Полка" };

export default function OutletsPage() {
  const outlets = getOutlets();
  if (outlets.length === 0) {
    return (
      <>
        <PageHeader title="Точки" />
        <EmptyState title="Нет данных">Нет web/public/data/outlets.json — запустите python pipeline/run.py.</EmptyState>
      </>
    );
  }
  const counts = new Map<string, number>();
  for (const o of outlets) counts.set(o.type, (counts.get(o.type) ?? 0) + 1);
  const types = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  const lite: OutletLite[] = outlets.map((o) => [o.outlet_id, o.type, o.district, getRepName(o.rep_id) ?? "", o.profile]);

  return (
    <>
      <PageHeader
        title="Паспорт точки"
        subtitle={`${outlets.length} точек. Кто сюда ходит, что берёт, что предложить и что убрать.`}
      />
      <OutletSearch outlets={lite} types={types} districts={getDistrictStats()} />
    </>
  );
}
