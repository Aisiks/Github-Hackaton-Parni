"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { fmtKztShortIn, kztUnitFor } from "./format";

declare global {
  interface Window {
    __polkaHydrated?: boolean;
  }
}

/** Отмечает, что первая гидрация прошла: дальше CountUp на клиентских переходах анимирует сразу. */
export function HydrationMark() {
  useEffect(() => {
    window.__polkaHydrated = true;
  }, []);
  return null;
}

/**
 * Единственная анимация сайта: count-up главной суммы, ≤600 мс.
 * Сервер рендерит итоговое значение (видно без JS). С JS число скрыто до гидрации
 * (см. data-countup в globals.css), чтобы не было скачка «итог → 0 → итог».
 * prefers-reduced-motion или поздняя гидрация (>1,2 с) — без анимации.
 */
export function CountUp({
  value,
  prefix = "",
  duration = 600,
  className,
}: {
  value: number;
  prefix?: string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const unit = kztUnitFor(value);
  const finalText = `${prefix}${fmtKztShortIn(value, unit)}`;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lateFirstLoad = !window.__polkaHydrated && performance.now() > 1200;
    if (reduce || lateFirstLoad) {
      el.dataset.countup = "done";
      return;
    }
    el.dataset.countup = "run";
    el.textContent = `${prefix}${fmtKztShortIn(0, unit)}`;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      // метка rAF бывает раньше t0 → без max(0) мелькает «−0,0»
      const k = Math.max(0, Math.min(1, (t - t0) / duration));
      const eased = 1 - (1 - k) ** 3;
      el.textContent = `${prefix}${fmtKztShortIn(value * eased, unit)}`;
      if (k < 1) raf = requestAnimationFrame(tick);
      else el.dataset.countup = "done";
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.textContent = finalText;
      el.dataset.countup = "done";
    };
  }, [value, unit, prefix, duration, finalText]);

  return (
    <span ref={ref} data-countup="pending" className={className}>
      {finalText}
    </span>
  );
}
