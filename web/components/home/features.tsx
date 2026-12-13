import Link from "next/link";
import type { ReactNode } from "react";
import { getModelQuality, getReps, getSkuImages, getSwaps } from "@/lib/data";
import type { CalibrationBin, SkuImage, TpBacktest } from "@/lib/types";
import { fmtKzt, fmtKztShort, fmtPct, fmtQty } from "@/components/shared/format";
import { ShelfEdge } from "@/components/shared/plan-row";
import { Shelf } from "@/components/shelf/shelf";
import { MiniShelf } from "@/components/shelf/mini-shelf";
import { CalibrationBars } from "@/components/shelf/calibration-bars";
import { packs, swapPack, type PackImg } from "@/components/shelf/items";

/** Порог шанса, с которым считаем «машину времени» (как в DESIGN_V3: 14,2 млн ₸, −8% продаж). */
const TH = "th0.5";
/** Пачек на мини-полке: 1 пачка ≈ n / SLOTS постановок. */
const SLOTS = 10;
/** Пачки для мини-полок — по одной из разных групп, чтобы полка выглядела как полка. */
const MINI_SKUS = ["S37", "S11", "S23", "S28", "S19", "S35", "S01", "S27", "S22", "S13"];

function pct2(x: number) {
  return `${(x * 100).toFixed(2).replace(".", ",")}%`;
}

function Feature({ title, figure, children, visual, id }: { id: string; title: string; figure: string; children: ReactNode; visual: ReactNode }) {
  return (
    <li>
      <ShelfEdge />
      <div className="grid gap-x-10 gap-y-6 py-8 sm:py-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
        <div className="min-w-0">
          <h3 id={id} className="text-lg font-medium">
            {title}
          </h3>
          <div className="mt-2 font-display text-[56px] leading-none sm:text-[72px]">{figure}</div>
          <div className="mt-4 max-w-xl text-lg text-pretty">{children}</div>
        </div>
        <div className="min-w-0">{visual}</div>
      </div>
    </li>
  );
}

function img(images: Record<string, SkuImage>, id: string): PackImg | null {
  const i = images[id];
  return i ? { src: i.src, w: i.w, h: i.h, height_cm: i.height_cm } : null;
}

