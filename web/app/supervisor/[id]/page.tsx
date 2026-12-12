import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Snowflake } from "lucide-react";
import { getSupervisorRows, getSupervisors } from "@/lib/data";
import { BackLink } from "@/components/shared/back-link";
import { StatCard } from "@/components/shared/stat-card";
import { PlacementCard, toLite } from "@/components/shared/plan-row";
import { fmtKg, fmtKzt, fmtKztShort, fmtQty, fmtUnits, plural } from "@/components/shared/format";
import { TeamChart, type TeamBar } from "./team-chart";

export const dynamicParams = false;

export function generateStaticParams() {
  return getSupervisors().map((s) => ({ id: s.supervisor_id }));
}

export async function generateMetadata({ params }: PageProps<"/supervisor/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: `Супервайзер ${id} · Полка` };
}

function Card({
  title,
  hint,
  children,
  className = "",
}: {
  title: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 rounded-2xl bg-card p-4 shadow-card sm:p-6 ${className}`}>
      <h2 className="text-lg font-semibold sm:text-xl">{title}</h2>
      {hint ? <p className="mt-1 text-sm text-muted-foreground text-pretty">{hint}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default async function SupervisorPage({ params }: PageProps<"/supervisor/[id]">) {
  const { id } = await params;
  const sv = getSupervisors().find((s) => s.supervisor_id === id);
  if (!sv) notFound();

  const { plans, newRows } = getSupervisorRows(id);
  const nOutlets = sv.reps.reduce((s, r) => s + (r.totals.outlets ?? 0), 0);

  const topNew = [...newRows].sort((a, b) => b.amount_kzt - a.amount_kzt).slice(0, 5);

  // Риск = сколько денег магазина зависнет, с учётом шанса, что партия не уйдёт.
  const hasRisk = newRows.some((r) => r.risk_kzt != null);
  const riskTotal = newRows.reduce((s, r) => s + (r.risk_kzt ?? 0), 0);
  const expLoss = (r: (typeof newRows)[number]) => (r.risk_kzt ?? 0) * (1 - (r.p_ok ?? 0));
  const topRisks = hasRisk
    ? newRows
        .filter((r) => expLoss(r) > 0)
        .sort((a, b) => expLoss(b) - expLoss(a))
        .slice(0, 5)
    : [];

  const bars: TeamBar[] = plans
    .map((p) => ({ rep_id: p.rep_id, name: p.rep_name, value: p.totals.new.amount_kzt, placements: p.new.length }))
    .sort((a, b) => b.value - a.value);

  // Замороженные деньги по «не продавать»; пока нет frozen_kzt — сортируем по числу позиций.
  const hasFrozen = plans.some((p) => p.do_not_sell.some((r) => r.frozen_kzt != null));
  const frozen = plans
    .map((p) => ({
      rep_id: p.rep_id,
      rep_name: p.rep_name,
      kzt: p.do_not_sell.reduce((s, r) => s + (r.frozen_kzt ?? 0), 0),
      count: p.totals.do_not_sell_count,
    }))
    .sort((a, b) => (hasFrozen ? b.kzt - a.kzt : b.count - a.count));
  const frozenTotal = frozen.reduce((s, r) => s + r.kzt, 0);
  const frozenMax = Math.max(1, ...frozen.map((r) => (hasFrozen ? r.kzt : r.count)));

  return (
    <>
      <BackLink href="/supervisor/">Все супервайзеры</BackLink>
      <div className="mb-6">
        <div className="text-sm text-muted-foreground">
          Супервайзер · {sv.reps.length} ТП{nOutlets ? ` · ${nOutlets} точек` : ""}
        </div>
        <h1 className="mt-1 text-3xl font-semibold sm:text-4xl">{sv.supervisor_id}</h1>
      </div>

      <section className="grid gap-4 lg:grid-cols-3" aria-label="Итоги команды">
        <div className="flex flex-col justify-center rounded-3xl bg-card p-6 shadow-card sm:p-8 lg:col-span-2">
          <div className="text-sm font-medium text-muted-foreground">Команда добавит новыми постановками</div>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="font-display text-[44px] leading-none font-bold tracking-tight text-money sm:text-6xl">
              +{fmtKztShort(sv.new.amount_kzt)}
            </span>
            <span className="font-display text-lg font-medium text-foreground/70 sm:text-2xl">за месяц</span>
          </div>
          <p className="mt-4 text-sm text-muted-foreground sm:text-base">
            {newRows.length} {plural(newRows.length, ["постановка", "постановки", "постановок"])} ·{" "}
            {fmtUnits(sv.new.units)} · {fmtKg(sv.new.kg)}
            {hasRisk ? ` · худший случай заморозки ${fmtKztShort(riskTotal)}` : ""}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
          <StatCard
            label="Берут сейчас"
            value={fmtKztShort(sv.current.amount_kzt)}
            detail={`${fmtUnits(sv.current.units)} в месяц`}
          />
          <StatCard
            label="Не продавать"
            tone="stop"
            value={`${fmtQty(sv.do_not_sell_count)} ${plural(sv.do_not_sell_count, ["позиция", "позиции", "позиций"])}`}
            detail={hasFrozen ? `${fmtKztShort(frozenTotal)} под заморозкой` : "точки, где товар не уходит"}
          />
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Card title="+₸ по ТП" hint="Сколько каждый добавит новыми постановками за месяц. Нажмите на столбик — откроется план.">
          <TeamChart data={bars} />
          <table className="sr-only">
            <caption>Новые постановки по ТП, ₸ в месяц</caption>
            <tbody>
              {bars.map((b) => (
                <tr key={b.rep_id}>
                  <th scope="row">
                    <Link href={`/rep/${b.rep_id}/`}>{b.name}</Link>
                  </th>
                  <td>{fmtKzt(b.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card
          title={hasFrozen ? "У кого больше всего замороженных денег" : "У кого больше всего «мёртвого» товара"}
          hint="Позиции «не продавать»: товар стоит без движения, деньги магазина в нём заморожены."
        >
          <ol>
            {frozen.map((r) => {
              const v = hasFrozen ? r.kzt : r.count;
              return (
                <li key={r.rep_id}>
                  <Link
                    href={`/rep/${r.rep_id}/`}
                    className="-mx-2 grid h-11 grid-cols-[88px_1fr_auto] items-center gap-3 rounded-xl px-2 transition-colors duration-150 hover:bg-secondary"
                  >
                    <span className="min-w-0 leading-tight">
                      <span className="block truncate text-sm font-medium">{r.rep_name}</span>
                      {hasFrozen ? (
                        <span className="block text-xs text-muted-foreground">
                          {fmtQty(r.count)} {plural(r.count, ["позиция", "позиции", "позиций"])}
                        </span>
                      ) : null}
                    </span>
                    <span className="h-2 rounded-full bg-stop-soft" aria-hidden>
                      <span className="block h-full rounded-full bg-stop" style={{ width: `${(v / frozenMax) * 100}%` }} />
                    </span>
                    <span className="text-right text-sm font-semibold">{hasFrozen ? fmtKztShort(r.kzt) : r.count}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:gap-4">
        <section className="min-w-0">
          <h2 className="text-lg font-semibold sm:text-xl">Топ-5 постановок</h2>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">Самые денежные новые постановки команды.</p>
          <ul className="space-y-4">
            {topNew.map((r) => (
              <li key={`${r.rep_id}-${r.outlet_id}-${r.sku_id}`}>
                <PlacementCard row={toLite(r, { rep_name: r.rep_name })} />
              </li>
            ))}
          </ul>
        </section>

        {topRisks.length > 0 ? (
          <section className="min-w-0">
            <h2 className="text-lg font-semibold sm:text-xl">Топ-5 рисков</h2>
            <p className="mt-1 mb-4 flex gap-1.5 text-sm text-muted-foreground text-pretty">
              <Snowflake className="mt-0.5 size-4 shrink-0 text-risk" aria-hidden />
              <span>Где у магазина может зависнуть больше всего денег — сумма заморозки с учётом шанса, что партия не уйдёт.</span>
            </p>
            <ul className="space-y-4">
              {topRisks.map((r) => (
                <li key={`${r.rep_id}-${r.outlet_id}-${r.sku_id}`}>
                  <PlacementCard row={toLite(r, { rep_name: r.rep_name })} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}
