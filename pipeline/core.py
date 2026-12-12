"""Ядро решения: очистка, признаки, модель. Используется run.py и evaluate.py."""
import numpy as np
import pandas as pd
import lightgbm as lgb

HIST_END = pd.Timestamp("2026-11-29")
SEED = 42
CAT_COLS = ["type", "district", "locality", "sku_id", "group"]

# Подписи «кто сюда ходит» — товары-маркеры аудитории точки
AUDIENCES = {
    "дети и школьники": ["S10", "S15", "S24"],
    "водители и молодёжь": ["S19", "S20", "S21", "S26"],
    "владельцы животных": ["S34", "S35", "S36", "S37", "S38", "S39", "S40"],
    "премиум-покупатели": ["S13", "S14", "S18"],
    "перекус и компании": ["S27", "S28", "S30", "S31", "S33"],
}


# ---------------------------------------------------------------- загрузка и очистка
def load(DATA):
    d = {k: pd.read_csv(DATA / f"{k}.csv") for k in ["outlets", "skus", "reps", "shipments", "val_pairs", "test_pairs"]}
    o = d["outlets"]
    o["cat0"] = np.where(o.is_key_account == 1, "KA", o["type"])
    o["new"] = o.opened_at.notna().astype(int)
    return d


def clean(sh, s):
    """Дубли строк + ошибки количества (x10, «1 шт», 0). Сумма в тенге в выгрузке верная — по ней и восстанавливаем."""
    n0 = len(sh)
    sh = sh.drop_duplicates().merge(s[["sku_id", "price_kzt", "min_pack"]], on="sku_id")
    implied = sh.amount_kzt.abs() / (sh.price_kzt * 0.965)  # медианная скидка 3.5%
    ratio = sh.units.abs() / implied
    bad = (ratio > 1.6) | (ratio < 0.6)
    fixed = np.maximum(1, np.round(implied / sh.min_pack)) * sh.min_pack * np.where(sh.units < 0, -1, 1)
    sh["units_raw"] = sh.units
    sh["units"] = np.where(bad, fixed, sh.units)
    sh["date"] = pd.to_datetime(sh.date)
    sh["m"] = sh.date.dt.to_period("M")
    log = {"rows": n0, "dups_removed": n0 - len(sh), "qty_fixed": int(bad.sum()), "returns": int((sh.doc_type == "возврат").sum())}
    return sh, log


def pair_stats(sh, hist_end=HIST_END):
    pos = sh[sh.doc_type == "отгрузка"]
    g = pos.groupby(["outlet_id", "sku_id"])
    st = pd.DataFrame({"first": g.date.min(), "last": g.date.max(), "n_ship": g.size()})
    st["units"] = sh.groupby(["outlet_id", "sku_id"]).units.sum().reindex(st.index).clip(lower=0)
    months = (hist_end.year - st["first"].dt.year) * 12 + (hist_end.month - st["first"].dt.month) + 1
    st["months"] = months.clip(lower=1)
    st["q"] = st.units / st.months
    st["gap_days"] = (st["last"] - st["first"]).dt.days / (st.n_ship - 1).replace(0, np.nan)
    st["since_days"] = (hist_end - st["last"]).dt.days
    st = st.reset_index()
    st["lq"] = np.log1p(st.q)
    return st


def seasonality(sh, s):
    """Индекс месяца к среднему году по товару — по стабильным парам (отгрузки ≥11 месяцев)."""
    net = sh.groupby(["outlet_id", "sku_id", "m"]).units.sum().unstack(fill_value=0).clip(lower=0)
    full = net[(net > 0).sum(1) >= 11]
    gs = full.groupby(level="sku_id").sum()
    idx = gs.div(gs.mean(1), axis=0)
    idx.columns = [c.month for c in idx.columns]
    return idx  # sku x month(1..12)


