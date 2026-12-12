import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getRep, getReps, getSupervisors, readJsonOptional } from "@/lib/data";
import { getInsights } from "@/lib/insights";
import { EmptyState } from "@/components/shared/empty-state";
import { PlacementCard, toLite } from "@/components/shared/plan-row";
import { fmtKztShort, fmtPct, fmtQty, fmtTimes } from "@/components/shared/format";
import type { RepSummary } from "@/lib/types";

function InsightCard({
  big,
  title,
  body,
  foot,
  tone,
}: {
  big: string;
  title: string;
  body: React.ReactNode;
  foot?: React.ReactNode;
  tone: "money" | "risk" | "stop";
}) {
  // крупная цифра ≥48px: янтарь #C77700 проходит контраст 3:1 для крупного текста
  const color = tone === "money" ? "text-money" : tone === "risk" ? "text-risk" : "text-stop";
  return (
    <article className="flex flex-col gap-2 rounded-2xl bg-card p-6 shadow-card">
      <div className={`font-display text-5xl leading-none font-bold tracking-tight ${color}`}>{big}</div>
      <h3 className="mt-2 font-sans text-lg leading-snug font-semibold tracking-normal text-balance">{title}</h3>
      <p className="text-sm text-foreground/80 text-pretty">{body}</p>
      {foot ? <p className="mt-auto pt-2 text-xs text-muted-foreground text-pretty">{foot}</p> : null}
    </article>
  );
}

function RepTile({ rep }: { rep: RepSummary }) {
  const t = rep.totals;
  return (
    <Link
      href={`/rep/${rep.rep_id}/`}
      className="group flex h-full flex-col gap-1 rounded-2xl bg-card p-4 shadow-card transition-shadow duration-150 hover:shadow-lift"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate font-semibold">{rep.rep_name}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{rep.rep_id}</span>
      </div>
      <div className="font-display text-xl font-semibold text-money">+{fmtKztShort(t.new.amount_kzt)}</div>
      <div className="text-xs leading-relaxed text-muted-foreground">
        <div>сейчас {fmtKztShort(t.current.amount_kzt)}</div>
        <div>не продавать {t.do_not_sell_count}</div>
      </div>
    </Link>
  );
}

