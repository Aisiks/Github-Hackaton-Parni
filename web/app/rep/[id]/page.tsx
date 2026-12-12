import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Search, Snowflake } from "lucide-react";
import { getRep, getReps } from "@/lib/data";
import { BackLink } from "@/components/shared/back-link";
import { StatCard } from "@/components/shared/stat-card";
import { CountUp } from "@/components/shared/count-up";
import { toLite } from "@/components/shared/plan-row";
import { fmtKg, fmtKzt, fmtKztShort, fmtQty, fmtUnits, plural } from "@/components/shared/format";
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
  const hasFrozen = rep.do_not_sell.some((r) => r.frozen_kzt != null);
  const frozenTotal = rep.do_not_sell.reduce((s, r) => s + (r.frozen_kzt ?? 0), 0);

  const eyebrow = [rep.rep_id, `супервайзер ${rep.supervisor_id}`, t.outlets != null ? `${t.outlets} точек` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <BackLink href="/">Все ТП</BackLink>
      <div className="mb-6">
        <div className="text-sm text-muted-foreground">{eyebrow}</div>
        <h1 className="mt-1 text-3xl font-semibold sm:text-4xl">{rep.rep_name}</h1>
      </div>

      <section className="grid gap-4 lg:grid-cols-3" aria-label="Итоги плана">
        <div className="flex flex-col justify-between gap-6 rounded-3xl bg-card p-6 shadow-card sm:p-8 lg:col-span-2">
          <div>
            <div className="text-sm font-medium text-muted-foreground">Новые постановки принесут</div>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <CountUp
                value={t.new.amount_kzt}
                prefix="+"
                className="font-display text-[44px] leading-none font-bold tracking-tight text-money sm:text-7xl"
              />
              <span className="font-display text-lg font-medium text-foreground/70 sm:text-2xl">за месяц</span>
            </div>
            <p className="mt-4 text-sm text-muted-foreground sm:text-base">
              {rep.new.length} {plural(rep.new.length, ["постановка", "постановки", "постановок"])}
              {nScout > 0 ? (
                <>
                  {" "}
                  · <Search className="inline size-4 -translate-y-px" aria-hidden /> из них {nScout}{" "}
                  {plural(nScout, ["разведка", "разведки", "разведок"])}
                </>
              ) : null}{" "}
              · {fmtUnits(t.new.units)} · {fmtKg(t.new.kg)}
            </p>
          </div>
          {hasRisk ? (
            <div className="flex items-start gap-2 rounded-2xl bg-risk-soft px-4 py-3 text-sm text-risk-ink">
              <Snowflake className="mt-0.5 size-4 shrink-0 text-risk" aria-hidden />
              <span>
                Худший случай: если ни одна партия не уйдёт, у магазинов заморозится{" "}
                <b className="font-semibold">{fmtKzt(riskTotal)}</b>. Шанс каждой постановки — в карточках ниже.
              </span>
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
          <StatCard
            label="Берут сейчас"
            value={fmtKztShort(t.current.amount_kzt)}
            detail={`${fmtUnits(t.current.units)} · ${fmtKg(t.current.kg)} в месяц`}
          />
          <StatCard
            label="Не продавать"
            tone="stop"
            value={`${fmtQty(t.do_not_sell_count)} ${plural(t.do_not_sell_count, ["позиция", "позиции", "позиций"])}`}
            detail={hasFrozen ? `${fmtKztShort(frozenTotal)} денег магазинов под заморозкой` : "точки, где товар не уходит"}
          />
        </div>
      </section>

      <div className="mt-8">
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
