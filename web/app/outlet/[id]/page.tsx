import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { BackLink } from "@/components/shared/back-link";
import { PlacementCard, toLite } from "@/components/shared/plan-row";
import { fmtKzt, fmtKztShort, fmtQty, fmtUnits } from "@/components/shared/format";
import { Section, Stat, Tag } from "@/components/insights/bars";
import { getOutlet, getOutletPlan, getOutlets, getRepName } from "@/lib/explore-data";

export const dynamicParams = false;

export function generateStaticParams() {
  return getOutlets().map((o) => ({ id: o.outlet_id }));
}

export async function generateMetadata({ params }: PageProps<"/outlet/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: `Точка ${id} · Полка` };
}

export default async function OutletPage({ params }: PageProps<"/outlet/[id]">) {
  const { id } = await params;
  const o = getOutlet(id);
  if (!o) notFound();

  const plan = getOutletPlan(id);
  const repName = getRepName(o.rep_id);
  const curKzt = plan.current.reduce((s, r) => s + r.amount_kzt, 0);
  const newKzt = plan.new.reduce((s, r) => s + r.amount_kzt, 0);
  const frozen = plan.do_not_sell.reduce((s, r) => s + (r.frozen_kzt ?? 0), 0);
  const hasFrozen = plan.do_not_sell.some((r) => r.frozen_kzt != null);
  const current = [...plan.current].sort((a, b) => b.amount_kzt - a.amount_kzt);

  return (
    <>
      <BackLink href="/outlet/">Все точки</BackLink>
      <PageHeader
        eyebrow={[o.type, `район ${o.district}`, o.locality, o.area_m2 != null ? `${fmtQty(o.area_m2)} м²` : null].filter(Boolean).join(" · ")}
        title={`Точка ${o.outlet_id}`}
        subtitle={
          <>
            ТП:{" "}
            <Link href={`/rep/${o.rep_id}/`} className="font-medium text-foreground underline-offset-4 hover:underline">
              {repName ?? o.rep_id}
            </Link>
            {o.is_key_account ? " · ключевой клиент (сеть)" : ""}
            {o.is_new ? " · новая точка: истории мало, прогноз менее надёжен" : ""}
          </>
        }
      />

      <div className="space-y-5">
        <Section
          title="Кто сюда ходит"
          lead="По фактическим продажам: точка берёт товары-маркеры аудитории минимум в 1,5 раза больше, чем типичная точка того же типа."
        >
          {o.profile.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {o.profile.map((p) => (
                <Tag key={p} tone="violet">
                  {p}
                </Tag>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Ничего не выделяется — обычная точка своего типа (или мало данных).</p>
          )}
        </Section>

        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Берут сейчас, в месяц" value={fmtKztShort(curKzt)} hint={`${plan.current.length} товаров`} />
          <Stat
            accent
            label="Предлагаем поставить"
            value={plan.new.length > 0 ? `+${fmtKztShort(newKzt)}` : "—"}
            hint={plan.new.length > 0 ? `${plan.new.length} товаров в месяц` : "в плане ТП новых постановок сюда нет"}
          />
          <Stat
            label="Убрать / не продавать"
            value={plan.do_not_sell.length}
            hint={hasFrozen && frozen > 0 ? `заморожено ${fmtKzt(frozen)} денег магазина` : undefined}
          />
        </div>

        {o.top_skus.length > 0 ? (
          <Section title="Что берёт больше всего" lead="Средние продажи в месяц по товарам, которые здесь уже стоят.">
            <ul className="divide-y">
              {o.top_skus.map((s) => (
                <li key={s.sku_id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                  <Link href={`/sku/${s.sku_id}/`} className="min-w-0 truncate underline-offset-2 hover:underline">
                    {s.sku_name}
                  </Link>
                  <span className="shrink-0 font-medium tabular-nums">{fmtUnits(s.units)}/мес</span>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        {plan.new.length > 0 ? (
          <Section title="Что предлагаем поставить" lead="Из плана ТП на месяц: прогноз продаж, шанс продать партию и риск в тенге.">
            <div className="grid gap-3 sm:grid-cols-2">
              {plan.new.map((r) => (
                <PlacementCard key={r.sku_id} row={toLite(r)} />
              ))}
            </div>
          </Section>
        ) : null}

        {plan.do_not_sell.length > 0 ? (
          <Section title="Что убрать и сюда не продавать" lead="Товар не уходит: деньги магазина лежат на полке.">
            <ul className="divide-y">
              {plan.do_not_sell.map((r) => (
                <li key={r.sku_id} className="py-3">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/sku/${r.sku_id}/`} className="font-medium leading-snug underline-offset-2 hover:underline">
                      {r.sku_name}
                    </Link>
                    {r.frozen_kzt != null && r.frozen_kzt > 0 ? (
                      <span className="shrink-0 text-sm font-medium tabular-nums text-red-700">{fmtKzt(r.frozen_kzt)}</span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm text-red-800 text-pretty">{r.reason}</p>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        {current.length > 0 ? (
          <Section title="Берут сейчас" lead="Ожидание на следующий месяц по каждому товару.">
            <ul className="divide-y">
              {current.map((r) => (
                <li key={r.sku_id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0">
                    <Link href={`/sku/${r.sku_id}/`} className="underline-offset-2 hover:underline">
                      {r.sku_name}
                    </Link>
                    <span className="block text-xs text-muted-foreground">{r.reason}</span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="font-medium">{fmtKzt(r.amount_kzt)}</span>
                    <span className="block text-xs text-muted-foreground">{fmtUnits(r.units)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
      </div>
    </>
  );
}
