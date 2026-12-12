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

// ---------------------------------------------------------------- районы (схема: координат в данных нет)
export type DistrictStat = {
  district: string;
  n: number;
  /** «город» / «пригород» / … — самое частое */
  locality: string;
  top_type: string;
  /** самая частая аудитория и доля точек с ней */
  top_profile: { tag: string; share: number } | null;
  new_kzt: number;
  new_count: number;
  current_kzt: number;
  dns_count: number;
  frozen_kzt: number;
};

function mode(values: string[]): [string, number] | null {
  const m = new Map<string, number>();
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
  let best: [string, number] | null = null;
  for (const e of m) if (!best || e[1] > best[1]) best = e;
  return best;
}

export function getDistrictStats(): DistrictStat[] {
  const by = new Map<string, Outlet[]>();
  for (const o of getOutlets()) by.set(o.district, [...(by.get(o.district) ?? []), o]);
  return [...by.entries()]
    .map(([district, list]) => {
      const s: DistrictStat = {
        district,
        n: list.length,
        locality: mode(list.map((o) => o.locality))?.[0] ?? "",
        top_type: mode(list.map((o) => o.type))?.[0] ?? "",
        top_profile: null,
        new_kzt: 0,
        new_count: 0,
        current_kzt: 0,
        dns_count: 0,
        frozen_kzt: 0,
      };
      const prof = mode(list.flatMap((o) => o.profile));
      if (prof) s.top_profile = { tag: prof[0], share: prof[1] / list.length };
      for (const o of list) {
        const p = getOutletPlan(o.outlet_id);
        s.new_count += p.new.length;
        s.new_kzt += p.new.reduce((a, r) => a + r.amount_kzt, 0);
        s.current_kzt += p.current.reduce((a, r) => a + r.amount_kzt, 0);
        s.dns_count += p.do_not_sell.length;
        s.frozen_kzt += p.do_not_sell.reduce((a, r) => a + (r.frozen_kzt ?? 0), 0);
      }
      return s;
    })
    .sort((a, b) => a.district.localeCompare(b.district, "ru", { numeric: true }));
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
