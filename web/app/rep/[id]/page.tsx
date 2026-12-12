import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRep, getReps } from "@/lib/data";
import { PageHeader } from "@/components/shared/page-header";
import { BackLink } from "@/components/shared/back-link";
import { TotalsStrip } from "@/components/shared/totals-strip";
import { toLite } from "@/components/shared/plan-row";
import { fmtKzt } from "@/components/shared/format";
import { RepPlanTabs } from "./rep-plan-tabs";

export const dynamicParams = false;

export function generateStaticParams() {
  return getReps().map((r) => ({ id: r.rep_id }));
}

export async function generateMetadata({ params }: PageProps<"/rep/[id]">): Promise<Metadata> {
  const { id } = await params;
  const rep = getRep(id);
  return { title: rep ? `${rep.rep_name} — план на месяц · Полка` : "План ТП · Полка" };
}

export default async function RepPage({ params }: PageProps<"/rep/[id]">) {
  const { id } = await params;
  const rep = getRep(id);
  if (!rep) notFound();

  const t = rep.totals;
  const nScout = rep.new.filter((r) => r.scout).length;
  const hasRisk = rep.new.some((r) => r.risk_kzt != null);
  const riskTotal = rep.new.reduce((s, r) => s + (r.risk_kzt ?? 0), 0);

  const eyebrow = [rep.rep_id, `супервайзер ${rep.supervisor_id}`, t.outlets != null ? `${t.outlets} точек` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <BackLink href="/">Все ТП</BackLink>
      <PageHeader eyebrow={eyebrow} title={rep.rep_name} subtitle="План на месяц: что поставить, что уже берут и куда не продавать." />

      <TotalsStrip newAmt={t.new} current={t.current} doNotSellCount={t.do_not_sell_count} />

      {rep.new.length > 0 ? (
        <p className="mt-3 text-sm text-muted-foreground text-pretty">
          {rep.new.length} новых постановок
          {nScout > 0 ? `, из них ${nScout} — разведка` : ""}
          {hasRisk ? (
            <>
              . Если ни одна партия не уйдёт, у магазинов заморозится{" "}
              <span className="font-medium text-foreground tabular-nums">{fmtKzt(riskTotal)}</span>
            </>
          ) : null}
          .
        </p>
      ) : null}

      <div className="mt-5">
        <RepPlanTabs
          rows={{
            new: rep.new.map((r) => toLite(r)),
            current: rep.current.map((r) => toLite(r)),
            do_not_sell: rep.do_not_sell.map((r) => toLite(r)),
          }}
        />
      </div>
    </>
  );
}
