"""metrix case — pipeline v0.

Один запуск: python pipeline/run.py
Выдаёт submission/ (categories.csv, forecast.csv, plan.csv) и web/public/data/*.json для сайта.
v0 = честное простое правило + поправка на перекос выбора. Дальше улучшаем модель, контракт JSON не меняется.
"""
from pathlib import Path
import json
import numpy as np
import pandas as pd
from scipy.stats import norm

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"                 # <- путь к данным задаётся ТОЛЬКО здесь
OUT = ROOT / "submission"
WEB = ROOT / "web" / "public" / "data"
HIST_END = pd.Timestamp("2026-11-29")
MAX_NEW = 15
SIGMA = 0.75                         # разброс ошибки прогноза в ln, оценён на val
SEED = 42
np.random.seed(SEED)

o = pd.read_csv(DATA / "outlets.csv")
s = pd.read_csv(DATA / "skus.csv")
reps = pd.read_csv(DATA / "reps.csv")
sh = pd.read_csv(DATA / "shipments.csv")
val = pd.read_csv(DATA / "val_pairs.csv")
test = pd.read_csv(DATA / "test_pairs.csv")
o["cat0"] = np.where(o.is_key_account == 1, "KA", o["type"])

# ---------- 1. Очистка ----------
# дубли строк; ошибки количества (x10, «1 штука») чиним по сумме в тенге — она в выгрузке верная
sh = sh.drop_duplicates().merge(s[["sku_id", "price_kzt", "min_pack"]], on="sku_id")
implied = sh.amount_kzt.abs() / (sh.price_kzt * 0.965)          # медианная скидка 3.5%
ratio = sh.units.abs() / implied
bad = (ratio > 1.6) | (ratio < 0.6)
fixed = np.maximum(1, np.round(implied / sh.min_pack)) * sh.min_pack * np.where(sh.units < 0, -1, 1)
sh["units_fixed"] = np.where(bad, fixed, sh.units)
sh["date"] = pd.to_datetime(sh.date)
print(f"очистка: дубли убраны, исправлено строк количества: {int(bad.sum())}")

pos = sh[sh.doc_type == "отгрузка"]
g = pos.groupby(["outlet_id", "sku_id"])
st = pd.DataFrame({"first": g.date.min(), "last": g.date.max(), "n_ship": g.size()})
st["units"] = sh.groupby(["outlet_id", "sku_id"]).units_fixed.sum().reindex(st.index).clip(lower=0)
mo = (HIST_END.year - st["first"].dt.year) * 12 + (HIST_END.month - st["first"].dt.month) + 1
st["q"] = st.units / mo.clip(lower=1)
st["gap_days"] = ((st["last"] - st["first"]).dt.days / (st.n_ship - 1).replace(0, np.nan))
st = st.reset_index()
st["lq"] = np.log1p(st.q)
stk = st[st.n_ship >= 2].merge(o[["outlet_id", "cat0"]], on="outlet_id")

# ---------- 2. Прогноз (v0: правило) ----------
te = stk.groupby(["sku_id", "cat0"]).lq.median().rename("te").reset_index()
te_s = stk.groupby("sku_id").lq.median().rename("te_s").reset_index()
stk = stk.merge(te, on=["sku_id", "cat0"])
stk["res"] = stk.lq - stk.te
o_res = stk.groupby("outlet_id").res.mean().rename("o_res").reset_index()   # «насколько точка сильнее своих»


def base(p):
    f = (p[["outlet_id", "sku_id"]].merge(o[["outlet_id", "cat0", "type", "opened_at", "rep_id"]], on="outlet_id")
         .merge(s[["sku_id", "group", "price_kzt", "weight_kg", "min_pack"]], on="sku_id")
         .merge(te, on=["sku_id", "cat0"], how="left").merge(te_s, on="sku_id", how="left")
         .merge(o_res, on="outlet_id", how="left"))
    f["raw"] = f.te.fillna(f.te_s) + 0.5 * f.o_res.fillna(0)
    return f


