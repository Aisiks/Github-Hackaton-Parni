// Чтение данных из public/data/*.json НА ЭТАПЕ СБОРКИ (только в серверных компонентах).
// Файлы генерирует `python pipeline/run.py`. Цифры на сайте берутся только отсюда.
import fs from "node:fs";
import path from "node:path";
import type { Amounts, ModelQuality, PlanRow, RepPlan, RepSummary, SupervisorData } from "./types";

const DATA_DIR = path.join(process.cwd(), "public", "data");
const utf8 = new TextDecoder("utf-8", { fatal: true });

/** Читает JSON из public/data. Нет файла → null (блок на странице надо скрыть). */
export function readJsonOptional<T>(file: string): T | null {
  const p = path.join(DATA_DIR, file);
  if (!fs.existsSync(p)) return null;
  let text: string;
  try {
    text = utf8.decode(fs.readFileSync(p));
  } catch {
    throw new Error(
      `public/data/${file} не в UTF-8. На Windows запускай pipeline так: ` +
        `$env:PYTHONUTF8=1; python pipeline/run.py  (PowerShell) или set PYTHONUTF8=1 (cmd).`,
    );
  }
  return JSON.parse(text.replace(/^﻿/, "")) as T;
}

export function hasData(file: string): boolean {
  return fs.existsSync(path.join(DATA_DIR, file));
}

export function getReps(): RepSummary[] {
  return readJsonOptional<RepSummary[]>("reps.json") ?? [];
}

export function getRep(repId: string): RepPlan | null {
  return readJsonOptional<RepPlan>(`rep_${repId}.json`);
}

export function getModelQuality(): ModelQuality | null {
  return readJsonOptional<ModelQuality>("model_quality.json");
}

export type SupervisorSummary = {
  supervisor_id: string;
  reps: RepSummary[];
  current: Amounts;
  new: Amounts;
  do_not_sell_count: number;
};

function addAmounts(a: Amounts, b: Amounts): Amounts {
  return { units: a.units + b.units, amount_kzt: a.amount_kzt + b.amount_kzt, kg: a.kg + b.kg };
}

const ZERO: Amounts = { units: 0, amount_kzt: 0, kg: 0 };

/** Супервайзеры и суммы по их ТП — считаются из reps.json (пока нет supervisors.json). */
export function getSupervisors(): SupervisorSummary[] {
  const bySv = new Map<string, SupervisorSummary>();
  for (const r of getReps()) {
    const sv = bySv.get(r.supervisor_id) ?? {
      supervisor_id: r.supervisor_id,
      reps: [],
      current: ZERO,
      new: ZERO,
      do_not_sell_count: 0,
    };
    sv.reps.push(r);
    sv.current = addAmounts(sv.current, r.totals.current);
    sv.new = addAmounts(sv.new, r.totals.new);
    sv.do_not_sell_count += r.totals.do_not_sell_count;
    bySv.set(r.supervisor_id, sv);
  }
  return [...bySv.values()].sort((a, b) => a.supervisor_id.localeCompare(b.supervisor_id));
}

/** v1: supervisors.json как есть (null, если файла нет). */
export function getSupervisorData(): SupervisorData[] | null {
  return readJsonOptional<SupervisorData[]>("supervisors.json");
}

export type RowWithRep = PlanRow & { rep_id: string; rep_name: string };

/** Все строки new / do_not_sell по ТП супервайзера, с именем ТП (в строках JSON его нет). */
export function getSupervisorRows(supervisorId: string): {
  plans: RepPlan[];
  newRows: RowWithRep[];
} {
  const plans = getReps()
    .filter((r) => r.supervisor_id === supervisorId)
    .map((r) => getRep(r.rep_id))
    .filter((p): p is RepPlan => p != null);
  const newRows = plans.flatMap((p) => p.new.map((r) => ({ ...r, rep_id: p.rep_id, rep_name: p.rep_name })));
  return { plans, newRows };
}
