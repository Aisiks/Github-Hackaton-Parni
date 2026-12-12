import Link from "next/link";
import { getRep, getReps, getSkuImages, readJsonOptional } from "@/lib/data";
import { Shelf } from "@/components/shelf/shelf";
import { newPack, packs } from "@/components/shelf/items";
import { getInsights } from "@/lib/insights";
import { EmptyState } from "@/components/shared/empty-state";
import { ShelfEdge } from "@/components/shared/plan-row";
import { RepsTable } from "@/components/shared/reps-table";
import { fmtKzt, fmtPct, fmtQty, plural } from "@/components/shared/format";

/** ×1,641 → «×1,64» */
function fmtTimes2(x: number) {
  return `×${x.toFixed(2).replace(".", ",")}`;
}
/** 3.2 → «3,2» */
function fmtNum1(x: number) {
  return x.toFixed(1).replace(".", ",");
}

export default function Home() {
  const reps = getReps();
  if (reps.length === 0) {
    return <EmptyState title="Нет данных">JSON в web/public/data ещё не выгружены.</EmptyState>;
  }

  const first = reps[0];
  const plan = getRep(first.rep_id);
  const newRows = plan ? [...plan.new].sort((a, b) => b.amount_kzt - a.amount_kzt) : [];
  const images = getSkuImages();
  const heroShelf = packs(newRows.map((r) => newPack(r, images)));

  const newTotal = reps.reduce((s, r) => s + r.totals.new.amount_kzt, 0);
  const nOutlets = readJsonOptional<unknown[]>("outlets.json")?.length;
  const nSkus = readJsonOptional<unknown[]>("skus.json")?.length;
  const { bias, backtest, forecast } = getInsights();

  const insights = [
    bias
      ? {
          big: `×${fmtNum1(bias.x)}`,
          text: `Похожие точки врут: ${bias.group.toLowerCase()} в новой точке продаются в ${fmtNum1(bias.x)} раза хуже, чем там, где товар уже стоит.`,
        }
      : null,
    backtest
      ? {
          big: fmtPct(backtest.starterWrong),
          text:
            `Правило «10 недель без заказа» зря снимает ${fmtPct(backtest.starterWrong)} позиций — их потом снова заказали` +
            (backtest.oursWrong != null ? `; наше правило ошибается в ${(backtest.oursWrong * 100).toFixed(1).replace(".", ",")}%.` : "."),
        }
      : null,
    forecast
      ? {
          big: fmtTimes2(forecast.model),
          text: `Во столько раз в среднем ошибается наш прогноз продаж в штуках; у стартового решения кейса — ${fmtTimes2(forecast.starter)}.`,
        }
      : null,
  ].filter((x): x is { big: string; text: string } => x != null);

  return (
    <>
      {/* HERO: магазин у дома, поверх — сумма Айгерим на ценнике */}
      <section aria-labelledby="hero" className="bleed relative -mt-6 overflow-hidden bg-ink sm:-mt-10">
        <picture>
          <source media="(min-width: 640px)" srcSet="/img/scene/store_hero.webp" />
          <img
            src="/img/scene/store_hero-sm.webp"
            alt="Магазин у дома в Алматы: полки с товаром, за окном горы и Кок-Тобе"
            width={1344}
            height={752}
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover object-[50%_40%]"
          />
        </picture>
        <div className="hero-scrim absolute inset-0" aria-hidden />
        <div className="relative mx-auto flex min-h-[320px] max-w-[1120px] flex-col justify-end px-4 pt-14 pb-7 sm:min-h-[440px] sm:pt-24 sm:px-6 sm:pb-10">
          <h1 id="hero" className="flex flex-wrap items-end gap-x-4 gap-y-3 leading-none text-paper">
            <span className="text-[30px] font-medium text-balance sm:text-[48px]">{first.rep_name}, декабрь:</span>
            <span className="hero-tag font-display text-[52px] sm:text-[88px]">+{fmtKzt(first.totals.new.amount_kzt)}</span>
          </h1>
          <p className="mt-4 max-w-xl text-base text-pretty text-paper/90 sm:text-lg">
            Это {newRows.length} {plural(newRows.length, ["новая постановка", "новые постановки", "новых постановок"])} на месяц. Каждая стоит на полке ниже — достаньте любую пачку.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href={`/rep/${first.rep_id}/`}
              className="btn-press inline-flex h-12 items-center rounded-[3px] bg-paper px-6 font-medium text-ink hover:bg-tag"
            >
              Весь план {first.rep_name}
            </Link>
            <Link
              href={`/supervisor/${first.supervisor_id}/`}
              className="text-sm text-paper underline decoration-paper/50 underline-offset-4 hover:decoration-paper"
            >
              Сводка супервайзера {first.supervisor_id}
            </Link>
          </div>
        </div>
      </section>

      {/* ПОЛКА АЙГЕРИМ: пачки «ставятся» при загрузке */}
      {heroShelf.length > 0 ? (
        <section aria-labelledby="shelf-title" className="mt-6 sm:mt-10">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 id="shelf-title" className="text-xl sm:text-2xl">
              Полка {first.rep_name}
            </h2>
            <p className="text-sm text-muted-foreground">Нажмите на пачку: на обороте шанс, сумма и почему.</p>
          </div>
          <Shelf items={heroShelf} label={`Полка ${first.rep_name}: ${heroShelf.length} новых постановок`} drop eager />
        </section>
      ) : null}

      {/* ТРИ ИНСАЙТА: строки между кромками полки */}
      {insights.length > 0 ? (
        <section aria-labelledby="insights" className="mt-16 sm:mt-20">
          <h2 id="insights" className="mb-4 text-2xl sm:text-[28px]">
            Что мы нашли в данных
          </h2>
          <ul>
            {insights.map((it) => (
              <li key={it.big}>
                <ShelfEdge />
                <div className="grid items-baseline gap-x-8 gap-y-1 py-5 sm:grid-cols-[220px_minmax(0,1fr)] sm:py-7">
                  <div className="font-display text-[64px] leading-none sm:text-[88px]">{it.big}</div>
                  <p className="max-w-2xl text-lg text-pretty sm:text-xl">{it.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <ShelfEdge />
        </section>
      ) : null}

      {/* ВСЕ ТП: плотная таблица */}
      <section aria-labelledby="reps" className="mt-16 sm:mt-20">
        <h2 id="reps" className="text-2xl sm:text-[28px]">
          Планы всех торговых представителей
        </h2>
        <p className="mt-1 mb-4 text-muted-foreground">
          Вместе +{fmtKzt(newTotal)} в месяц новыми постановками.{" "}
          {[nOutlets ? `${fmtQty(nOutlets)} точек` : null, nSkus ? `${nSkus} товаров` : null, `${reps.length} ТП`]
            .filter(Boolean)
            .join(", ")}
          .
        </p>
        <RepsTable reps={reps} />
      </section>
    </>
  );
}
