"use client";

/*
  Полка. Пачки в реальном масштабе (height_cm × --cm) стоят на доске; доска — фон сетки,
  поэтому и неполный последний ряд стоит на полке. Под каждой пачкой — ценник на кромке.

  Движение (только transform/opacity):
  - hover (только мышь): пачка −4 px, 160 мс ease-out; нажатие: scale .97.
  - «Достать» (клик / тап / Enter): десктоп — пачка выезжает к зрителю (FLIP от её места),
    на треть пути наклоняется на −8°, потом поворачивается оборотом: этикетка. Spring ≈450 мс.
    Возврат — 300 мс, быстрее входа. Полка за пачкой затемняется.
    Телефон — пачка приподнимается на месте, этикетка выезжает нижним листом.
  - drop: один раз при загрузке пачки «ставятся» на полку (падают на 24 px с отскоком, шаг 55 мс, ≤1,2 с).
  - Обмен: при первом попадании в экран мёртвая пачка уезжает влево с наклоном, новая заезжает справа,
    ценник перещёлкивается с красного на жёлтый. Кнопка повторяет.
  - prefers-reduced-motion: без 3D и сдвигов, этикетка — fade; обмен — сразу конечное состояние.
*/

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { PackLabel } from "./pack-label";
import type { PackImg, ShelfItem, TagKind } from "./items";

const CARD_W = 320;
const CARD_H = 432;
const PAD = 20;
const SPRING = { type: "spring", duration: 0.45, bounce: 0.14 } as const;
const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

type Geo = {
  mobile: boolean;
  left: number;
  top: number;
  dx: number;
  dy: number;
  s: number;
  fw: number;
  fh: number;
};

function measure(pack: HTMLElement, im: PackImg): Geo {
  const r = pack.getBoundingClientRect();
  const mobile = window.matchMedia("(max-width: 639px)").matches;
  const aspect = im.w / im.h;
  const fh = Math.min(CARD_H - 2 * PAD, (CARD_W - 2 * PAD) / aspect);
  const fw = fh * aspect;
  const sx = window.scrollX;
  const sy = window.scrollY;
  const vw = document.documentElement.clientWidth;
  const pcx = r.left + r.width / 2 + sx;
  const pcy = r.top + r.height / 2 + sy;
  const left = Math.max(sx + 12, Math.min(pcx - CARD_W / 2, sx + vw - CARD_W - 12));
  // Карточка встаёт над местом пачки: её низ на 24 px выше низа пачки, но не выше края экрана.
  const top = Math.max(sy + 12, r.bottom + sy - 24 - CARD_H);
  return {
    mobile,
    left,
    top,
    dx: pcx - (left + CARD_W / 2),
    dy: pcy - (top + CARD_H / 2),
    s: r.height / fh,
    fw,
    fh,
  };
}

function Tag({ kind, main, sub, className = "" }: { kind: TagKind; main: string; sub?: string; className?: string }) {
  return (
    <span className={`tag tag-${kind} ${className}`}>
      <b>{main}</b>
      {sub ? <small>{sub}</small> : null}
    </span>
  );
}

function Pack({
  img,
  i,
  dusty,
  sticker,
  state,
  eager,
  packRef,
  className = "",
}: {
  img: PackImg;
  i: number;
  dusty?: boolean;
  sticker?: string;
  state?: "hidden" | "lifted";
  eager?: boolean;
  packRef?: (el: HTMLSpanElement | null) => void;
  className?: string;
}) {
  return (
    <span
      ref={packRef}
      className={`pack ${className}`}
      data-dusty={dusty || undefined}
      data-state={state}
      style={{ "--h": img.height_cm, "--i": i } as CSSProperties}
    >
      <span className="pack-shadow" aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element -- статический экспорт, размеры заданы */}
      <img
        src={img.src}
        width={img.w}
        height={img.h}
        alt=""
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
      />
      <span
        className="pack-sheen"
        aria-hidden
        style={{ WebkitMaskImage: `url(${img.src})`, maskImage: `url(${img.src})` }}
      />
      {sticker ? (
        <span className="pack-sticker" aria-hidden>
          {sticker.replace(/\s₸$/, "")}
          <small>₸</small>
        </span>
      ) : null}
    </span>
  );
}