export default function Home() {
  const reps = getReps();
  const svs = getSupervisors();
  if (reps.length === 0) {
    return <EmptyState title="Нет данных">JSON в web/public/data ещё не выгружены.</EmptyState>;
  }

  const first = reps[0];
  const firstPlan = getRep(first.rep_id);
  const example = firstPlan?.new.find((r) => !r.scout && r.p_ok != null) ?? firstPlan?.new[0];
  const newTotal = reps.reduce((s, r) => s + r.totals.new.amount_kzt, 0);
  const nOutlets = readJsonOptional<unknown[]>("outlets.json")?.length;
  const nSkus = readJsonOptional<unknown[]>("skus.json")?.length;
  const { bias, backtest, forecast } = getInsights();

  const facts = [
    nOutlets ? `${fmtQty(nOutlets)} точек` : null,
    nSkus ? `${nSkus} товаров` : null,
    `${reps.length} ТП`,
  ].filter(Boolean);

  return (
    <>
      {/* HERO */}
      <section className="grid items-center gap-8 pt-2 pb-8 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:pt-8 lg:pb-16">
        <div>
          <div className="text-sm font-medium text-muted-foreground">{facts.join(" · ")}</div>
          <h1 className="mt-4 text-[32px] leading-[1.1] font-bold text-balance sm:text-5xl">
            Что поставить в декабре —<br />и куда не стоит
          </h1>
          <p className="mt-4 max-w-xl text-base text-foreground/80 text-pretty sm:text-lg">
            План на месяц для каждого торгового представителя: до 15 новых постановок в тенге, шанс, что партия уйдёт, и
            точки, где товар только заморозит деньги магазина.
          </p>
          <p className="mt-4 text-base">
            Вместе — <span className="font-display font-semibold text-money">+{fmtKztShort(newTotal)}</span> в месяц
            новыми постановками.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            <Link
              href={`/rep/${first.rep_id}/`}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 font-semibold text-white transition-colors duration-150 hover:bg-ink/85"
            >
              Открыть план {first.rep_name}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href={`/supervisor/${first.supervisor_id}/`}
              className="inline-flex h-12 items-center rounded-full border border-border bg-card px-6 font-medium transition-colors duration-150 hover:bg-secondary"
            >
              Сводка супервайзера
            </Link>
          </div>
        </div>
        {example ? (
          <div className="relative">
            <div className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Так выглядит одна рекомендация
            </div>
            <PlacementCard row={toLite(example)} />
          </div>
        ) : null}
      </section>

      {/* ИНСАЙТЫ */}
      {bias || backtest || forecast ? (
        <section aria-labelledby="insights" className="pb-8 lg:pb-16">
          <h2 id="insights" className="mb-4 text-xl font-semibold sm:text-2xl">
            Что мы нашли в данных
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {bias ? (
              <InsightCard
                tone="stop"
                big={fmtTimes(bias.x)}
                title={`Похожие точки врут: ${bias.group.toLowerCase()} в новой точке продаются в ${fmtTimes(bias.x).slice(1)} раза хуже`}
                body={
                  <>
                    …чем там, где товар уже стоит. Если просто перенести продажи с похожих точек, план новых постановок
                    окажется завышен.
                  </>
                }
                foot={<>Другие группы: {bias.others.map((o) => `${o.group.toLowerCase()} ${fmtTimes(o.x)}`).join(" · ")}</>}
              />
            ) : null}
            {backtest ? (
              <InsightCard
                tone="risk"
                big={fmtPct(backtest.starterWrong)}
                title={`Правило «10 недель без заказа» ошибается в ${fmtPct(backtest.starterWrong)} случаев`}
                body={
                  <>
                    Из {fmtQty(backtest.starterFlagged)} позиций, которые оно велит снять, {fmtPct(backtest.starterWrong)}{" "}
                    потом снова заказали{backtest.window ? ` — проверка на ${backtest.window}` : ""}.
                  </>
                }
                foot={
                  backtest.oursLabel && backtest.oursWrong != null ? (
                    <>
                      Наше правило «{backtest.oursLabel}» ошибается в{" "}
                      {(backtest.oursWrong * 100).toFixed(1).replace(".", ",")}% случаев.
                    </>
                  ) : undefined
                }
              />
            ) : null}
            {forecast ? (
              <InsightCard
                tone="money"
                big={fmtTimes2(forecast.model)}
                title={`Ошибка прогноза ${fmtTimes2(forecast.model)} вместо ${fmtTimes2(forecast.starter)}`}
                body={
                  <>
                    В среднем прогноз продаж в штуках ошибается в {fmtNum2(forecast.model)} раза. Стартовое решение кейса — в{" "}
                    {fmtNum2(forecast.starter)}
                    {forecast.simple != null ? `, простое правило — в ${fmtNum2(forecast.simple)}` : ""}.
                  </>
                }
                foot="Честная проверка на отложенных парах точка × товар."
              />
            ) : null}
          </div>
        </section>
      ) : null}

      {/* СЕТКА ТП */}
      <section aria-labelledby="reps">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <h2 id="reps" className="text-xl font-semibold sm:text-2xl">
            Планы торговых представителей
          </h2>
          <div className="flex flex-wrap gap-2 text-sm">
            {svs.map((sv) => (
              <Link
                key={sv.supervisor_id}
                href={`/supervisor/${sv.supervisor_id}/`}
                className="inline-flex h-8 items-center rounded-full border border-border bg-card px-3 font-medium transition-colors duration-150 hover:bg-secondary"
              >
                {sv.supervisor_id}
              </Link>
            ))}
          </div>
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
          {reps.map((r) => (
            <li key={r.rep_id} className="min-w-0">
              <RepTile rep={r} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** ×1,641 → «×1,64» */
function fmtTimes2(x: number) {
  return `×${fmtNum2(x)}`;
}
function fmtNum2(x: number) {
  return x.toFixed(2).replace(".", ",");
}
