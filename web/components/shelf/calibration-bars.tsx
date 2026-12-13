import type { CalibrationBin } from "@/lib/types";
import { fmtPct, fmtQty } from "@/components/shared/format";

/**
 * «Честный шанс»: по каждой корзине — пара столбиков «обещали» (жёлтый, как ценник) и «продали» (чёрный).
 * Жёлтый на белом слабо контрастен (1,43:1) — поэтому подпись значения на каждом столбике,
 * тонкий тёмный контур у жёлтого и таблица для скринридера.
 */
export function CalibrationBars({ bins, height = 168 }: { bins: CalibrationBin[]; height?: number }) {
  return (
    <figure className="calib">
      <div className="calib-legend" aria-hidden>
        <span>
          <i className="calib-sw calib-sw-promised" /> говорили
        </span>
        <span>
          <i className="calib-sw calib-sw-actual" /> продали на деле
        </span>
      </div>
      <div className="calib-plot" aria-hidden style={{ height: height + 22 }}>
        {bins.map((b) => (
          <div key={b.bin} className="calib-group">
            <div className="calib-bar-wrap">
              <span className="calib-val">{fmtPct(b.promised)}</span>
              <span className="calib-bar calib-bar-promised" style={{ height: Math.max(2, b.promised * height) }} />
            </div>
            <div className="calib-bar-wrap">
              <span className="calib-val">{fmtPct(b.actual)}</span>
              <span className="calib-bar calib-bar-actual" style={{ height: Math.max(2, b.actual * height) }} />
            </div>
          </div>
        ))}
      </div>
      <div className="calib-axis" aria-hidden>
        {bins.map((b) => (
          <div key={b.bin}>
            <div>{b.bin}</div>
            <div className="text-muted-foreground">{fmtQty(b.n)} постановок</div>
          </div>
        ))}
      </div>
      <div className="sr-only">
      <table>
        <caption>Обещанный шанс и доля проданных партий по корзинам шанса</caption>
        <thead>
          <tr>
            <th scope="col">Шанс</th>
            <th scope="col">Постановок</th>
            <th scope="col">Говорили</th>
            <th scope="col">Продали</th>
          </tr>
        </thead>
        <tbody>
          {bins.map((b) => (
            <tr key={b.bin}>
              <th scope="row">{b.bin}</th>
              <td>{b.n}</td>
              <td>{fmtPct(b.promised)}</td>
              <td>{fmtPct(b.actual)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </figure>
  );
}
