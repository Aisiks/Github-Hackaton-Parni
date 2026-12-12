import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRep, getReps, getSkuImages } from "@/lib/data";
import { newPack } from "@/components/shelf/items";
import { BackLink } from "@/components/shared/back-link";
import { StatCard } from "@/components/shared/stat-card";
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
  return { title: rep ? `${rep.rep_name}: план на месяц — Полка` : "План ТП — Полка" };
}

export default async function RepPage({ params }: PageProps<"/rep/[id]">) {
  const { id } = await params;
  const rep = getRep(id);
  if (!rep) notFound();

  const t = rep.totals;
  const images = getSkuImages();
  const nScout = rep.new.filter((r) => r.scout).length;
  const hasRisk = rep.new.some((r) => r.risk_kzt != null);
  const riskTotal = rep.new.reduce((s, r) => s + (r.risk_kzt ?? 0), 0);
  const hasFrozen = rep.do_not_sell.some((r) => r.frozen_kzt != null);
  const frozenTotal = rep.do_not_sell.reduce((s, r) => s + (r.frozen_kzt ?? 0), 0);

  return (
    <>
      <BackLink href="/">Все ТП</BackLink>

      <section aria-labelledby="hero">
        <h1 id="hero" className="flex flex-wrap items-baseline gap-x-4 leading-none">
          <span className="text-[32px] font-medium sm:text-[52px]">{rep.rep_name}, декабрь:</span>
          <span className="font-display text-[60px] sm:text-[96px]">+{fmtKzt(t.new.amount_kzt)}</span>
        </h1>
        <p className="mt-3 max-w-3xl text-base text-pretty text-muted-foreground sm:mt-4 sm:text-lg">
          {rep.new.length} {plural(rep.new.length, ["новая постановка", "новые постановки", "новых постановок"])} на месяц,{" "}
          {fmtUnits(t.new.units)} и {fmtKg(t.new.kg)}
          {nScout > 0 ? `, из них ${nScout} ${plural(nScout, ["проба", "пробы", "проб"])}` : ""}. {rep.rep_id}, супервайзер{" "}
          {rep.supervisor_id}
          {t.outlets != null ? `, ${fmtQty(t.outlets)} точек` : ""}.
        </p>
      </section>

      <section aria-label="Итоги плана" className="mt-8 grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-3 sm:gap-x-8">
        <StatCard label="Берут сейчас" value={fmtKztShort(t.current.amount_kzt)} detail={`${fmtUnits(t.current.units)} в месяц`} />
        <StatCard
          label="Не продавать"
          tone="stop"
          value={`${fmtQty(t.do_not_sell_count)} ${plural(t.do_not_sell_count, ["позиция", "позиции", "позиций"])}`}
          detail={hasFrozen ? `в них заморожено ${fmtKztShort(frozenTotal)}` : "точки, где товар не уходит"}
        />
        {hasRisk ? (
          <StatCard
            label="Если ни одна новая партия не уйдёт"
            className="col-span-2 sm:col-span-1"
            value={fmtKztShort(riskTotal)}
            detail="заморозится у магазинов; шанс каждой — на ценнике"
          />
        ) : null}
      </section>

      <div className="mt-10">
        <RepPlanTabs
          newItems={rep.new.map((r) => newPack(r, images))}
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
