// Единые форматы для всего сайта: деньги «12 345 ₸», штуки «шт», вес «кг».
// Своё форматирование (а не toLocaleString), чтобы сервер и браузер давали одинаковую строку.

const NBSP = " ";

function groupInt(n: number): string {
  const sign = n < 0 ? "−" : "";
  const s = Math.round(Math.abs(n)).toString();
  return sign + s.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

/** 1234.5 → «1 235», 3.25 → «3,3» (одна цифра после запятой только для малых значений) */
export function fmtQty(n: number): string {
  if (Math.abs(n) < 10 && !Number.isInteger(n)) {
    return (Math.round(n * 10) / 10).toString().replace(".", ",");
  }
  return groupInt(n);
}

/** 12345 → «12 345 ₸» */
export function fmtKzt(n: number): string {
  return `${groupInt(n)}${NBSP}₸`;
}

/** 35 635 078 → «35,6 млн ₸» — для крупных итогов на карточках */
export function fmtKztShort(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${(n / 1e9).toFixed(1).replace(".", ",")}${NBSP}млрд${NBSP}₸`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(1).replace(".", ",")}${NBSP}млн${NBSP}₸`;
  if (abs >= 1e4) return `${groupInt(Math.round(n / 1e3))}${NBSP}тыс${NBSP}₸`;
  return fmtKzt(n);
}

export type KztUnit = "млрд" | "млн" | "тыс" | "";

/** Единица для крупной суммы — выбирается по итоговому значению (для count-up не прыгает). */
export function kztUnitFor(n: number): KztUnit {
  const a = Math.abs(n);
  if (a >= 1e9) return "млрд";
  if (a >= 1e6) return "млн";
  if (a >= 1e4) return "тыс";
  return "";
}

/** Сумма в заданной единице: (1 873 666, «млн») → «1,9 млн ₸» */
export function fmtKztShortIn(n: number, unit: KztUnit): string {
  if (unit === "млрд") return `${(n / 1e9).toFixed(1).replace(".", ",")}${NBSP}млрд${NBSP}₸`;
  if (unit === "млн") return `${(n / 1e6).toFixed(1).replace(".", ",")}${NBSP}млн${NBSP}₸`;
  if (unit === "тыс") return `${groupInt(Math.round(n / 1e3))}${NBSP}тыс${NBSP}₸`;
  return fmtKzt(n);
}

/** Склонение: plural(2, ["постановка", "постановки", "постановок"]) → «постановки» */
export function plural(n: number, forms: [string, string, string]): string {
  const a = Math.abs(Math.trunc(n)) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b === 1) return forms[0];
  if (b >= 2 && b <= 4) return forms[1];
  return forms[2];
}

/** «169 шт» */
export function fmtUnits(n: number): string {
  return `${fmtQty(n)}${NBSP}шт`;
}

/** 3.25 → «3,3 кг», 484.6 → «485 кг» */
export function fmtKg(n: number): string {
  return `${fmtQty(n)}${NBSP}кг`;
}

/** 0.823 → «82%» */
export function fmtPct(p: number): string {
  return `${Math.round(p * 100)}%`;
}

/** 3.2 → «×3,2» */
export function fmtTimes(x: number): string {
  return `×${x.toFixed(1).replace(".", ",")}`;
}