export function HomeFeatures({ repId }: { repId: string }) {
  const mq = getModelQuality();
  const reps = getReps();
  const swaps = getSwaps();
  const images = getSkuImages();

  const bt = (mq?.tp_backtest as TpBacktest | undefined) ?? null;
  const th = bt?.[TH as `th${string}`];
  const calib = (mq?.p_ok_calibration as CalibrationBin[] | undefined) ?? null;

  const gCost = reps.reduce((s, r) => s + (r.totals.guarantee?.expected_cost_kzt ?? 0), 0);
  const gSales = reps.reduce((s, r) => s + (r.totals.guarantee?.expected_sales_kzt ?? 0), 0);
  const hasGuarantee = reps.some((r) => r.totals.guarantee) && gSales > 0;

  const swapDemo = packs((swaps?.by_rep[repId] ?? []).slice(0, 4).map((s) => swapPack(s, images)));

  // Мини-полки «машины времени»: 10 мест, пачка ≈ n/10 постановок.
  let tpSlots: ({ img: PackImg; dusty?: boolean } | null)[] = [];
  let ourSlots: ({ img: PackImg; dusty?: boolean } | null)[] = [];
  let tpDead = 0;
  let ourKept = 0;
  let ourDead = 0;
  if (bt && th) {
    const mini = MINI_SKUS.map((id) => img(images, id)).filter((x): x is PackImg => x != null);
    tpDead = Math.round(bt.dead_share_tp * SLOTS);
    ourKept = Math.round((th.kept_n / bt.n) * SLOTS);
    ourDead = Math.round(th.dead_share * ourKept);
    // У ТП мёртвые пачки вперемешку с живыми; у нас — те же места: большинство мёртвых не поставлены,
    // часть живых тоже пропущена (это и есть потерянные продажи), а ourDead мёртвых всё-таки проскочили.
    const deadIdx = [1, 3, 4, 7, 9].slice(0, tpDead);
    tpSlots = mini.slice(0, SLOTS).map((im, i) => ({ img: im, dusty: deadIdx.includes(i) }));
    const live = tpSlots.map((s, i) => (s && !s.dusty ? i : -1)).filter((i) => i >= 0);
    const keepLive = live.slice(0, Math.max(0, ourKept - ourDead));
    const keepDead = deadIdx.slice(0, ourDead);
    ourSlots = tpSlots.map((s, i) => (keepLive.includes(i) || keepDead.includes(i) ? s : null));
  }
  const perPack = bt ? Math.round(bt.n / SLOTS / 100) * 100 : 0;

  const items: ReactNode[] = [];

  if (bt && th) {
    items.push(
      <Feature
        key="tm"
        id="f-tm"
        title="Машина времени"
        figure={fmtKztShort(th.frozen_avoided_kzt)}
        visual={
          <div className="grid gap-5">
            <figure>
              <MiniShelf slots={tpSlots} />
              <figcaption className="mt-2 text-sm">
                Как поставили ТП: {tpDead} из {SLOTS} пачек не продались
              </figcaption>
            </figure>
            <figure>
              <MiniShelf slots={ourSlots} />
              <figcaption className="mt-2 text-sm">
                Как поставили бы мы: {ourKept} {ourKept === 1 ? "пачка" : ourKept < 5 ? "пачки" : "пачек"}, {ourDead} не
                {ourDead === 1 ? " продалась" : " продались"}
              </figcaption>
            </figure>
            <p className="text-sm text-muted-foreground">
              Одна пачка — около {fmtQty(perPack)} постановок. Серая с красной точкой — за 2 месяца не продано ни одной партии.
            </p>
          </div>
        }
      >
        <p>
          Летом ТП сделали {fmtQty(bt.n)} постановок, {fmtPct(bt.dead_share_tp)} не продались и заморозили{" "}
          {fmtKztShort(bt.frozen_kzt_tp)}. Если бы ставили только при нашем шансе от {fmtPct(Number(TH.slice(2)))}, сохранили бы{" "}
          {fmtKztShort(th.frozen_avoided_kzt)}, потеряв {fmtPct(1 - th.sales_kept_share)} продаж.
        </p>
      </Feature>,
    );
  }

  if (hasGuarantee) {
    items.push(
      <Feature
        key="g"
        id="f-g"
        title="Гарантия полки"
        figure={pct2(gCost / gSales)}
        visual={
          <div className="flex items-center gap-6 sm:gap-10">
            <div className="seal-big" aria-hidden>
              <span>не продастся —</span>
              <b>заберём</b>
              <span>бесплатно</span>
            </div>
            <p className="text-sm text-pretty text-muted-foreground">
              По всем {reps.length} ТП гарантия стоит {fmtKzt(gCost)} в месяц на {fmtKztShort(gSales)} ожидаемых продаж. Цена
              посчитана из шанса каждой постановки.
            </p>
          </div>
        }
      >
        <p>Не продастся — заберём бесплатно. Цена гарантии: {pct2(gCost / gSales)} от продаж.</p>
      </Feature>,
    );
  }

  if (swaps && swapDemo.length > 0) {
    items.push(
      <Feature
        key="s"
        id="f-s"
        title="Обмен на полке"
        figure={`+${fmtKztShort(swaps.totals.added_sales_kzt)}`}
        visual={<Shelf items={swapDemo} label="Обмен на полке: пример из плана Айгерим" swapAuto />}
      >
        <p>
          {fmtQty(swaps.totals.outlets)} точек: убираем мёртвый товар ({fmtKztShort(swaps.totals.frozen_released_kzt)} заморожено),
          ставим уверенный (+{fmtKztShort(swaps.totals.added_sales_kzt)} в месяц).
        </p>
      </Feature>,
    );
  }

  if (calib && calib.length > 0) {
    const top = calib[calib.length - 1];
    const mid = calib.length > 1 ? calib[calib.length - 2] : null;
    // «занижен» говорим, только если ни в одной корзине факт не ниже обещанного больше чем на 1 п.п.
    const under = calib.every((b) => b.actual >= b.promised - 0.01);
    items.push(
      <Feature
        key="c"
        id="f-c"
        title="Честный шанс"
        figure={`${Math.round(top.actual * 100)} из 100`}
        visual={<CalibrationBars bins={calib} />}
      >
        <p>
          Говорим «шанс {fmtPct(top.promised)}» — продаются {Math.round(top.actual * 100)} партий из 100.
          {mid ? ` Говорим ${fmtPct(mid.promised)} — продаются ${Math.round(mid.actual * 100)}.` : ""}
          {under ? " Шанс скорее занижен, чем завышен." : ""}{" "}
          <Link href="/model/" className="underline decoration-shelf underline-offset-4 hover:decoration-black">
            Как мы проверяли
          </Link>
        </p>
      </Feature>,
    );
  }

  if (items.length === 0) return null;
  return (
    <section aria-labelledby="features" className="mt-16 sm:mt-24">
      <h2 id="features" className="text-2xl sm:text-[28px]">
        Почему этой полке можно верить
      </h2>
      <ul className="mt-4">{items}</ul>
      <ShelfEdge />
    </section>
  );
}
