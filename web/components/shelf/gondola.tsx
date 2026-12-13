"use client";

// Полка-стеллаж по эталону docs/prototype/shelf.html: перфорированная стенка, доска 16 px,
// серый ценникодержатель 38 px, высота пачки clamp(110, 70 + 6 × height_cm, 270), 3 фейсинга
// (2-й и 3-й темнее), проба — 1 фейсинг и белый пунктирный ценник. Ряды набираются по ширине.
// Клик / Enter — пачка поднимается и наклоняется, этикетка — фиксированная панель справа
// (на мобилке — снизу), фон затемнён; Esc и клик мимо закрывают.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";

export type GondolaItem = {
  key: string;
  sku: string;
  name: string;
  src: string;
  cm: number;
  aspect: number;
  kzt: number;
  units: number;
  p: number | null;
  scout: boolean;
  outlet: string;
  type: string;
  risk: number | null;
  why: string;
};

const fmt = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const packH = (cm: number) => Math.max(110, Math.min(270, 70 + 6 * cm));
/** на телефоне ряд 220 px: пачки уменьшаем, чтобы самая высокая (270) помещалась */
const MOBILE = 700;
const MOBILE_SCALE = 0.7;

function layout(items: GondolaItem[], W: number, scale: number): GondolaItem[][] {
  const rows: GondolaItem[][] = [[]];
  let used = 0;
  for (const it of items) {
    const face = it.scout ? 1 : 3;
    const w = face * packH(it.cm) * scale * it.aspect + (face - 1) * 2 + 14;
    if (used + w > W && rows[rows.length - 1].length) {
      rows.push([]);
      used = 0;
    }
    rows[rows.length - 1].push(it);
    used += w;
  }
  return rows;
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function Gondola({ items, label }: { items: GondolaItem[]; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // до замера — раскладка как в эталоне (ширина 1180)
  const [geo, setGeo] = useState({ W: 1180, scale: 1 });
  const [open, setOpen] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const openerRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useIsoLayoutEffect(() => {
    setMounted(true);
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const mobile = window.innerWidth <= MOBILE;
      const w = el.clientWidth;
      // на телефоне ряд листается вбок: набираем ряд на две ширины экрана
      setGeo(mobile ? { W: w * 2, scale: MOBILE_SCALE } : { W: w - 12, scale: 1 });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const close = useCallback(() => {
    setOpen(null);
    openerRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    const raf = requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: true }));
    return () => {
      document.removeEventListener("keydown", onKey);
      cancelAnimationFrame(raf);
    };
  }, [open, close]);

  const toggle = (key: string, el: HTMLElement) => {
    if (open === key) {
      close();
      return;
    }
    openerRef.current = el;
    setOpen(key);
  };

  const onPackKey = (e: KeyboardEvent<HTMLDivElement>, key: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle(key, e.currentTarget);
    }
  };

  const rows = layout(items, geo.W, geo.scale);
  const cur = items.find((it) => it.key === open) ?? null;

  return (
    <>
      <div ref={ref} className="gd" role="list" aria-label={label}>
        {rows.map((row, ri) => (
          // ключ с шириной: после перекладки ряд создаётся заново, и браузер не «доснапливает» старый scrollLeft
          <div key={`${geo.W}-${ri}`} className="gd-rowset">
            <div className="gd-row">
              {row.map((it) => {
                const face = it.scout ? 1 : 3;
                const H = Math.round(packH(it.cm) * geo.scale);
                const pct = it.p != null ? Math.round(it.p * 100) : null;
                const isOpen = open === it.key;
                return (
                  <div key={it.key} className="gd-group" data-open={isOpen || undefined} role="listitem">
                    <div
                      className="gd-facings"
                      tabIndex={0}
                      role="button"
                      aria-expanded={isOpen}
                      aria-haspopup="dialog"
                      aria-label={`${it.name}, ${it.outlet}: плюс ${fmt(it.kzt)} ₸ в месяц${it.scout ? ", проба" : ""}. Достать пачку`}
                      onClick={(e) => toggle(it.key, e.currentTarget)}
                      onKeyDown={(e) => onPackKey(e, it.key)}
                    >
                      {Array.from({ length: face }, (_, k) => (
                        // eslint-disable-next-line @next/next/no-img-element -- статический экспорт
                        <img
                          key={k}
                          src={it.src}
                          alt=""
                          style={{ height: H, width: Math.round(H * it.aspect) }}
                          width={Math.round(H * it.aspect)}
                          height={H}
                          loading={ri < 2 ? "eager" : "lazy"}
                          decoding="async"
                          draggable={false}
                        />
                      ))}
                    </div>
                    <div className={`gd-tag${it.scout ? " gd-scout" : ""}`} aria-hidden>
                      <b>+{fmt(it.kzt)} ₸</b>
                      <div className="gd-p">
                        <i style={{ width: `${pct ?? 0}%` }} />
                      </div>
                      <small>
                        {it.scout ? "проба" : pct != null ? `шанс ${pct}%` : "без оценки шанса"}, {it.outlet}
                      </small>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="gd-board" />
            <div className="gd-rail" />
          </div>
        ))}
      </div>

      {mounted
        ? createPortal(
            <>
              <div className="gd-shade" data-on={cur ? "" : undefined} onClick={close} aria-hidden />
              <div
                ref={panelRef}
                className="gd-label"
                data-on={cur ? "" : undefined}
                role="dialog"
                aria-modal={cur ? true : undefined}
                aria-hidden={cur ? undefined : true}
                aria-label={cur?.name}
                tabIndex={-1}
              >
                {cur ? (
                  <>
                    <h4>{cur.name}</h4>
                    <div className="gd-meta">
                      {cur.outlet}, {cur.type}
                    </div>
                    <div className="gd-k">+{fmt(cur.kzt)} ₸</div>
                    <div className="gd-meta">в месяц, {fmt(cur.units)} шт</div>
                    {cur.p != null ? (
                      <>
                        <div className="gd-p" style={{ marginTop: 8 }}>
                          <i style={{ width: `${Math.round(cur.p * 100)}%` }} />
                        </div>
                        <div className="gd-meta">шанс продать партию за 2 месяца — {Math.round(cur.p * 100)}%</div>
                      </>
                    ) : null}
                    {cur.risk != null ? <div className="gd-risk">Не уйдёт — заморозим {fmt(cur.risk)} ₸</div> : null}
                    <div className="gd-why">{cur.why}</div>
                  </>
                ) : null}
              </div>
            </>,
            document.body,
          )
        : null}
    </>
  );
}
