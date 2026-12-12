"""Честная оценка для method.md и экрана «Где модель ошибается».  python pipeline/evaluate.py  →  docs/metrics.json
Всё на val_pairs кросс-валидацией по ТОЧКАМ (в тесте почти все точки другие)."""
from pathlib import Path
import json
import sys
import numpy as np
import pandas as pd
import lightgbm as lgb
from sklearn.model_selection import GroupKFold

sys.path.insert(0, str(Path(__file__).resolve().parent))
from core import load, clean, pair_stats, Model, score, SEED, HIST_END  # noqa: E402
from run import DATA, ROOT  # noqa: E402

d = load(DATA)
o, s, val = d["outlets"], d["skus"], d["val_pairs"]
sh, _ = clean(d["shipments"], s)
st = pair_stats(sh)
M = Model(o, s, st, sh)
fv = M.features(val)
y = val.units_per_month.values
ly = np.log1p(y)

# ---------- 1. Стартовое решение (как в starter.ipynb)
raw = d["shipments"].drop_duplicates(["doc_id", "sku_id", "units", "doc_type"])
sales = raw[(raw.doc_type == "отгрузка") & (raw.units > 0)]
g = sales.groupby(["outlet_id", "sku_id"]); b = pd.DataFrame({"first": g.date.min(), "n": g.size()})
b["u"] = raw.groupby(["outlet_id", "sku_id"]).units.sum().reindex(b.index).clip(lower=0)
f0 = pd.to_datetime(b["first"]); mo = (HIST_END.year - f0.dt.year) * 12 + (HIST_END.month - f0.dt.month) + 1
b["q"] = b.u / mo.clip(lower=1); b = b.reset_index(); b = b[b.n >= 2].merge(o[["outlet_id", "cat0"]])
rate = b.groupby(["sku_id", "cat0"]).q.median(); skm = b.groupby("sku_id").q.median()
p_base = np.array([rate.get((sk, c), skm.get(sk, 0)) for sk, c in zip(fv.sku_id, fv.cat0)])

# ---------- 2. Простое правило: медиана типа точки × сила точки × поправка на перекос по группе и типу (CV)
groups = fv.outlet_id.values
p_rule = np.zeros(len(fv)); oof = np.zeros(len(fv))
for tr, te in GroupKFold(5).split(fv, ly, groups):
    M.train_stage2(fv.iloc[tr], ly[tr])
    p_rule[te] = np.expm1(M.rule_log(fv.iloc[te]))
    oof[te] = M.predict_log(fv.iloc[te])
p_model = np.clip(np.expm1(oof), 0, None)
sigma = float(np.std(oof - ly))

res = {"overall": {"starter": score(p_base, y), "simple_rule": score(p_rule, y), "model": score(p_model, y)}, "sigma_log": round(sigma, 3)}
# калибровка «шанса продать партию за 2 месяца» (out-of-fold): что обещаем vs что было
from scipy.stats import norm  # noqa: E402
from run import SIGMA  # noqa: E402
p_ok = norm.cdf((np.log(np.clip(p_model, 1e-3, None)) - np.log(fv.min_pack.values / 2)) / SIGMA)
ok = y * 2 >= fv.min_pack.values
res["p_ok_calibration"] = [{"bin": f"{lo:.0%}–{min(hi, 1):.0%}", "n": int(m.sum()), "promised": round(float(p_ok[m].mean()), 3),
                            "actual": round(float(ok[m].mean()), 3)}
                           for lo, hi in [(0, .25), (.25, .5), (.5, .75), (.75, .9), (.9, 1.01)] for m in [(p_ok >= lo) & (p_ok < hi)]]
res["val_dead_share"] = round(float(1 - ok.mean()), 3)
res["trap_precision_val"] = {"p_ok<0.10": {"n": int((p_ok < .1).sum()), "precision": round(float((~ok)[p_ok < .1].mean()), 3)}}
v = fv[["outlet_id", "sku_id", "group", "type", "cat0", "new", "district", "min_pack"]].copy()
v["y"], v["base"], v["rule"], v["model"] = y, p_base, p_rule, p_model
for key in ["group", "type", "new"]:
    res[f"by_{key}"] = {str(k): {"n": int(len(gg)), "starter": score(gg.base, gg.y)["x_err"], "simple_rule": score(gg.rule, gg.y)["x_err"],
                                 "model": score(gg.model, gg.y)["x_err"], "model_pred_to_fact": score(gg.model, gg.y)["pred_to_fact"]}
                        for k, gg in v.groupby(key)}

