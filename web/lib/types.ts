// Типы данных сайта. Источник правды — docs/CONTRACT.md.
// Поля, помеченные «v1», появятся позже: всегда проверяй их наличие и скрывай блок, если их нет.

export type Amounts = {
  units: number;
  amount_kzt: number;
  kg: number;
};

export type RepTotals = {
  current: Amounts;
  new: Amounts;
  do_not_sell_count: number;
};

/** Элемент reps.json */
export type RepSummary = {
  rep_id: string;
  rep_name: string;
  supervisor_id: string;
  totals: RepTotals;
};

/** Строка плана ТП (Row в контракте) */
export type PlanRow = {
  outlet_id: string;
  outlet_type: string;
  district: string;
  sku_id: string;
  sku_name: string;
  /** шт/мес */
  units: number;
  amount_kzt: number;
  kg: number;
  /** одна фраза «почему» */
  reason: string;
  /** v1: шанс, что партия уйдёт за 2 месяца (0..1) */
  p_ok?: number;
  /** v1: сколько денег магазина заморозим, если не уйдёт */
  risk_kzt?: number;
  /** v1: слот-разведка */
  scout?: boolean;
};

/** rep_<rep_id>.json */
export type RepPlan = RepSummary & {
  /** ≤15 новых постановок, по убыванию ₸ */
  new: PlanRow[];
  do_not_sell: PlanRow[];
  current: PlanRow[];
};

/** model_quality.json */
export type ModelQuality = {
  val: { x_err: number; wape: number };
  /** во сколько раз продажи там, где товар уже стоит, выше, чем после новой постановки */
  bias_by_group: Record<string, number>;
  bias_by_type: Record<string, number>;
  note?: string;
};

/** v1: элемент outlets.json */
export type Outlet = {
  outlet_id: string;
  type: string;
  district: string;
  locality?: string;
  area_m2?: number;
  profile: string[];
  top_skus: string[];
};

/** v1: элемент categories_<sku_id>.json */
export type SkuCategory = {
  label: string;
  phrase: string;
  n_outlets: number;
  median_units: number;
  example_outlet: string;
};