function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
}

function PullOut({
  item,
  img,
  geo,
  reduce,
  id,
  onClose,
}: {
  item: ShelfItem;
  img: PackImg;
  geo: Geo;
  reduce: boolean;
  id: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = `${id}-title`;

  // Фокус — в следующем кадре: сразу после вставки портала focus() заставлял браузер
  // синхронно пересчитать раскладку 3D-карточки (forced reflow ~100–190 мс при CPU 4×).
  useEffect(() => {
    const raf = requestAnimationFrame(() => ref.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(raf);
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !ref.current) return;
    const f = focusables(ref.current);
    if (f.length === 0) return;
    const first = f[0];
    const last = f[f.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === ref.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const label = <PackLabel data={item.label} titleId={titleId} onClose={onClose} />;
  const dialogProps = {
    ref,
    id,
    role: "dialog",
    "aria-modal": true,
    "aria-labelledby": titleId,
    tabIndex: -1,
    onKeyDown,
  } as const;

  const backdrop = (
    <motion.div
      key="backdrop"
      className="pull-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      transition={{ duration: 0.24, ease: EASE_OUT }}
      onClick={onClose}
      aria-hidden
    />
  );

  if (geo.mobile) {
    return (
      <>
        {backdrop}
        <motion.div
          key="sheet"
          {...dialogProps}
          className="pull-sheet"
          initial={reduce ? { opacity: 0 } : { y: "100%" }}
          animate={reduce ? { opacity: 1 } : { y: 0 }}
          exit={reduce ? { opacity: 0, transition: { duration: 0.15 } } : { y: "100%", transition: { duration: 0.26, ease: EASE_IN_OUT } }}
          transition={reduce ? { duration: 0.2 } : { duration: 0.42, ease: [0.32, 0.72, 0, 1] }}
        >
          {label}
        </motion.div>
      </>
    );
  }

  if (reduce) {
    return (
      <>
        {backdrop}
        <motion.div
          key="card"
          {...dialogProps}
          className="pull-card pull-card-flat"
          style={{ left: geo.left, top: geo.top }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
          transition={{ duration: 0.2 }}
        >
          <div className="pull-back">{label}</div>
        </motion.div>
      </>
    );
  }

  return (
    <>
      {backdrop}
      <motion.div
        key="card"
        {...dialogProps}
        className="pull-card"
        style={{ left: geo.left, top: geo.top, transformPerspective: 1600 }}
        initial={{ x: geo.dx, y: geo.dy, scale: geo.s, rotateY: 0 }}
        animate={{ x: 0, y: 0, scale: 1, rotateY: [0, -8, 180] }}
        exit={{
          x: geo.dx,
          y: geo.dy,
          scale: geo.s,
          rotateY: 0,
          transition: { duration: 0.3, ease: EASE_IN_OUT },
        }}
        transition={{ ...SPRING, rotateY: { duration: 0.46, times: [0, 0.3, 1], ease: [EASE_OUT, EASE_IN_OUT] } }}
      >
        <div className="pull-face pull-front" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.src} alt="" width={Math.round(geo.fw)} height={Math.round(geo.fh)} />
        </div>
        <div className="pull-face pull-back">{label}</div>
      </motion.div>
    </>
  );
}

export function Shelf({
  items,
  label,
  drop = false,
  eager = false,
  swapAuto = false,
  className = "",
}: {
  items: ShelfItem[];
  /** имя полки для скринридера */
  label: string;
  /** пачки «ставятся» на полку при загрузке (только hero на главной) */
  drop?: boolean;
  /** первые пачки — без lazy (hero) */
  eager?: boolean;
  /** обмен запускается сам, когда полка впервые видна наполовину */
  swapAuto?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion() ?? false;
  const [open, setOpen] = useState<number | null>(null);
  // active — чья карточка на экране (включая анимацию возврата); пачка на полке в это время пустое место
  const [active, setActive] = useState<{ i: number; geo: Geo } | null>(null);
  const packRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const slotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const shelfRef = useRef<HTMLUListElement>(null);
  const dialogId = useId();

  const hasSwap = items.some((it) => it.swapFrom);
  const [swapped, setSwapped] = useState(false);
  const [swapAnim, setSwapAnim] = useState(false);

  const runSwap = useCallback(() => {
    setSwapAnim(true);
    setSwapped(true);
  }, []);

  useEffect(() => {
    if (!hasSwap || !swapAuto || swapped) return;
    const el = shelfRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          runSwap();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasSwap, swapAuto, swapped, runSwap]);

  const imgOf = (it: ShelfItem) => (it.swapFrom && !swapped ? it.swapFrom.img : it.img);

  const openAt = (i: number) => {
    const el = packRefs.current[i];
    if (!el) return;
    const geo = measure(el, imgOf(items[i]));
    setActive({ i, geo });
    setOpen(i);
  };
  const close = useCallback(() => setOpen(null), []);

  useEffect(() => {
    if (open == null) return;
    const onResize = () => setOpen(null);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open]);

  const maxCm = Math.max(
    ...items.map((it) => Math.max(it.img.height_cm, it.swapFrom?.img.height_cm ?? 0)),
  );

  return (
    <>
      {hasSwap ? (
        <div className="mb-3 flex justify-end">
          <button
            type="button"
            className="swap-btn"
            onClick={() => {
              if (swapped) {
                setSwapAnim(false);
                setSwapped(false);
              } else runSwap();
            }}
          >
            {swapped ? "Вернуть как было" : "Заменить"}
          </button>
        </div>
      ) : null}
      <ul
        ref={shelfRef}
        aria-label={label}
        className={`shelf ${className}`}
        data-drop={drop || undefined}
        data-swapped={swapped || undefined}
        data-swap-anim={swapAnim || undefined}
        style={{ "--max-cm": maxCm } as CSSProperties}
      >
        {items.map((it, i) => {
          const isActive = active?.i === i;
          const mobile = active?.geo.mobile;
          const state = isActive ? (mobile ? "lifted" : "hidden") : undefined;
          const from = it.swapFrom;
          return (
            <li key={it.key} className="shelf-cell">
              <button
                ref={(el) => {
                  slotRefs.current[i] = el;
                }}
                type="button"
                className="slot"
                aria-haspopup="dialog"
                aria-expanded={open === i}
                aria-controls={open === i ? dialogId : undefined}
                aria-label={it.ariaLabel}
                onClick={() => (open === i ? close() : openAt(i))}
              >
                <span className="pack-spot">
                  {from && !swapped ? (
                    <Pack
                      img={from.img}
                      i={i}
                      dusty
                      sticker={from.sticker}
                      state={state}
                      packRef={(el) => {
                        packRefs.current[i] = el;
                      }}
                    />
                  ) : null}
                  {from && swapped && swapAnim ? (
                    <Pack img={from.img} i={i} dusty sticker={from.sticker} className="pack-out" />
                  ) : null}
                  {!from || swapped ? (
                    <Pack
                      img={it.img}
                      i={i}
                      dusty={it.dusty}
                      sticker={it.sticker}
                      state={state}
                      eager={eager && i < 8}
                      className={from && swapAnim ? "pack-in" : ""}
                      packRef={(el) => {
                        packRefs.current[i] = el;
                      }}
                    />
                  ) : null}
                </span>
                {from ? (
                  <span className="tag-flip" style={{ "--i": i } as CSSProperties}>
                    {!swapped || swapAnim ? <Tag {...from.tag} className="tag-was" /> : null}
                    {swapped ? <Tag {...it.tag} className="tag-now" /> : null}
                  </span>
                ) : (
                  <Tag {...it.tag} />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {active
        ? createPortal(
            <AnimatePresence
              onExitComplete={() => {
                const i = active.i;
                setActive(null);
                slotRefs.current[i]?.focus({ preventScroll: true });
              }}
            >
              {open != null ? (
                <PullOut
                  key="pull"
                  item={items[active.i]}
                  img={imgOf(items[active.i])}
                  geo={active.geo}
                  reduce={reduce}
                  id={dialogId}
                  onClose={close}
                />
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </>
  );
}