# поправка на перекос выбора: медианный сдвиг по группе и по типу точки, оценён на val
fv = base(val)
fv["r"] = np.log1p(val.set_index(["outlet_id", "sku_id"]).loc[list(zip(fv.outlet_id, fv.sku_id)), "units_per_month"].values) - fv.raw
b_grp = fv.groupby("group").r.median()
fv["r2"] = fv.r - fv.group.map(b_grp)
b_typ = fv.groupby("cat0").r2.median()


def predict(p):
    f = base(p)
    f["bias"] = f.group.map(b_grp).fillna(0) + f.cat0.map(b_typ).fillna(0)
    f["pred_log"] = f.raw + f.bias
    f["pred"] = np.expm1(f.pred_log).clip(lower=0)
    return f


def score(pred, y):
    y = np.asarray(y, float); p = np.clip(np.asarray(pred, float), 0, None)
    le = np.mean(np.abs(np.log1p(p) - np.log1p(y)))
    return {"x_err": round(float(np.exp(le)), 3), "wape": round(float(np.abs(p - y).sum() / y.sum()), 3)}


pv = predict(val)
yv = val.set_index(["outlet_id", "sku_id"]).loc[list(zip(pv.outlet_id, pv.sku_id)), "units_per_month"].values
print("val (in-sample для поправки):", score(pv.pred, yv))

# ---------- 3. Категории ----------
# категория = корзина потенциала товара в точке (стоящие пары — факт, остальные — прогноз), сети отдельно
allp = pd.MultiIndex.from_product([o.outlet_id, s.sku_id], names=["outlet_id", "sku_id"]).to_frame(index=False)
pa = predict(allp)
obs = st[st.n_ship >= 2].set_index(["outlet_id", "sku_id"]).q
pa["pot"] = obs.reindex(list(zip(pa.outlet_id, pa.sku_id))).values
pa["pot"] = pa.pot.fillna(pa.pred)
LABELS = ["A — лидеры", "B — сильные", "C — средние", "D — слабые", "E — не его точка"]
pa["category"] = "KA — сеть"
m = pa.cat0 != "KA"
pa.loc[m, "category"] = (pa[m].groupby("sku_id").pot
                         .transform(lambda x: pd.qcut(x.rank(method="first"), 5, labels=LABELS[::-1]).astype(str)))

# ---------- 4. План ----------
have = set(zip(st.outlet_id, st.sku_id)); vset = set(zip(val.outlet_id, val.sku_id))
cand = pa[[(a, b) not in have and (a, b) not in vset for a, b in zip(pa.outlet_id, pa.sku_id)]].copy()
# вероятность продать хотя бы одну min_pack за 2 месяца (логнормальная ошибка прогноза)
cand["p_ok"] = norm.cdf((np.log(cand.pred.clip(lower=1e-3)) - np.log(cand.min_pack / 2)) / SIGMA)
cand["ev_kzt"] = cand.p_ok * cand.pred * cand.price_kzt - (1 - cand.p_ok) * cand.min_pack * cand.price_kzt
new = (cand[cand.ev_kzt > 0].sort_values("ev_kzt", ascending=False).groupby("rep_id").head(MAX_NEW).copy())
new["action"] = "new"; new["units"] = new.pred
new["reason"] = [f"похожие точки ({c}) продают ~{u:.0f} шт/мес; шанс, что партия {mp} шт уйдёт за 2 мес — {p:.0%}"
                 for c, u, mp, p in zip(new.cat0, new.pred, new.min_pack, new.p_ok)]

cur = st[(st.n_ship >= 2) & (st.q > 0)].copy()
cur["action"] = "current"; cur["units"] = cur.q
cur["reason"] = "уже берут, держать на полке"
# без движения: молчит дольше, чем 3 своих ритма заказа (не меньше 8 недель), или одна отгрузка и тишина
since = (HIST_END - st["last"]).dt.days
rhythm = st.gap_days.fillna(30).clip(lower=14)
dead = st[((since > np.maximum(3 * rhythm, 56)) & (st.n_ship >= 2)) | ((st.n_ship == 1) & (since > 45))].copy()
dead["action"] = "do_not_sell"; dead["units"] = 0.0
dead["reason"] = [f"нет дозаказа {d} дн. при обычном ритме {r:.0f} дн." for d, r in zip(since[dead.index], rhythm[dead.index])]
cur = cur[~cur.set_index(["outlet_id", "sku_id"]).index.isin(dead.set_index(["outlet_id", "sku_id"]).index)]

