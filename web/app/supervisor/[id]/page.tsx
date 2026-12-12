import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSupervisorRows, getSupervisors } from "@/lib/data";
import type { PlanRow } from "@/lib/types";
import { BackLink } from "@/components/shared/back-link";
import { StatCard } from "@/components/shared/stat-card";
import { OutletChip, ShelfEdge, StopRow, TagShelf, toLite } from "@/components/shared/plan-row";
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
  return { title: `Супервайзер ${id} — Полка` };
}

function Block({
  title,
  hint,
  children,
  className = "",
}: {
  title: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 ${className}`}>
      <h2 className="text-xl sm:text-2xl">{title}</h2>
      {hint ? <p className="mt-1 text-sm text-pretty text-muted-foreground">{hint}</p> : null}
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

  // «Где заморожены деньги»: строки do_not_sell всей команды; без frozen_kzt блок скрыт.
  const dnsRows: DnsRow[] = plans.flatMap((p) =>
    p.do_not_sell
      .filter((r): r is PlanRow & { frozen_kzt: number } => r.frozen_kzt != null && r.frozen_kzt > 0)
      .map((r) => ({ ...r, rep_id: p.rep_id, rep_name: p.rep_name })),
  );
  const frozenTop = topFrozen(dnsRows, 5);

  return (
    <>
      <BackLink href="/supervisor/">Все супервайзеры</BackLink>

      <section aria-labelledby="hero">
        <h1 id="hero" className="flex flex-wrap items-baseline gap-x-4 leading-none">
          <span className="text-[32px] font-medium sm:text-[52px]">{sv.supervisor_id}, декабрь:</span>
          <span className="font-display text-[60px] sm:text-[96px]">+{fmtKzt(sv.new.amount_kzt)}</span>
        </h1>
        <p className="mt-3 max-w-3xl text-base text-pretty text-muted-foreground sm:mt-4 sm:text-lg">
          Столько команда из {sv.reps.length} ТП добавит за месяц: {newRows.length}{" "}
          {plural(newRows.length, ["новая постановка", "новые постановки", "новых постановок"])}, {fmtUnits(sv.new.units)} и{" "}
          {fmtKg(sv.new.kg)}
          {nOutlets ? ` в ${fmtQty(nOutlets)} точках` : ""}.
        </p>
      </section>

      <section aria-label="Итоги команды" className="mt-8 grid grid-cols-2 gap-x-5 gap-y-5 sm:grid-cols-3 sm:gap-x-8">
        <StatCard label="Берут сейчас" value={fmtKztShort(sv.current.amount_kzt)} detail={`${fmtUnits(sv.current.units)} в месяц`} />
        <StatCard
          label="Не продавать"
          tone="stop"
          value={`${fmtQty(sv.do_not_sell_count)} ${plural(sv.do_not_sell_count, ["позиция", "позиции", "позиций"])}`}
          detail={hasFrozen ? `в них заморожено ${fmtKztShort(frozenTotal)}` : "точки, где товар не уходит"}
        />
        {hasRisk ? (
          <StatCard
            label="Если ни одна новая партия не уйдёт"
            className="col-span-2 sm:col-span-1"
            value={fmtKztShort(riskTotal)}
            detail="заморозится у магазинов"
          />
        ) : null}
      </section>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1.3fr_1fr] lg:gap-10">
        <Block title="+₸ по ТП" hint="Сколько каждый добавит новыми постановками за месяц. Нажмите на столбик — откроется план.">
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
        </Block>

        <Block
          title={hasFrozen ? "У кого больше всего замороженных денег" : "У кого больше всего «мёртвого» товара"}
          hint="Позиции «не продавать»: товар стоит без движения, деньги магазина в нём заморожены."
        >
          <ol className="border-t-2 border-black">
            {frozen.map((r) => {
              const v = hasFrozen ? r.kzt : r.count;
              return (
                <li key={r.rep_id} className="border-b border-border">
                  <Link
                    href={`/rep/${r.rep_id}/`}
                    className="grid h-12 grid-cols-[92px_minmax(0,1fr)_auto] items-center gap-3 hover:bg-secondary"
                  >
                    <span className="min-w-0 leading-tight">
                      <span className="block truncate text-sm font-medium">{r.rep_name}</span>
                      {hasFrozen ? (
                        <span className="block text-xs text-muted-foreground">
                          {fmtQty(r.count)} {plural(r.count, ["позиция", "позиции", "позиций"])}
                        </span>
                      ) : null}
                    </span>
                    <span className="h-2.5 bg-secondary" aria-hidden>
                      <span className="block h-full bg-stop" style={{ width: `${(v / frozenMax) * 100}%` }} />
                    </span>
                    <span className="text-right text-sm font-medium text-stop">{hasFrozen ? fmtKztShort(r.kzt) : r.count}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </Block>
      </div>

      <Block title="Топ-5 постановок" hint="Самые денежные новые постановки команды." className="mt-14">
        <TagShelf rows={topNew.map((r) => toLite(r, { rep_name: r.rep_name }))} />
      </Block>

      {frozenTop.length > 0 ? (
        <Block
          title="Где заморожены деньги"
          hint="Самые дорогие позиции «не продавать» по всей команде: товар не уходит, деньги магазина стоят на полке."
          className="mt-8"
        >
          <ul className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
            {frozenTop.map(({ row, more }) => (
              <li key={`${row.rep_id}-${row.outlet_id}-${row.sku_id}`} className="min-w-0">
                <StopRow row={toLite(row, { rep_name: row.rep_name })} />
                {more > 0 ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    Этот товар в «не продавать» ещё в {fmtQty(more)} {plural(more, ["точке", "точках", "точках"])} команды.
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </Block>
      ) : null}

      {scouts.length > 0 ? (
        <section className="mt-14 min-w-0" aria-labelledby="scouts">
          <ShelfEdge />
          <div className="border-2 border-t-0 border-dashed border-black px-4 pt-4 pb-2 sm:px-6 sm:pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
              <h2 id="scouts" className="text-xl sm:text-2xl">
                Разведка команды <span className="whitespace-nowrap">({fmtQty(scouts.length)} шт)</span>
              </h2>
              <Link href="/scout/" className="text-sm underline decoration-shelf underline-offset-4 hover:decoration-black">
                Как работает разведка
              </Link>
            </div>
            <p className="mt-1 max-w-2xl text-sm text-pretty text-muted-foreground">
              Пробные партии туда, где модель ещё не уверена. Нет дозаказа 3 недели — забираем, а результат в любом случае учит
              модель. Если точки дозакажут, это +{fmtKzt(scoutPlus)} в месяц.
            </p>
            <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
              {scouts.map((r) => (
                <li
                  key={`${r.rep_id}-${r.outlet_id}-${r.sku_id}`}
                  className="flex min-w-0 items-start justify-between gap-4 border-t border-dashed border-black/40 py-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm leading-snug font-medium">
                      <span className="mr-1.5 bg-black px-1 text-xs text-white">проба</span>
                      {r.sku_name}
                    </div>
                    <div className="mt-0.5 leading-snug">
                      <OutletChip row={toLite(r, { rep_name: r.rep_name })} />
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-sm font-medium">+{fmtKzt(r.amount_kzt)}</div>
                    {r.p_ok != null ? <div className="text-xs text-muted-foreground">шанс {fmtPct(r.p_ok)}</div> : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
    </>
  );
}
