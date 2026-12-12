import Link from "next/link";
import { fmtKzt, fmtPct, fmtUnits } from "@/components/shared/format";
import type { LabelData } from "./items";

/**
 * Оборот пачки — этикетка «как пищевая ценность»: жирные чёрные линейки, строки с цифрой справа.
 * Порядок строк: шанс → в месяц → не уйдёт (риск) → заморожено → что убираем → почему.
 */
export function PackLabel({
  data,
  titleId,
  onClose,
}: {
  data: LabelData;
  titleId: string;
  onClose: () => void;
}) {
  const d = data;
  return (
    <div className="pl">
      <h3 id={titleId} className="pl-title">
        {d.sku_name}
      </h3>
      {d.outlet ? (
        <p className="pl-meta">
          Точка {d.outlet.id}, {d.outlet.type}, район {d.outlet.district}
          {d.rep_name ? `, ТП ${d.rep_name}` : ""}
          {d.scout ? ". Проба" : ""}
        </p>
      ) : null}

      <div className="pl-rule" />

      {d.p_ok != null ? (
        <div className="pl-chance">
          <div className="pl-row pl-row-flat">
            <span>Шанс продать партию за 2 месяца</span>
            <b>{fmtPct(d.p_ok)}</b>
          </div>
          <div className="pl-bar" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(d.p_ok * 100)} aria-label="Шанс продать партию">
            <span style={{ transform: `scaleX(${Math.max(0, Math.min(1, d.p_ok))})` }} />
          </div>
        </div>
      ) : null}

      {d.plus_kzt != null ? (
        <div className="pl-row pl-row-big">
          <span>
            В месяц
            {d.units != null ? <span className="pl-sub">{fmtUnits(d.units)}</span> : null}
          </span>
          <b className="pl-money">+{fmtKzt(d.plus_kzt)}</b>
        </div>
      ) : null}

      {d.risk_kzt != null && d.risk_kzt > 0 ? (
        <div className="pl-row">
          <span>Не уйдёт — заморозим</span>
          <b>{fmtKzt(d.risk_kzt)}</b>
        </div>
      ) : null}

      {d.frozen_kzt != null ? (
        <div className="pl-row pl-row-big pl-stop">
          <span>Заморожено в точке</span>
          <b className="pl-money">−{fmtKzt(d.frozen_kzt)}</b>
        </div>
      ) : null}

      {d.removed ? (
        <div className="pl-row pl-removed">
          <span>
            Убираем {d.removed.sku_name}
            <span className="pl-sub">{d.removed.reason}</span>
          </span>
          <b className="pl-stop-ink">−{fmtKzt(d.removed.frozen_kzt)}</b>
        </div>
      ) : null}

      <div className="pl-rule pl-rule-thin" />

      {d.reason ? <p className="pl-why">{d.reason}</p> : null}

      <div className="pl-actions">
        <button type="button" onClick={onClose} className="pl-close">
          Вернуть на полку
        </button>
        {d.outlet ? (
          <Link href={`/outlet/${d.outlet.id}/`} className="pl-link">
            Паспорт точки {d.outlet.id}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