# ---------- 3. Перекос выбора: продажи там, где стоит, vs после новой постановки (по группам и типам)
r = ly - fv.base_rule.values
bias_g = pd.Series(r).groupby(fv.group.values).median()
bias_t = pd.Series(r - fv.group.map(bias_g).values).groupby(fv.cat0.values).median()
res["bias_by_group"] = {k: round(float(np.exp(-x)), 2) for k, x in bias_g.items()}
res["bias_by_type"] = {k: round(float(np.exp(-x)), 2) for k, x in bias_t.items()}

# ---------- 4. «Похожие точки» по профилю закупок (kNN) против простого типа точки — где похожесть работает
P = st[st.n_ship >= 1].pivot_table(index="outlet_id", columns="sku_id", values="lq", fill_value=0).reindex(o.outlet_id, fill_value=0)
Pn = P.values / (np.linalg.norm(P.values, axis=1, keepdims=True) + 1e-9); S = Pn @ Pn.T; np.fill_diagonal(S, 0)
Q = st[st.n_ship >= 2].pivot_table(index="outlet_id", columns="sku_id", values="lq").reindex(o.outlet_id).values
oi = {k: i for i, k in enumerate(P.index)}; si = {k: i for i, k in enumerate(P.columns)}
knn = []
for a, bb in zip(fv.outlet_id, fv.sku_id):
    i, j = oi[a], si[bb]; col = Q[:, j]; mm = ~np.isnan(col); mm[i] = False
    top = np.argsort(-S[i, mm])[:30]; w = np.clip(S[i, mm][top], 1e-6, None); knn.append(np.sum(w * col[mm][top]) / w.sum())
v["knn"] = np.array(knn); v["type_med"] = fv.te_type.fillna(fv.te_sku).values
res["similarity_works"] = {}
for k, gg in v.groupby("group"):
    sh_ = np.median(np.log1p(gg.y) - gg.knn); sh2 = np.median(np.log1p(gg.y) - gg.type_med)
    res["similarity_works"][k] = {"knn_similar_outlets": score(np.expm1(gg.knn + sh_), gg.y)["x_err"],
                                  "same_type_median": score(np.expm1(gg.type_med + sh2), gg.y)["x_err"]}

# ---------- 5. Число категорий: прокси S2 — прогноз пары медианой потенциала её категории
allp = pd.MultiIndex.from_product([o.outlet_id, s.sku_id], names=["outlet_id", "sku_id"]).to_frame(index=False)
fa = M.features(allp); M.fit_stage2(val, y); fa["pred"] = np.clip(np.expm1(M.predict_log(fa)), 0, None)
# честно: val-пары категоризируем их out-of-fold прогнозом (иначе модель «помнит» их ответ)
vi_ = pd.MultiIndex.from_frame(fv[["outlet_id", "sku_id"]]); fi_ = pd.MultiIndex.from_frame(fa[["outlet_id", "sku_id"]])
fa.loc[fi_.isin(vi_), "pred"] = pd.Series(p_model, index=vi_).reindex(fi_[fi_.isin(vi_)]).values
obs = st[st.n_ship >= 2].set_index(["outlet_id", "sku_id"]).q
fa["pot"] = obs.reindex(pd.MultiIndex.from_frame(fa[["outlet_id", "sku_id"]])).values
fa["pot"] = fa.pot.fillna(fa.pred)
vk = v.merge(fa[["outlet_id", "sku_id"]].assign(i=np.arange(len(fa))), on=["outlet_id", "sku_id"])
res["n_categories"] = {}
for n in [3, 4, 5, 6]:
    cat = pd.Series("KA", index=fa.index); mm = fa.cat0 != "KA"
    cat[mm] = fa[mm].groupby("sku_id").pot.transform(lambda x: pd.qcut(x.rank(method="first"), n, labels=False).astype(str))
    med = fa.assign(c=cat).groupby(["sku_id", "c"]).pot.transform("median")
    res["n_categories"][n] = score(med.values[vk.i.values], vk.y.values)["x_err"]
