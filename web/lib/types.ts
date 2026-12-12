// Типы данных сайта. Источник правды — docs/CONTRACT.md (сверено с выгрузкой pipeline v2).
// Необязательные поля (?) могут отсутствовать: проверяй наличие и скрывай блок, если поля нет.

export type Amounts = {
  units: number;
  amount_kzt: number;
  kg: number;
};

export type RepTotals = {
  current: Amounts;
  new: Amounts;
  do_not_sell_count: number;
  /** v1: число точек ТП */
  outlets?: number;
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
  /** v1: группа товара («Корма для животных», …) */
  group?: string;
  /** шт/мес */
  units: number;
  amount_kzt: number;
  kg: number;
  /** одна фраза «почему» */
  reason: string;
  /** v1, только new: шанс, что партия уйдёт за 2 месяца (0..1) */
  p_ok?: number;
  /** v1, только new: сколько денег магазина заморозим, если не уйдёт */
  risk_kzt?: number;
  /** v1, только new: слот-разведка */
  scout?: boolean;
  /** v1, только do_not_sell: сколько денег магазина заморожено/заморозится (стоимость мин. партии) */
  frozen_kzt?: number;
};

/** rep_<rep_id>.json */
export type RepPlan = RepSummary & {
  /** ≤15 новых постановок, по убыванию ₸ */
  new: PlanRow[];
  do_not_sell: PlanRow[];
  current: PlanRow[];
};

/** v1: элемент supervisors.json */
export type SupervisorData = {
  supervisor_id: string;
  reps: string[];
  totals: Omit<RepTotals, "outlets">;
  /** в строках нет rep_id */
  top_new: PlanRow[];
  top_risks: { rep_id: string; rep_name: string; do_not_sell_count: number }[];
};

/** model_quality.json (= docs/metrics.json + cleaning). Структура богатая — уточняй под свой экран. */
export type ModelQuality = {
  overall?: Record<string, { x_err: number; mae_log?: number; wape?: number; in30?: number; pred_to_fact?: number }>;
  /** во сколько раз продажи там, где товар уже стоит, выше, чем после новой постановки */
  bias_by_group: Record<string, number>;
  bias_by_type: Record<string, number>;
  [key: string]: unknown;
};

/** v1: элемент outlets.json */
export type Outlet = {
  outlet_id: string;
  type: string;
  district: string;
  locality: string;
  area_m2: number | null;
  is_key_account: number;
  is_new: boolean;
  rep_id: string;
  /** «кто сюда ходит»: ["владельцы животных", …], может быть пустым */
  profile: string[];
  top_skus: { sku_id: string; sku_name: string; units: number }[];
};

/** v1: категория в categories_<sku_id>.json */
export type SkuCategory = {
  /** "A".."E" | "KA" */
  category: string;
  phrase: string;
  n_outlets: number;
  median_units: number;
  p25: number;
  p75: number;
  share_stocked: number;
  example_outlet: string;
};

/** v1: categories_<sku_id>.json */
export type SkuCategories = {
  sku_id: string;
  sku_name: string;
  group: string;
  categories: SkuCategory[];
};

/** v1: элемент skus.json */
export type Sku = {
  sku_id: string;
  name: string;
  group: string;
  price_kzt: number;
  weight_kg: number;
  min_pack: number;
};
