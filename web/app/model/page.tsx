import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { fmtPct, fmtQty, fmtTimes } from "@/components/shared/format";
import { BarList, Section, Stat, Tag } from "@/components/insights/bars";
import { getModelQualityFull, getOutlet, getSkus, type ErrRow } from "@/lib/explore-data";
import { getSkuImages } from "@/lib/data";
import type { CalibrationBin, TpBacktest, TpBacktestThreshold } from "@/lib/types";
import { TimeMachine, type TimeMachineData } from "@/components/shelf/time-machine";
import { CalibrationBars } from "@/components/shelf/calibration-bars";
import type { PackImg } from "@/components/shelf/items";

/** 20 разных пачек для полок «машины времени». */
const MINI_SKUS = ["S37", "S11", "S23", "S28", "S19", "S35", "S01", "S27", "S22", "S13", "S40", "S05", "S26", "S32", "S14", "S20", "S30", "S38", "S16", "S24"];

export const metadata: Metadata = { title: "Где модель ошибается — Полка" };

const TYPE_LABEL: Record<string, string> = { KA: "сети (ключевые клиенты)" };
const MODEL_LABEL: Record<string, string> = { starter: "Стартовое решение кейса", simple_rule: "Простое правило", model: "Наша модель" };
const PACKS_LABEL: Record<string, string> = {
  "<0.5": "меньше ½ пачки",
  "0.5-1": "½–1 пачка",
  "1-2": "1–2 пачки",
  "2-4": "2–4 пачки",
  ">4": "больше 4 пачек",
};
const RULE_LABEL: Record<string, string> = {
  "starter: >10 недель без отгрузки": "Стартовое: больше 10 недель без отгрузки",
  "наше: одна отгрузка и >45 дн. тишины": "Наше: завезли один раз и 45+ дней тишины",
  "наше: стоит ≥4 мес, темп <0.75 пачки за 2 мес": "Наше: стоит 4+ мес, за 2 мес продаёт меньше ¾ пачки",
  "контроль: темп ≥1 пачки за 2 мес": "Контроль: за 2 мес продаёт 1+ пачку",
};

