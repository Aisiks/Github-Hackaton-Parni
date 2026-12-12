// TRACK B: чтение данных для экранов «Точки», «Товары», «Где модель ошибается», «Разведка».
// Только серверные компоненты (на этапе сборки). Источник — web/public/data/*.json из pipeline/run.py.
import { getRep, getReps, readJsonOptional } from "./data";
import type { ModelQuality, Outlet, PlanRow, Sku, SkuCategories } from "./types";

// ---------------------------------------------------------------- model_quality.json (детали под /model)
export type ErrRow = { n: number; starter: number; simple_rule: number; model: number; model_pred_to_fact?: number };
export type TopMiss = { outlet_id: string; sku: string; type: string; district: string; fact: number; forecast: number; x_off: number };
export type BacktestRule = { flagged: number; wrongly_flagged_share: number; never_reordered_share: number };

export type ModelQualityFull = ModelQuality & {
  by_group?: Record<string, ErrRow>;
  by_type?: Record<string, ErrRow>;
  similarity_works?: Record<string, { knn_similar_outlets: number; same_type_median: number }>;
  top_misses?: TopMiss[];
  do_not_sell_backtest?: { cutoff: string; window: string; rules: Record<string, BacktestRule> };
  placements?: { n: number; dead_share: number; dead_by_expected_packs: Record<string, number> };
};

export function getModelQualityFull(): ModelQualityFull | null {
  return readJsonOptional<ModelQualityFull>("model_quality.json");
}

// ---------------------------------------------------------------- точки и товары
let outletsCache: Map<string, Outlet> | null = null;

export function getOutlets(): Outlet[] {
  return [...getOutletMap().values()];
}

function getOutletMap(): Map<string, Outlet> {
  if (!outletsCache) {
    const list = readJsonOptional<Outlet[]>("outlets.json") ?? [];
    outletsCache = new Map(list.map((o) => [o.outlet_id, o]));
  }
  return outletsCache;
}

export function getOutlet(id: string): Outlet | null {
  return getOutletMap().get(id) ?? null;
}

export function getSkus(): Sku[] {
  return readJsonOptional<Sku[]>("skus.json") ?? [];
}

export function getSkuCategories(skuId: string): SkuCategories | null {
  return readJsonOptional<SkuCategories>(`categories_${skuId}.json`);
}

// ---------------------------------------------------------------- строки плана по точке (из rep_*.json)
export type OutletPlan = { new: PlanRow[]; current: PlanRow[]; do_not_sell: (PlanRow & { frozen_kzt?: number })[] };
export type RepName = { rep_id: string; rep_name: string };

let planCache: Map<string, OutletPlan> | null = null;
let repNames: Map<string, string> | null = null;

function buildPlanIndex() {
  planCache = new Map();
  repNames = new Map();
  for (const r of getReps()) {
    repNames.set(r.rep_id, r.rep_name);
    const p = getRep(r.rep_id);
    if (!p) continue;
    for (const kind of ["new", "current", "do_not_sell"] as const) {
      for (const row of p[kind]) {
        let op = planCache.get(row.outlet_id);
        if (!op) {
          op = { new: [], current: [], do_not_sell: [] };
          planCache.set(row.outlet_id, op);
        }
        op[kind].push(row);
      }
    }
  }
}

export function getOutletPlan(outletId: string): OutletPlan {
  if (!planCache) buildPlanIndex();
  return planCache!.get(outletId) ?? { new: [], current: [], do_not_sell: [] };
}

export function getRepName(repId: string): string | null {
  if (!repNames) buildPlanIndex();
  return repNames!.get(repId) ?? null;
}

// ---------------------------------------------------------------- разведка
export type ScoutGroup = RepName & { rows: PlanRow[]; total_new: number };

export function getScoutGroups(): ScoutGroup[] {
  const out: ScoutGroup[] = [];
  for (const r of getReps()) {
    const p = getRep(r.rep_id);
    if (!p) continue;
    const rows = p.new.filter((x) => x.scout);
    if (rows.length) out.push({ rep_id: r.rep_id, rep_name: r.rep_name, rows, total_new: p.new.length });
  }
  return out;
}

/** «×2.2» → «×2,2» во фразах из pipeline (русская десятичная запятая). */
export function ruDecimals(s: string): string {
  return s.replace(/(\d)\.(\d)/g, "$1,$2");
}
