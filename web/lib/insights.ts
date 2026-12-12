// Три инсайта для главной — только из model_quality.json. Нет поля → инсайт null (карточку не показываем).
import { getModelQuality } from "./data";

type BacktestRule = { flagged: number; wrongly_flagged_share: number; never_reordered_share?: number };
type Backtest = { window?: string; rules: Record<string, BacktestRule> };

export type Insights = {
  bias: { group: string; x: number; others: { group: string; x: number }[] } | null;
  backtest: {
    starterLabel: string;
    starterWrong: number;
    starterFlagged: number;
    oursLabel: string | null;
    oursWrong: number | null;
    window: string | null;
  } | null;
  forecast: { model: number; starter: number; simple: number | null } | null;
};

export function getInsights(): Insights {
  const mq = getModelQuality();
  if (!mq) return { bias: null, backtest: null, forecast: null };

  // 1) перекос: группа с самым большим разрывом «уже стоит» vs «новая постановка»
  const groups = Object.entries(mq.bias_by_group ?? {}).sort((a, b) => b[1] - a[1]);
  const bias = groups.length
    ? { group: groups[0][0], x: groups[0][1], others: groups.slice(1).map(([group, x]) => ({ group, x })) }
    : null;

  // 2) бэктест правил «не продавать»
  const bt = mq.do_not_sell_backtest as Backtest | undefined;
  let backtest: Insights["backtest"] = null;
  if (bt?.rules) {
    const starter = Object.entries(bt.rules).find(([k]) => k.startsWith("starter"));
    const ours = Object.entries(bt.rules)
      .filter(([k]) => k.startsWith("наше"))
      .sort((a, b) => a[1].wrongly_flagged_share - b[1].wrongly_flagged_share)[0];
    if (starter) {
      backtest = {
        starterLabel: starter[0].replace(/^starter:\s*/, ""),
        starterWrong: starter[1].wrongly_flagged_share,
        starterFlagged: starter[1].flagged,
        oursLabel: ours ? ours[0].replace(/^наше:\s*/, "") : null,
        oursWrong: ours ? ours[1].wrongly_flagged_share : null,
        window: bt.window ?? null,
      };
    }
  }

  // 3) ошибка прогноза в разах
  const ov = mq.overall;
  const forecast =
    ov?.model?.x_err != null && ov?.starter?.x_err != null
      ? { model: ov.model.x_err, starter: ov.starter.x_err, simple: ov.simple_rule?.x_err ?? null }
      : null;

  return { bias, backtest, forecast };
}