function ErrTable({ title, rows }: { title: string; rows: Record<string, ErrRow> }) {
  const list = Object.entries(rows).sort((a, b) => b[1].model - a[1].model);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[30rem] text-sm">
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th className="py-2 pr-3 font-medium">{title}</th>
            <th className="py-2 pr-3 text-right font-medium">пар</th>
            <th className="py-2 pr-3 text-right font-medium">стартовое</th>
            <th className="py-2 pr-3 text-right font-medium">правило</th>
            <th className="py-2 pr-3 text-right font-medium">модель</th>
            <th className="py-2 text-right font-medium">прогноз / факт</th>
          </tr>
        </thead>
        <tbody>
          {list.map(([k, r]) => (
            <tr key={k} className="border-b last:border-0">
              <td className="py-2 pr-3">{TYPE_LABEL[k] ?? k}</td>
              <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{r.n}</td>
              <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{fmtTimes(r.starter)}</td>
              <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">{fmtTimes(r.simple_rule)}</td>
              <td className="py-2 pr-3 text-right font-medium tabular-nums">{fmtTimes(r.model)}</td>
              <td className="py-2 text-right tabular-nums">{r.model_pred_to_fact != null ? fmtTimes(r.model_pred_to_fact) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ModelPage() {
  const q = getModelQualityFull();
  if (!q) {
    return (
      <>
        <PageHeader title="Где модель ошибается" />
        <EmptyState title="Нет данных">Нет web/public/data/model_quality.json — запустите python pipeline/evaluate.py и pipeline/run.py.</EmptyState>
      </>
    );
  }

  const groupOf = new Map(getSkus().map((s) => [s.name, s.group]));
  const biasG = Object.entries(q.bias_by_group ?? {}).sort((a, b) => b[1] - a[1]);
  const biasT = Object.entries(q.bias_by_type ?? {}).sort((a, b) => b[1] - a[1]);
  const topBias = biasG[0];
  const ov = q.overall;
  const sim = q.similarity_works ? Object.entries(q.similarity_works) : [];
  const simWorse = sim.filter(([, v]) => v.knn_similar_outlets > v.same_type_median).length;
  const packs = q.placements ? Object.entries(q.placements.dead_by_expected_packs) : [];

  const raw = q as unknown as { tp_backtest?: TpBacktest; p_ok_calibration?: CalibrationBin[] };
  const bt = raw.tp_backtest;
  const tm: TimeMachineData | null = bt
    ? {
        n: bt.n,
        dead_share_tp: bt.dead_share_tp,
        frozen_kzt_tp: bt.frozen_kzt_tp,
        thresholds: Object.entries(bt)
          .filter(([k]) => k.startsWith("th"))
          .map(([k, v]) => ({ p: Number(k.slice(2)), t: v as TpBacktestThreshold }))
          .filter((x) => Number.isFinite(x.p))
          .sort((a, b) => a.p - b.p),
      }
    : null;
  const images = getSkuImages();
  const miniImgs = MINI_SKUS.map((id) => images[id])
    .filter((x) => x != null)
    .map((i): PackImg => ({ src: i.src, w: i.w, h: i.h, height_cm: i.height_cm }));
  const calib = raw.p_ok_calibration ?? null;

  return (
    <>
      <PageHeader
        title="Где модель ошибается"
        subtitle="Честно о том, где идея «похожие точки продают похоже» работает, а где врёт — и что мы с этим сделали."
      />

      <div className="space-y-5">
        {tm && tm.thresholds.length > 0 ? (
          <Section
            id="time-machine"
            title="Машина времени: если бы летом ставили по нашему шансу"
            lead={`ТП сделали ${fmtQty(tm.n)} постановок в старые точки. Модель, обученная только на прошлом, ставит каждой шанс. Выберите порог: что было бы, если бы ставили только при шансе от него.`}
          >
            <TimeMachine data={tm} imgs={miniImgs} />
            {bt?.note ? <p className="mt-6 max-w-3xl text-sm text-pretty text-muted-foreground">Как считали. {bt.note}.</p> : null}
          </Section>
        ) : null}

        {calib && calib.length > 0 ? (
          <Section
            id="calibration"
            title="Честный шанс: сколько обещали и сколько продали"
            lead="Шанс проверен на постановках, которых модель не видела при обучении. Жёлтый — какой шанс мы назвали, чёрный — какая доля партий на деле ушла за 2 месяца."
          >
            <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
              <CalibrationBars bins={calib} height={220} />
              <ul className="self-end text-base">
                {calib.map((b) => (
                  <li key={b.bin} className="flex items-baseline justify-between gap-4 border-b border-border py-2">
                    <span>
                      Говорим {fmtPct(b.promised)}
                      <span className="block text-sm text-muted-foreground">{fmtQty(b.n)} постановок</span>
                    </span>
                    <span className="font-display text-[28px] leading-none">{fmtPct(b.actual)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Section>
        ) : null}
        {ov ? (
          <Section
            title="Ошибка прогноза — во сколько раз прогноз отличается от факта"
            lead="Проверка на парах, которые организаторы дали с ответом (новые постановки). Чем ближе к ×1, тем точнее."
          >
            <div className="grid gap-3 sm:grid-cols-3">
              {(["starter", "simple_rule", "model"] as const)
                .filter((k) => ov[k])
                .map((k) => (
                  <Stat
                    key={k}
                    accent={k === "model"}
                    label={MODEL_LABEL[k]}
                    value={fmtTimes(ov[k].x_err)}
                    hint={
                      <>
                        {ov[k].in30 != null ? `${fmtPct(ov[k].in30!)} прогнозов точнее ±30%` : null}
                        {ov[k].pred_to_fact != null ? (
                          <>
                            {". "}
                            {ov[k].pred_to_fact! >= 1
                              ? `завышает в ${fmtQty(ov[k].pred_to_fact!)} раза`
                              : `занижает в ${fmtQty(1 / ov[k].pred_to_fact!)} раза`}
                          </>
                        ) : null}
                      </>
                    }
                  />
                ))}
            </div>
          </Section>
        ) : null}

        {biasG.length > 0 ? (
          <Section
            title="Где похожесть врёт: перекос выбора"
            lead="Во сколько раз товар продаётся лучше там, где он уже стоит, чем после новой постановки. ТП ставит товар туда, где он и так пойдёт, — поэтому «похожие» точки обещают больше, чем продаст новая."
          >
            <BarList
              marker={{ value: 1, label: "×1 — перекоса нет" }}
              bars={biasG.map(([g, v]) => ({ label: g, value: v, display: fmtTimes(v), tone: v >= 2.5 ? "red" : v >= 1.5 ? "amber" : "primary" }))}
            />
            {topBias ? (
              <p className="mt-4 text-sm text-pretty">
                Сильнее всего — <span className="font-medium">{topBias[0].toLowerCase()}</span>: после новой постановки продажи в{" "}
                <span className="font-medium">{fmtQty(topBias[1])} раза</span> ниже.
                {topBias[0].toLowerCase().includes("корм") ? " Покупатель корма — владелец животного, его не видно ни по типу точки, ни по району." : ""}{" "}
                Поэтому модель делит прогноз для новых постановок на коэффициент своей группы.
              </p>
            ) : null}
            {biasT.length > 0 ? (
              <>
                <h3 className="mt-6 mb-3 text-sm font-semibold">По типам точек</h3>
                <BarList
                  marker={{ value: 1, label: "×1" }}
                  bars={biasT.map(([t, v]) => ({
                    label: TYPE_LABEL[t] ?? t,
                    value: v,
                    display: fmtTimes(v),
                    tone: v < 1 ? "green" : v >= 1.15 ? "amber" : "muted",
                    note: v < 0.9 ? "меньше ×1: новая постановка продаёт не хуже — сети берут почти весь ассортимент, выбора у ТП нет" : undefined,
                  }))}
                />
              </>
            ) : null}
          </Section>
        ) : null}

        {sim.length > 0 ? (
          <Section
            title="«Похожие по закупкам» точки — хуже, чем просто тип точки"
            lead={`Мы проверили прямую идею кейса: брать продажи 30 самых похожих по закупкам точек. В ${simWorse} из ${sim.length} групп это ошибается сильнее, чем медиана по типу точки. Профиль закупок показывает, что решил поставить ТП, а не что покупают люди.`}
          >
            <div className="space-y-4">
              {sim.map(([g, v]) => (
                <div key={g}>
                  <div className="mb-1.5 text-sm font-medium">{g}</div>
                  <BarList
                    max={Math.max(...sim.map(([, x]) => Math.max(x.knn_similar_outlets, x.same_type_median))) * 1.05}
                    bars={[
                      { label: "похожие точки (kNN)", value: v.knn_similar_outlets, display: fmtTimes(v.knn_similar_outlets), tone: "red" },
                      { label: "тип точки (медиана)", value: v.same_type_median, display: fmtTimes(v.same_type_median), tone: "muted" },
                    ]}
                  />
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Ошибка в разах, меньше — лучше.</p>
          </Section>
        ) : null}

        {q.top_misses && q.top_misses.length > 0 ? (
          <Section title={`${q.top_misses.length} главных промаха`} lead="Пары, где прогноз сильнее всего разошёлся с фактом, и почему.">
            <ol className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
              {q.top_misses.map((m, i) => {
                const g = groupOf.get(m.sku);
                const o = getOutlet(m.outlet_id);
                const gBias = g ? q.bias_by_group?.[g] : undefined;
                return (
                  <li key={i} className="border-t-[3px] border-stop pt-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="font-medium">
                        {i + 1}. {m.sku}
                      </div>
                      <Tag tone="red">ошибка {fmtTimes(m.x_off)}</Tag>
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      <Link href={`/outlet/${m.outlet_id}/`} className="inline-flex min-h-6 items-center underline underline-offset-2">
                        Точка {m.outlet_id}
                      </Link>
                      , {m.type}, {m.district}
                    </div>
                    <div className="mt-2 flex gap-6 text-sm tabular-nums">
                      <div>
                        <div className="text-xs text-muted-foreground">прогноз</div>
                        {fmtQty(m.forecast)} шт/мес
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">факт</div>
                        <span className="font-semibold">{fmtQty(m.fact)} шт/мес</span>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground text-pretty">
                      Модель ждала уровень типичного «{m.type}»
                      {g && gBias ? ` и поделила его на перекос группы «${g}» (${fmtTimes(gBias)})` : ""}. А у этой точки есть свой покупатель,
                      которого не видно ни по типу, ни по району.
                      {o && o.profile.length > 0 ? ` Профиль точки по факту продаж: ${o.profile.join(", ")}.` : ""}
                    </p>
                  </li>
                );
              })}
            </ol>
          </Section>
        ) : null}

        {packs.length > 0 && q.placements ? (
          <Section
            title="Когда новая постановка «умирает»"
            lead={`Из ${fmtQty(q.placements.n)} постановок в истории партия так и не продалась в ${fmtPct(q.placements.dead_share)} случаев. Доля «мёртвых» — по тому, сколько пачек точка должна была продать за 2 месяца:`}
          >
            <BarList
              max={1}
              bars={packs.map(([k, v]) => ({ label: PACKS_LABEL[k] ?? k, value: v, display: fmtPct(v), tone: v >= 0.5 ? "red" : v >= 0.2 ? "amber" : "green" }))}
            />
            <p className="mt-3 text-sm text-pretty">
              Поэтому в план «Поставить» попадает товар, только если шанс продать минимальную партию за 2 месяца высокий — он показан у каждой
              постановки в плане ТП.
            </p>
          </Section>
        ) : null}

        {q.do_not_sell_backtest ? (
          <Section
            title="«Не продавать» — проверили на прошлом"
            lead={`Срез на ${q.do_not_sell_backtest.cutoff.split("-").reverse().join(".")}: что пометило бы каждое правило и что случилось с этими парами за ${q.do_not_sell_backtest.window}.`}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[30rem] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">правило</th>
                    <th className="py-2 pr-3 text-right font-medium">помечено пар</th>
                    <th className="py-2 pr-3 text-right font-medium">зря: потом продали больше 1 пачки</th>
                    <th className="py-2 text-right font-medium">так и не дозаказали</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(q.do_not_sell_backtest.rules).map(([k, r]) => (
                    <tr key={k} className={`border-b last:border-0 ${k.startsWith("наше") ? "font-medium" : "text-muted-foreground"}`}>
                      <td className="py-2 pr-3">{RULE_LABEL[k] ?? k}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{fmtQty(r.flagged)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{fmtPct(r.wrongly_flagged_share)}</td>
                      <td className="py-2 text-right tabular-nums">{fmtPct(r.never_reordered_share)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-pretty">«Тишина» сама по себе не значит, что товар мёртвый: стартовое правило чаще ошибается, чем попадает.</p>
          </Section>
        ) : null}

        {q.by_group || q.by_type ? (
          <Section title="Ошибка по группам товаров и типам точек" lead="Ошибка в разах; «прогноз / факт» меньше ×1 — модель занижает.">
            <div className="space-y-6">
              {q.by_group ? <ErrTable title="группа" rows={q.by_group} /> : null}
              {q.by_type ? <ErrTable title="тип точки" rows={q.by_type} /> : null}
            </div>
          </Section>
        ) : null}
      </div>
    </>
  );
}
