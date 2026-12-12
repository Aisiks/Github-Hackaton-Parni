import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSupervisorRows, getSupervisors } from "@/lib/data";
import { PageHeader } from "@/components/shared/page-header";
import { BackLink } from "@/components/shared/back-link";
import { TotalsStrip } from "@/components/shared/totals-strip";
import { PlanRowCard, toLite } from "@/components/shared/plan-row";
import { fmtKzt, fmtKztShort } from "@/components/shared/format";

export const dynamicParams = false;

export function generateStaticParams() {
  return getSupervisors().map((s) => ({ id: s.supervisor_id }));
}

export async function generateMetadata({ params }: PageProps<"/supervisor/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: `Супервайзер ${id} · Полка` };
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border p-4">
      <h2 className="font-semibold">{title}</h2>
      {hint ? <p className="mt-0.5 text-sm text-muted-foreground text-pretty">{hint}</p> : null}
      <div className="mt-2">{children}</div>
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
  const expLoss = (r: (typeof newRows)[number]) => (r.risk_kzt ?? 0) * (1 - (r.p_ok ?? 0));
  const topRisks = hasRisk
    ? newRows
        .filter((r) => expLoss(r) > 0)
        .sort((a, b) => expLoss(b) - expLoss(a))
        .slice(0, 5)
    : [];

  const team = plans
    .map((p) => ({
      rep_id: p.rep_id,
      rep_name: p.rep_name,
      newKzt: p.totals.new.amount_kzt,
      currentKzt: p.totals.current.amount_kzt,
      dns: p.totals.do_not_sell_count,
      scouts: p.new.filter((r) => r.scout).length,
    }))
    .sort((a, b) => b.newKzt - a.newKzt);

  const byDead = [...team].sort((a, b) => b.dns - a.dns);
  const maxDead = Math.max(1, ...byDead.map((r) => r.dns));

  return (
    <>
      <BackLink href="/supervisor/">Все супервайзеры</BackLink>
      <PageHeader
        eyebrow="Супервайзер"
        title={sv.supervisor_id}
        subtitle={`${sv.reps.length} ТП${nOutlets ? ` · ${nOutlets} точек` : ""} · план на месяц по всей команде`}
      />

      <TotalsStrip newAmt={sv.new} current={sv.current} doNotSellCount={sv.do_not_sell_count} />

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Section title="Команда" hint="Сколько каждый ТП добавит новыми постановками.">
          <ul className="divide-y">
            {team.map((r) => (
              <li key={r.rep_id}>
                <Link href={`/rep/${r.rep_id}/`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-muted/50">
                  <div className="min-w-0">
                    <div className="font-medium">{r.rep_name}</div>
                    <div className="text-xs text-muted-foreground tabular-nums">
                      сейчас {fmtKztShort(r.currentKzt)} · не продавать {r.dns}
                      {r.scouts ? ` · разведка ${r.scouts}` : ""}
                    </div>
                  </div>
                  <div className="shrink-0 font-semibold tabular-nums text-emerald-700">+{fmtKztShort(r.newKzt)}</div>
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        <Section
          title="У кого больше всего «мёртвого» товара"
          hint="Позиции «не продавать»: лежат без движения, не продаются или ставить их не стоит."
        >
          <ul className="space-y-2.5">
            {byDead.map((r) => (
              <li key={r.rep_id}>
                <Link href={`/rep/${r.rep_id}/`} className="block hover:opacity-80">
                  <div className="flex justify-between text-sm">
                    <span>{r.rep_name}</span>
                    <span className="font-medium tabular-nums">{r.dns}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-red-400" style={{ width: `${(r.dns / maxDead) * 100}%` }} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Топ-5 постановок" hint="Самые денежные новые постановки команды.">
          <ul className="divide-y">
            {topNew.map((r) => (
              <li key={`${r.rep_id}-${r.outlet_id}-${r.sku_id}`}>
                <PlanRowCard row={toLite(r, { rep_name: r.rep_name })} kind="new" />
              </li>
            ))}
          </ul>
        </Section>

        {topRisks.length > 0 ? (
          <Section
            title="Топ-5 рисков"
            hint={`Постановки, где у магазина может зависнуть больше всего денег (риск заморозки с учётом шанса продать). Всего под риском в плане команды: ${fmtKzt(
              newRows.reduce((s, r) => s + (r.risk_kzt ?? 0), 0),
            )}.`}
          >
            <ul className="divide-y">
              {topRisks.map((r) => (
                <li key={`${r.rep_id}-${r.outlet_id}-${r.sku_id}`}>
                  <PlanRowCard row={toLite(r, { rep_name: r.rep_name })} kind="new" />
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
      </div>
    </>
  );
}