res["n_categories"]["type_only_starter"] = score(p_base, y)["x_err"]

# ---------- 6. Три самых больших промаха
v["err"] = np.abs(np.log1p(v.model) - np.log1p(v.y))
miss = v.sort_values("err", ascending=False).head(3).merge(s[["sku_id", "name"]], on="sku_id")
res["top_misses"] = [{"outlet_id": r.outlet_id, "sku": r.name, "type": r.type, "district": r.district, "fact": float(r.y),
                      "forecast": round(float(r.model), 1), "x_off": round(float(np.exp(r.err)), 1)} for r in miss.itertuples()]

# ---------- 7. «Сюда не продавать»: бэктест правила на срезе 31.08 — сколько помеченных пар потом всё-таки заказывали
cut = pd.Timestamp("2026-08-31")
old = pair_stats(sh[sh.date <= cut], cut).merge(s[["sku_id", "min_pack"]])
post = sh[(sh.date > cut) & (sh.doc_type == "отгрузка")].groupby(["outlet_id", "sku_id"]).units.sum()
old["after"] = post.reindex(pd.MultiIndex.from_frame(old[["outlet_id", "sku_id"]])).fillna(0).values
old["ok"] = old.after / 3 * 2 >= old.min_pack  # потом продавал ≥1 пачки за 2 месяца = правило ошиблось
rules = {"starter: >10 недель без отгрузки": (old.n_ship >= 2) & (old.since_days > 70),
         "наше: одна отгрузка и >60 дн. тишины": (old.n_ship == 1) & (old.since_days > 60),
         "наше: стоит ≥4 мес, темп <0.5 пачки за 2 мес": (old.n_ship >= 2) & (old.months >= 4) & (old.q * 2 < 0.5 * old.min_pack),
         "контроль: темп ≥1 пачки за 2 мес": (old.n_ship >= 2) & (old.months >= 4) & (old.q * 2 >= old.min_pack)}
res["do_not_sell_backtest"] = {"cutoff": "2026-08-31", "window": "сен–ноя 2026",
                               "rules": {k: {"flagged": int(m.sum()), "wrongly_flagged_share": round(float(old[m].ok.mean()), 3),
                                             "never_reordered_share": round(float((old[m].after == 0).mean()), 3)} for k, m in rules.items()}}

# ---------- 8. Естественные эксперименты: постановки внутри года и их «смерть»
net = sh[sh.doc_type == "отгрузка"].groupby(["outlet_id", "sku_id", "m"]).units.sum().unstack(fill_value=0)
cols = list(net.columns); fm = st.set_index(["outlet_id", "sku_id"])["first"].dt.to_period("M")
oldo = set(o[o.new == 0].outlet_id); rows = []
for (a, bb), f_ in fm.items():
    i = cols.index(f_)
    if 2 <= i <= len(cols) - 3 and a in oldo:
        rows.append((a, bb, net.loc[(a, bb)].iloc[i + 1:i + 3].sum()))
pl = pd.DataFrame(rows, columns=["outlet_id", "sku_id", "u2"])
fp = M.features(pl[["outlet_id", "sku_id"]]); pl["pred"] = np.clip(np.expm1(M.predict_log(fp)), 0, None)
pl = pl.merge(s[["sku_id", "min_pack"]]); pl["dead"] = pl.u2 < pl.min_pack
pl["packs"] = 2 * pl.pred / pl.min_pack
bins = pd.cut(pl.packs, [0, 0.5, 1, 2, 4, 1e9], labels=["<0.5", "0.5-1", "1-2", "2-4", ">4"])
res["placements"] = {"n": int(len(pl)), "dead_share": round(float(pl.dead.mean()), 3),
                     "dead_by_expected_packs": {str(k): round(float(x), 2) for k, x in pl.groupby(bins, observed=True).dead.mean().items()}}

(ROOT / "docs" / "metrics.json").write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
print(json.dumps(res, ensure_ascii=False, indent=1))