# ---------------------------------------------------------------- модель
class Model:
    """Stage 1: потенциал по 'стоящим' парам (~37k, ≥2 отгрузок). MF: скрытая аудитория точки по остаткам.
    Stage 2: на val_pairs учим поправку на перекос выбора (сколько продаст НОВАЯ постановка)."""

    def __init__(self, o, s, st, sh=None, k=3, lam=5.0):
        self.o, self.s, self.k, self.lam = o, s, k, lam
        self.stk_all = st
        stk = st[st.n_ship >= 2].merge(o[["outlet_id", "cat0", "type", "district", "locality", "area_m2", "checkouts",
                                          "is_key_account", "new"]], on="outlet_id").merge(s[["sku_id", "group", "price_kzt"]], on="sku_id")
        stk["te"] = stk.groupby(["sku_id", "cat0"]).lq.transform("median")
        stk["res"] = stk.lq - stk.te
        self.stk = stk
        self.te = stk.groupby(["sku_id", "cat0"]).lq.median().rename("te_type")
        self.te_d = stk.groupby(["sku_id", "district"]).lq.median().rename("te_dist")
        self.te_s = stk.groupby("sku_id").lq.median().rename("te_sku")
        self.o_res = stk.groupby("outlet_id").res.agg(["sum", "count"])
        self.og_res = stk.groupby(["outlet_id", "group"]).res.agg(["sum", "count"])
        self.op = st.groupby("outlet_id").agg(o_tot=("q", "sum"), o_nsku=("sku_id", "size"))
        gq = st.merge(s[["sku_id", "group"]]).pivot_table(index="outlet_id", columns="group", values="q", aggfunc="sum", fill_value=0)
        self.gshare = gq.div(gq.sum(1), axis=0).add_prefix("sh_")
        self._fit_mf()
        self._fit_stage1()
        if sh is not None:
            self.placements(sh)

    # --- MF по остаткам (только наблюдаемые клетки)
    def _fit_mf(self, iters=25):
        oids, sids = list(self.o.outlet_id), list(self.s.sku_id)
        self.oi = {k: i for i, k in enumerate(oids)}; self.si = {k: i for i, k in enumerate(sids)}
        I = self.stk.outlet_id.map(self.oi).values; J = self.stk.sku_id.map(self.si).values; R = self.stk.res.values
        rng = np.random.default_rng(SEED); k, lam = self.k, self.lam
        U = rng.normal(0, .1, (len(oids), k)); V = rng.normal(0, .1, (len(sids), k)); bu = np.zeros(len(oids))
        byo = [np.where(I == i)[0] for i in range(len(oids))]; bys = [np.where(J == j)[0] for j in range(len(sids))]
        for _ in range(iters):
            for i, idx in enumerate(byo):
                if len(idx) == 0:
                    continue
                Vi = np.c_[V[J[idx]], np.ones(len(idx))]
                x = np.linalg.solve(Vi.T @ Vi + lam * np.eye(k + 1), Vi.T @ R[idx]); U[i] = x[:k]; bu[i] = x[k]
            for j, idx in enumerate(bys):
                Ui = U[I[idx]]
                V[j] = np.linalg.solve(Ui.T @ Ui + lam * np.eye(k), Ui.T @ (R[idx] - bu[I[idx]]))
        self.U, self.V, self.bu = U, V, bu

    def mf(self, outlet_ids, sku_ids):
        i = np.array([self.oi[x] for x in outlet_ids]); j = np.array([self.si[x] for x in sku_ids])
        return np.einsum("ij,ij->i", self.U[i], self.V[j]) + self.bu[i]

    # --- Stage 1: потенциал среди стоящих пар (leave-one-out сила точки, чтобы не было утечки)
    def _s1_X(self, f):
        X = f[["type", "district", "locality", "area_m2", "checkouts", "is_key_account", "new", "sku_id", "group", "price_kzt", "o_loo", "og_loo"]].copy()
        for c in CAT_COLS:
            X[c] = pd.Categorical(X[c], categories=self.cats[c])
        return X

    def _fit_stage1(self):
        stk = self.stk
        self.cats = {c: sorted(set(self.o[c]) if c in self.o else set(self.s[c])) for c in CAT_COLS}
        gs, gn = stk.groupby("outlet_id").res.transform("sum"), stk.groupby("outlet_id").res.transform("count")
        stk["o_loo"] = (gs - stk.res) / (gn - 1).replace(0, np.nan)
        gg = stk.groupby(["outlet_id", "group"]).res
        stk["og_loo"] = (gg.transform("sum") - stk.res) / (gg.transform("count") - 1).replace(0, np.nan)
        self.m1 = lgb.LGBMRegressor(n_estimators=1500, learning_rate=0.03, num_leaves=63, min_child_samples=30, subsample=0.8,
                                    subsample_freq=1, colsample_bytree=0.8, objective="l2", verbose=-1, random_state=SEED, n_jobs=2,
                                    deterministic=True, force_row_wise=True)
        self.m1.fit(self._s1_X(stk), stk.lq.values)

    # --- признаки пары
    def features(self, p):
        f = p[["outlet_id", "sku_id"]].merge(self.s[["sku_id", "group", "price_kzt", "min_pack"]], on="sku_id", how="left")
        f = f.merge(self.o[["outlet_id", "type", "cat0", "district", "locality", "area_m2", "checkouts", "is_key_account", "new", "opened_at"]],
                    on="outlet_id", how="left")
        f["age_m"] = np.where(f.new == 1, (HIST_END - pd.to_datetime(f.opened_at)).dt.days / 30.4, 24)
        f = f.join(self.op, on="outlet_id").join(self.gshare, on="outlet_id")
        f = f.join(self.te, on=["sku_id", "cat0"]).join(self.te_d, on=["sku_id", "district"]).join(self.te_s, on="sku_id")
        r = self.o_res.reindex(f.outlet_id).values; f["o_res"] = r[:, 0] / r[:, 1]; f["o_loo"] = f.o_res
        rg = self.og_res.reindex(list(zip(f.outlet_id, f.group))).values; f["og_res"] = rg[:, 0] / rg[:, 1]; f["og_loo"] = f.og_res
        f["s1"] = self.m1.predict(self._s1_X(f))
        f["mf"] = self.mf(f.outlet_id, f.sku_id)
        f["base_rule"] = f.te_type.fillna(f.te_sku) + 0.5 * f.o_res.fillna(0)
        return f

    S2_COLS = ["group", "price_kzt", "min_pack", "type", "district", "locality", "area_m2", "checkouts", "is_key_account", "new", "age_m",
               "o_tot", "o_nsku", "sh_Импульс", "sh_Корма для животных", "sh_Напитки и энергетики", "sh_Снеки", "sh_Шоколад плиточный",
               "te_type", "te_dist", "te_sku", "o_res", "og_res", "s1", "mf", "base_rule", "sku_id"]
    PAR2 = dict(n_estimators=700, learning_rate=0.03, num_leaves=15, min_child_samples=20, subsample=0.8, subsample_freq=1,
                colsample_bytree=0.7, objective="l2", verbose=-1, n_jobs=2, deterministic=True, force_row_wise=True)
    W_PLACEMENTS = 0.2   # вес постановок внутри года (их выбирали ТП → перекос) относительно чистых val-пар
    W_RULE = 0.2         # доля простого правила в итоговом прогнозе

    def X2(self, f, src=0):
        X = f[self.S2_COLS].copy()
        for c in CAT_COLS:
            X[c] = pd.Categorical(X[c], categories=self.cats[c])
        X["src"] = src
        return X

    def placements(self, sh):
        """Естественные эксперименты: постановки ТП внутри года в старые точки, цель = средние отгрузки 2–4 месяца после первого завоза."""
        net = sh[sh.doc_type == "отгрузка"].groupby(["outlet_id", "sku_id", "m"]).units.sum().unstack(fill_value=0)
        cols = list(net.columns)
        st = self.stk_all
        fm = st.set_index(["outlet_id", "sku_id"])["first"].dt.to_period("M")
        oldo = set(self.o[self.o.new == 0].outlet_id); rows = []
        for (a, b), f_ in fm.items():
            i = cols.index(f_)
            if 2 <= i <= len(cols) - 4 and a in oldo:
                rows.append((a, b, float(net.loc[(a, b)].iloc[i + 1:i + 4].mean())))
        pl = pd.DataFrame(rows, columns=["outlet_id", "sku_id", "y"])
        self.Xp = self.X2(self.features(pl), src=1); self.yp = np.log1p(pl.y.values)
        return pl

    # --- простое правило: медиана типа × сила точки × поправка на перекос по группе и типу
    def fit_rule(self, f, ly):
        r = ly - f.base_rule.values
        self.bg = pd.Series(r).groupby(f.group.values).median()
        self.bt = pd.Series(r - f.group.map(self.bg).values).groupby(f.cat0.values).median()

    def rule_log(self, f):
        return f.base_rule.values + f.group.map(self.bg).fillna(0).values + f.cat0.map(self.bt).fillna(0).values

    def train_stage2(self, f, ly, seeds=(0, 1, 2)):
        X = pd.concat([self.X2(f), self.Xp]); yy = np.r_[ly, self.yp]
        w = np.r_[np.ones(len(f)), np.full(len(self.Xp), self.W_PLACEMENTS)]
        self.m2 = [lgb.LGBMRegressor(**self.PAR2, random_state=SEED + sd).fit(X, yy, sample_weight=w) for sd in seeds]
        self.fit_rule(f, ly)
        return self

    def fit_stage2(self, pairs, y, seeds=(0, 1, 2)):
        return self.train_stage2(self.features(pairs), np.log1p(y), seeds)

    def predict_log(self, f):
        X = self.X2(f)
        m = np.mean([mm.predict(X) for mm in self.m2], axis=0)
        return (1 - self.W_RULE) * m + self.W_RULE * self.rule_log(f)


def score(pred, y):
    y = np.asarray(y, float); p = np.clip(np.asarray(pred, float), 0, None)
    le = float(np.mean(np.abs(np.log1p(p) - np.log1p(y))))
    m = y > 0
    return {"x_err": round(float(np.exp(le)), 3), "mae_log": round(le, 4), "wape": round(float(np.abs(p - y).sum() / y.sum()), 3),
            "in30": round(float((np.abs(p[m] - y[m]) <= 0.3 * y[m]).mean()), 3), "pred_to_fact": round(float(p.sum() / y.sum()), 2)}
