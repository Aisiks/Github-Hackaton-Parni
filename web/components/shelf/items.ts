// Пачки для полки. Чистые функции: строка плана + фото упаковки → то, что стоит на полке.
// Работают и на сервере, и в браузере (fs не трогают).
import type { PlanRow, SkuImage, Swap } from "@/lib/types";
import { fmtKzt, fmtQty } from "@/components/shared/format";

export type PackImg = Pick<SkuImage, "src" | "w" | "h" | "height_cm">;

/** Ценник на кромке: жёлтый — поставить, белый пунктир — проба, белый — не продавать, красный — убрать. */
export type TagKind = "yes" | "scout" | "stop" | "red";

/** Что написано на обороте пачки («этикетка»). Пустые поля — строки нет. */
export type LabelData = {
  sku_name: string;
  outlet?: { id: string; type: string; district: string };
  rep_name?: string;
  /** шанс, что партия уйдёт за 2 месяца */
  p_ok?: number;
  /** +₸ в месяц */
  plus_kzt?: number;
  units?: number;
  /** не уйдёт — заморозим */
  risk_kzt?: number;
  /** уже заморожено (не продавать) */
  frozen_kzt?: number;
  reason?: string;
  scout?: boolean;
  /** обмен: что убираем с этого места */
  removed?: { sku_name: string; frozen_kzt: number; reason: string };
};

export type ShelfItem = {
  key: string;
  img: PackImg;
  tag: { kind: TagKind; main: string; sub?: string };
  /** красный круглый стикер на пачке: «−17 400 ₸» */
  sticker?: string;
  /** пыльная пачка: товар лежит без движения */
  dusty?: boolean;
  label: LabelData;
  /** имя кнопки для скринридера */
  ariaLabel: string;
  /** обмен: до замены на этом месте стоит другая пачка */
  swapFrom?: { img: PackImg; sticker: string; tag: { kind: TagKind; main: string; sub?: string } };
};

function img(images: Record<string, SkuImage>, skuId: string): PackImg | null {
  const i = images[skuId];
  return i ? { src: i.src, w: i.w, h: i.h, height_cm: i.height_cm } : null;
}

const outletOf = (r: { outlet_id: string; outlet_type: string; district: string }) => ({
  id: r.outlet_id,
  type: r.outlet_type,
  district: r.district,
});

/** Новая постановка: жёлтый ценник (+₸), проба — белый пунктирный. */
/** here — полка на странице самой точки: номер точки на ценнике не повторяем. */
export function newPack(
  r: PlanRow,
  images: Record<string, SkuImage>,
  extra?: { rep_name?: string; here?: boolean },
): ShelfItem | null {
  const im = img(images, r.sku_id);
  if (!im) return null;
  const scout = !!r.scout;
  return {
    key: `n-${extra?.rep_name ?? ""}-${r.outlet_id}-${r.sku_id}`,
    img: im,
    tag: {
      kind: scout ? "scout" : "yes",
      main: `+${fmtKzt(r.amount_kzt)}`,
      sub: extra?.here ? `${scout ? "проба, " : ""}${fmtQty(r.units)} шт в месяц` : scout ? `проба, ${r.outlet_id}` : r.outlet_id,
    },
    label: {
      sku_name: r.sku_name,
      outlet: outletOf(r),
      rep_name: extra?.rep_name,
      p_ok: r.p_ok,
      plus_kzt: r.amount_kzt,
      units: r.units,
      risk_kzt: r.risk_kzt,
      reason: r.reason,
      scout,
    },
    ariaLabel: `${r.sku_name}, точка ${r.outlet_id}: плюс ${fmtKzt(r.amount_kzt)} в месяц${scout ? ", проба" : ""}. Достать пачку`,
  };
}

/** Не продавать: пыльная пачка, красный стикер с замороженной суммой. */
export function deadPack(
  r: PlanRow,
  images: Record<string, SkuImage>,
  extra?: { rep_name?: string; here?: boolean },
): ShelfItem | null {
  const im = img(images, r.sku_id);
  if (!im) return null;
  const frozen = r.frozen_kzt != null && r.frozen_kzt > 0 ? r.frozen_kzt : null;
  return {
    key: `d-${extra?.rep_name ?? ""}-${r.outlet_id}-${r.sku_id}`,
    img: im,
    dusty: true,
    sticker: frozen != null ? `−${fmtKzt(frozen)}` : undefined,
    tag: extra?.here ? { kind: "stop", main: "не продавать" } : { kind: "stop", main: r.outlet_id, sub: r.outlet_type },
    label: {
      sku_name: r.sku_name,
      outlet: outletOf(r),
      rep_name: extra?.rep_name,
      frozen_kzt: frozen ?? undefined,
      reason: r.reason,
    },
    ariaLabel: `${r.sku_name}, точка ${r.outlet_id}: не продавать${frozen != null ? `, заморожено ${fmtKzt(frozen)}` : ""}. Достать пачку`,
  };
}

/** Обмен: до замены — мёртвая пачка с красным ценником, после — новая с жёлтым. */
export function swapPack(s: Swap, images: Record<string, SkuImage>): ShelfItem | null {
  const add = img(images, s.add.sku_id);
  const rem = img(images, s.remove.sku_id);
  if (!add || !rem) return null;
  return {
    key: `s-${s.outlet_id}-${s.remove.sku_id}-${s.add.sku_id}`,
    img: add,
    tag: { kind: "yes", main: `+${fmtKzt(s.add.amount_kzt)}`, sub: s.outlet_id },
    swapFrom: {
      img: rem,
      sticker: `−${fmtKzt(s.remove.frozen_kzt)}`,
      tag: { kind: "red", main: "убрать", sub: s.outlet_id },
    },
    label: {
      sku_name: s.add.sku_name,
      outlet: outletOf(s),
      p_ok: s.add.p_ok,
      plus_kzt: s.add.amount_kzt,
      units: s.add.units,
      removed: { sku_name: s.remove.sku_name, frozen_kzt: s.remove.frozen_kzt, reason: s.remove.reason },
    },
    ariaLabel: `Точка ${s.outlet_id}: убрать ${s.remove.sku_name}, поставить ${s.add.sku_name}, плюс ${fmtKzt(s.add.amount_kzt)} в месяц. Достать пачку`,
  };
}

/** Фильтр null после построения пачек. */
export function packs<T>(xs: (T | null)[]): T[] {
  return xs.filter((x): x is T => x != null);
}

/** Пачки для полки-стеллажа (Gondola): строка плана + фото упаковки. Без фото — пачки нет. */
export function gondolaItems(rows: PlanRow[], images: Record<string, SkuImage>): import("./gondola").GondolaItem[] {
  return rows.flatMap((r) => {
    const i = images[r.sku_id];
    if (!i) return [];
    return [
      {
        key: `${r.outlet_id}-${r.sku_id}`,
        sku: r.sku_id,
        name: r.sku_name,
        src: i.src,
        cm: i.height_cm,
        aspect: i.aspect ?? i.w / i.h,
        kzt: r.amount_kzt,
        units: r.units,
        p: r.p_ok ?? null,
        scout: !!r.scout,
        outlet: r.outlet_id,
        type: r.outlet_type,
        risk: r.risk_kzt ?? null,
        why: r.reason,
      },
    ];
  });
}
