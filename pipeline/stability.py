"""Доп. пункт кейса: как меняются категории, если пересчитать их без последнего месяца.  python pipeline/stability.py → docs/metrics.json["stability"]"""
from pathlib import Path
import json
import sys
import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
from core import load, clean, pair_stats, Model  # noqa: E402
from run import DATA, ROOT, N_CAT  # noqa: E402


def categories(o, s, sh, val, hist_end):
    st = pair_stats(sh[sh.date <= hist_end], hist_end)
    M = Model(o, s, st, sh[sh.date <= hist_end]).fit_stage2(val, val.units_per_month.values)
    allp = pd.MultiIndex.from_product([o.outlet_id, s.sku_id], names=["outlet_id", "sku_id"]).to_frame(index=False)
    fa = M.features(allp)
    fa["pred"] = np.clip(np.expm1(M.predict_log(fa)), 0, None)
    obs = st[st.n_ship >= 2].set_index(["outlet_id", "sku_id"]).q
    fa["stocked"] = obs.reindex(pd.MultiIndex.from_frame(fa[["outlet_id", "sku_id"]])).notna().values
    fa["pot"] = obs.reindex(pd.MultiIndex.from_frame(fa[["outlet_id", "sku_id"]])).values
    fa["pot"] = fa.pot.fillna(fa.pred)
    fa["category"] = -1
    m = fa.cat0 != "KA"
    fa.loc[m, "category"] = fa[m].groupby("sku_id").pot.transform(lambda x: pd.qcut(x.rank(method="first"), N_CAT, labels=False))
    return fa.set_index(["outlet_id", "sku_id"])[["category", "stocked", "new"]]


d = load(DATA)
o, s, val = d["outlets"], d["skus"], d["val_pairs"]
sh, _ = clean(d["shipments"], s)
a = categories(o, s, sh, val, pd.Timestamp("2026-11-29"))
b = categories(o, s, sh, val, pd.Timestamp("2026-10-31"))
j = a.join(b, rsuffix="_old")
j = j[j.category >= 0]
j["moved"] = (j.category - j.category_old).abs()
j["why"] = np.select([j.stocked & ~j.stocked_old, j.new == 1], ["товар появился в точке в ноябре", "новая точка: мало истории"], "обычная пара")
res = {"changed_share": round(float((j.moved > 0).mean()), 3), "moved_2plus_share": round(float((j.moved >= 2).mean()), 3),
       "outlets_any_change_share": round(float(j.groupby(level="outlet_id").moved.max().gt(0).mean()), 3),
       "by_reason": {k: {"n": int(len(g)), "changed_share": round(float((g.moved > 0).mean()), 3)} for k, g in j.groupby("why")}}
p = ROOT / "docs" / "metrics.json"
m = json.loads(p.read_text(encoding="utf-8")); m["stability"] = res; p.write_text(json.dumps(m, ensure_ascii=False, indent=1), encoding="utf-8")
print(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