plan = pd.concat([cur[["outlet_id", "sku_id", "action", "units", "reason"]],
                  new[["outlet_id", "sku_id", "action", "units", "reason"]],
                  dead[["outlet_id", "sku_id", "action", "units", "reason"]]])
plan = plan.merge(o[["outlet_id", "rep_id"]], on="outlet_id").merge(s[["sku_id", "price_kzt", "weight_kg"]], on="sku_id")
plan["units"] = plan.units.round(1)
plan["amount_kzt"] = (plan.units * plan.price_kzt).round()
plan["kg"] = (plan.units * plan.weight_kg).round(2)
plan = plan[["rep_id", "outlet_id", "sku_id", "action", "units", "amount_kzt", "kg", "reason"]]

# ---------- 5. Запись ----------
OUT.mkdir(exist_ok=True)
pa[["outlet_id", "sku_id", "category"]].to_csv(OUT / "categories.csv", index=False)
ft = predict(test)
fc = test.merge(ft[["outlet_id", "sku_id", "pred"]], on=["outlet_id", "sku_id"], how="left")
fc["units_per_month"] = fc.pred.fillna(0).round(2)
fc[["outlet_id", "sku_id", "units_per_month"]].to_csv(OUT / "forecast.csv", index=False)
plan.to_csv(OUT / "plan.csv", index=False)
assert len(fc) == len(test) and plan[plan.action == "new"].groupby("rep_id").size().max() <= MAX_NEW
print(plan.groupby("action").agg(rows=("units", "size"), kzt=("amount_kzt", "sum")))

# ---------- 6. JSON для сайта (контракт — docs/CONTRACT.md) ----------
WEB.mkdir(parents=True, exist_ok=True)
names = dict(zip(s.sku_id, s.name))
oi = o.set_index("outlet_id")


def rows(df):
    return [{"outlet_id": r.outlet_id, "outlet_type": oi.at[r.outlet_id, "type"], "district": oi.at[r.outlet_id, "district"],
             "sku_id": r.sku_id, "sku_name": names[r.sku_id], "units": float(r.units), "amount_kzt": float(r.amount_kzt),
             "kg": float(r.kg), "reason": r.reason} for r in df.itertuples()]


summary = []
for rp in reps.itertuples():
    p = plan[plan.rep_id == rp.rep_id]
    tot = lambda a: {k: float(p[p.action == a][k].sum()) for k in ["units", "amount_kzt", "kg"]}
    d = {"rep_id": rp.rep_id, "rep_name": rp.rep_name, "supervisor_id": rp.supervisor_id,
         "totals": {"current": tot("current"), "new": tot("new"), "do_not_sell_count": int((p.action == "do_not_sell").sum())},
         "new": rows(p[p.action == "new"].sort_values("amount_kzt", ascending=False)),
         "do_not_sell": rows(p[p.action == "do_not_sell"]),
         "current": rows(p[p.action == "current"].sort_values("amount_kzt", ascending=False))}
    (WEB / f"rep_{rp.rep_id}.json").write_text(json.dumps(d, ensure_ascii=False))
    summary.append({k: d[k] for k in ["rep_id", "rep_name", "supervisor_id", "totals"]})
(WEB / "reps.json").write_text(json.dumps(summary, ensure_ascii=False))
(WEB / "model_quality.json").write_text(json.dumps({
    "val": score(pv.pred, yv),
    "bias_by_group": {k: round(float(np.exp(-v)), 2) for k, v in b_grp.items()},
    "bias_by_type": {k: round(float(np.exp(-v)), 2) for k, v in b_typ.items()},
    "note": "bias_* = во сколько раз продажи там, где товар уже стоит, выше, чем после новой постановки"}, ensure_ascii=False))
print("готово:", sorted(p.name for p in OUT.iterdir()), "| json:", len(list(WEB.iterdir())))
