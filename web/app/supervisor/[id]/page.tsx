import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Search, Snowflake } from "lucide-react";
import { getSupervisorRows, getSupervisors } from "@/lib/data";
import type { PlanRow } from "@/lib/types";
import { BackLink } from "@/components/shared/back-link";
import { StatCard } from "@/components/shared/stat-card";
import { OutletChip, PlacementCard, toLite } from "@/components/shared/plan-row";
import { fmtKg, fmtKzt, fmtKztShort, fmtPct, fmtQty, fmtUnits, plural } from "@/components/shared/format";
import { TeamChart, type TeamBar } from "./team-chart";

type DnsRow = PlanRow & { rep_id: string; rep_name: string; frozen_kzt: number };

/**
 * Топ строк «не продавать» по frozen_kzt по всей команде.
 * frozen_kzt — стоимость минимальной партии, поэтому у одного товара десятки одинаковых сумм:
 * берём по одной строке на товар (с разных ТП, если можно) и считаем, сколько ещё таких позиций.
 */
function topFrozen(rows: DnsRow[], n: number): { row: DnsRow; more: number }[] {
  const sorted = [...rows].sort((a, b) => b.frozen_kzt - a.frozen_kzt);
  const bySku = new Map<string, DnsRow[]>();
  for (const r of sorted) {
    const list = bySku.get(r.sku_id);
    if (list) list.push(r);
    else bySku.set(r.sku_id, [r]);
  }
  const usedReps = new Set<string>();
  const out: { row: DnsRow; more: number }[] = [];
  for (const list of bySku.values()) {
    if (out.length === n) break;
    const top = list[0].frozen_kzt;
    const row = list.find((r) => r.frozen_kzt === top && !usedReps.has(r.rep_id)) ?? list[0];
    usedReps.add(row.rep_id);
    out.push({ row, more: list.length - 1 });
  }
  return out;
}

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

  // Разведка — отдельный блок, в «топ постановок» она не попадает.
  const scouts = newRows.filter((r) => r.scout).sort((a, b) => b.amount_kzt - a.amount_kzt);
  const scoutPlus = scouts.reduce((s, r) => s + r.amount_kzt, 0);
  const topNew = newRows
    .filter((r) => !r.scout)
    .sort((a, b) => b.amount_kzt - a.amount_kzt)
    .slice(0, 5);

  const hasRisk = newRows.some((r) => r.risk_kzt != null);
  const riskTotal = newRows.reduce((s, r) => s + (r.risk_kzt ?? 0), 0);

  // «Где заморожены деньги»: строки do_not_sell всей команды; без frozen_kzt блок скрыт.
  const dnsRows: DnsRow[] = plans.flatMap((p) =>
    p.do_not_sell
      .filter((r): r is PlanRow & { frozen_kzt: number } => r.frozen_kzt != null && r.frozen_kzt > 0)
      .map((r) => ({ ...r, rep_id: p.rep_id, rep_name: p.rep_name })),
  );
  const frozenTop = topFrozen(dnsRows, 5);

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

        {frozenTop.length > 0 ? (
          <section className="min-w-0">
            <h2 className="text-lg font-semibold sm:text-xl">Где заморожены деньги</h2>
            <p className="mt-1 mb-4 flex gap-1.5 text-sm text-muted-foreground text-pretty">
              <Snowflake className="mt-0.5 size-4 shrink-0 text-stop" aria-hidden />
              <span>Самые дорогие позиции «не продавать» по всей команде: товар не уходит, деньги магазина стоят на полке.</span>
            </p>
            <ul className="divide-y rounded-2xl bg-card px-4 shadow-card sm:px-6">
              {frozenTop.map(({ row, more }) => (
                <li key={`${row.rep_id}-${row.outlet_id}-${row.sku_id}`} className="flex min-w-0 flex-col gap-2 py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-2">
                      <div className="leading-snug font-semibold">{row.sku_name}</div>
                      <OutletChip row={toLite(row, { rep_name: row.rep_name })} />
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-display text-lg font-semibold text-stop">{fmtKzt(row.frozen_kzt)}</div>
                      <div className="mt-1 text-xs text-muted-foreground">заморожено</div>
                    </div>
                  </div>
                  <p className="text-sm text-foreground/85 text-pretty">{row.reason}</p>
                  {more > 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Этот товар в «не продавать» ещё в {fmtQty(more)} {plural(more, ["точке", "точках", "точках"])} команды
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {scouts.length > 0 ? (
        <section className="mt-8 min-w-0 rounded-2xl border-2 border-dashed border-foreground/25 p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <h2 className="flex items-start gap-2 text-lg font-semibold sm:text-xl">
                <Search className="mt-1 size-5 shrink-0" aria-hidden />
                <span>
                  Разведка команды <span className="whitespace-nowrap">({fmtQty(scouts.length)} шт)</span>
                </span>
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground text-pretty">
                Пробные партии туда, где модель ещё не уверена. Нет дозаказа 3 недели — забираем, а результат в любом случае учит
                модель. Если точки дозакажут — <span className="font-semibold text-money">+{fmtKzt(scoutPlus)}</span> в месяц.
              </p>
            </div>
            <Link
              href="/scout/"
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-secondary px-4 text-sm font-medium transition-colors duration-150 hover:bg-secondary/70"
            >
              Как работает разведка
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <ul className="mt-4 grid gap-x-6 sm:grid-cols-2">
            {scouts.map((r) => (
              <li
                key={`${r.rep_id}-${r.outlet_id}-${r.sku_id}`}
                className="flex min-w-0 items-start justify-between gap-4 border-t border-foreground/10 py-3"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="text-sm leading-snug font-semibold">{r.sku_name}</div>
                  <OutletChip row={toLite(r, { rep_name: r.rep_name })} />
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-sm font-semibold text-money">+{fmtKzt(r.amount_kzt)}</div>
                  {r.p_ok != null ? <div className="mt-1 text-xs text-muted-foreground">шанс {fmtPct(r.p_ok)}</div> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
