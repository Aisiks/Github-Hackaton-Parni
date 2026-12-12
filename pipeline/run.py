"""metrix case — решение команды. Один запуск:  python pipeline/run.py
Выдаёт submission/ (categories.csv, forecast.csv, plan.csv) и web/public/data/*.json для сайта.
"""
from pathlib import Path
import json
import sys
import numpy as np
import pandas as pd
from scipy.stats import norm

sys.path.insert(0, str(Path(__file__).resolve().parent))
from core import load, clean, pair_stats, seasonality, Model, score, AUDIENCES, HIST_END, SEED  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"          # <- путь к данным задаётся ТОЛЬКО здесь
OUT = ROOT / "submission"
WEB = ROOT / "web" / "public" / "data"
MAX_NEW = 15
N_SCOUT = 2                   # слоты-разведка из 15
SIGMA = 0.65                  # разброс ошибки прогноза в ln (оценён кросс-валидацией на val)
MAX_PER_OUTLET = 4            # не больше 4 новых товаров в одну точку за визит
PLURAL = {"сеть": "Сети", "супермаркет": "Супермаркеты", "продуктовый": "Продуктовые", "магазин у дома": "Магазины у дома",
          "киоск": "Киоски", "АЗС": "АЗС", "кафе": "Кафе"}
N_CAT = 6                     # категорий на товар (+ сети отдельно); 6 лучше 5 по прокси S2 (см. metrics.json)
np.random.seed(SEED)


def main():
    d = load(DATA)
    o, s, reps, val, test = d["outlets"], d["skus"], d["reps"], d["val_pairs"], d["test_pairs"]
    sh, clog = clean(d["shipments"], s)
    print("очистка:", clog)
    st = pair_stats(sh)
    seas = seasonality(sh, s)

    # ---------------- модель
    M = Model(o, s, st, sh).fit_stage2(val, val.units_per_month.values)
    allp = pd.MultiIndex.from_product([o.outlet_id, s.sku_id], names=["outlet_id", "sku_id"]).to_frame(index=False)
    fa = M.features(allp)
    fa["pred"] = np.clip(np.expm1(M.predict_log(fa)), 0, None)

    # ---------------- forecast.csv
    fc = test.merge(fa[["outlet_id", "sku_id", "pred"]], on=["outlet_id", "sku_id"], how="left")
    fc["units_per_month"] = fc.pred.fillna(0).round(3)

    # ---------------- категории: корзины потенциала товара (стоит — факт, нет — прогноз), сети отдельно
    obs = st[st.n_ship >= 2].set_index(["outlet_id", "sku_id"]).q
    fa["pot"] = obs.reindex(pd.MultiIndex.from_frame(fa[["outlet_id", "sku_id"]])).values
    fa["pot_src"] = np.where(np.isnan(fa.pot), "прогноз", "факт")
    # для val-пар потенциал известен (ответ дан организаторами) — используем его, это разрешено правилами
    vy = val.set_index(["outlet_id", "sku_id"]).units_per_month
    fa["pot"] = fa.pot.fillna(pd.Series(vy.reindex(pd.MultiIndex.from_frame(fa[["outlet_id", "sku_id"]])).values, index=fa.index))
    fa["pot"] = fa.pot.fillna(fa.pred)
    letters = list("ABCDEF")[:N_CAT]
    fa["category"] = "KA"
    m = fa.cat0 != "KA"
    fa.loc[m, "category"] = (fa[m].groupby("sku_id").pot
                             .transform(lambda x: pd.qcut(x.rank(method="first"), N_CAT, labels=letters[::-1]).astype(str)))

    # профиль «кто сюда ходит»: точка берёт товары-маркеры аудитории в ≥1.5 раза больше типичной точки своего типа (только по факту продаж)
    res = M.stk[["outlet_id", "sku_id", "res"]]
    prof = pd.DataFrame({"outlet_id": o.outlet_id})
    for name, skus_ in AUDIENCES.items():
        r_ = res[res.sku_id.isin(skus_)].groupby("outlet_id").res.agg(["mean", "count"])
        prof[name] = prof.outlet_id.map(r_["mean"].where(r_["count"] >= min(2, len(skus_))))
    prof["tags"] = [[k for k in AUDIENCES if pd.notna(r[k]) and r[k] > np.log(1.5)] for _, r in prof.iterrows()]

    # ---------------- план
    sk = s.set_index("sku_id")
    have = set(zip(st.outlet_id, st.sku_id)); vset = set(zip(val.outlet_id, val.sku_id))
    cand = fa[[(a, b) not in have and (a, b) not in vset for a, b in zip(fa.outlet_id, fa.sku_id)]].copy()
    cand = cand.merge(o[["outlet_id", "rep_id"]], on="outlet_id")
    cand["p_ok"] = norm.cdf((np.log(cand.pred.clip(lower=1e-3)) - np.log(cand.min_pack / 2)) / SIGMA).clip(0, 0.99)  # 100% не бывает
    cand["risk_kzt"] = (cand.min_pack * cand.price_kzt).round()
    cand["ev_kzt"] = cand.p_ok * cand.pred * cand.price_kzt - (1 - cand.p_ok) * cand.risk_kzt
    cand["scout"] = False
    new_parts = []
    for rep, g in cand.groupby("rep_id"):
        g = g.sort_values("ev_kzt", ascending=False)
        gg = g[g.ev_kzt > 0]
        main_ = gg[gg.groupby("outlet_id").cumcount() < MAX_PER_OUTLET].head(MAX_NEW - N_SCOUT)
        full_outlets = main_.outlet_id.value_counts()[lambda x: x >= MAX_PER_OUTLET].index
        # разведка: положительный ожидаемый результат, но модель не уверена (шанс 55–80%) — проверяем новый сегмент
        rest = g[(~g.index.isin(main_.index)) & (g.ev_kzt > 0) & g.p_ok.between(0.55, 0.8)]
        rest = rest[~rest.sku_id.isin(main_.sku_id) & ~rest.outlet_id.isin(full_outlets)].drop_duplicates("sku_id").head(N_SCOUT).copy()
        rest["scout"] = True
        new_parts += [main_, rest]
    new = pd.concat(new_parts)
    new["action"] = "new"; new["units"] = new.pred
    new["reason"] = [
        (f"Разведка: здесь модель не уверена. Привезти {mp} шт; нет дозаказа за 3 недели — забрать"
         if sc else f"~{u:.0f} шт/мес — так берут похожие {PLURAL.get(t, t).lower() if t != 'АЗС' else t} после постановки; партия {mp} шт уйдёт за ~{max(1, round(mp / max(u, 0.1) * 30)):.0f} дн.")
        for t, u, mp, p, sc in zip(new.type, new.pred, new.min_pack, new.p_ok, new.scout)]

    # текущие: ожидание на следующий месяц (декабрь) = средний темп × сезонный индекс декабря
    stc = st[st.n_ship >= 2].copy()
    stc["dec"] = stc.sku_id.map(seas[12])
    rhythm = stc.gap_days.fillna(30).clip(lower=14)
    stc = stc.merge(s[["sku_id", "min_pack", "price_kzt"]], on="sku_id")
    # Тишина ≠ смерть: бэктест на срезе 31.08 — у правила «10 недель без отгрузки» 57% помеченных потом продали >1 пачки.
    # Жюри проверяет ТОЧНОСТЬ списка (доля, которая реально не продала бы мин. партию за 2 мес) → порог под точность:
    # темп < 0.5 пачки за 2 мес, стоит ≥4 мес → 94% (бэктест); 0.75 пачки дал бы только 82%.
    dead_mask = ((stc.months >= 4) & (stc.q * 2 < 0.5 * stc.min_pack)).values
    cur = stc[~dead_mask & (stc.q > 0)].copy()
    cur["action"] = "current"; cur["units"] = cur.q * cur.dec
    cur["reason"] = [f"берёт ~{q:.0f} шт/мес, заказ раз в {r:.0f} дн." for q, r in zip(cur.q, rhythm.values[~dead_mask & (stc.q > 0).values])]

    # сюда не продавать (1): медленный товар — пачка лежит дольше 2,5 месяцев, деньги магазина заморожены
    dead1 = stc[dead_mask].copy()
    dead1["reason"] = [f"Не продаётся: ~{q:.1f} шт/мес, пачка {mp} шт лежит ~{mp / max(q, 0.01):.0f} мес"
                       for q, mp in zip(dead1.q, dead1.min_pack)]
    dead1["frozen_kzt"] = dead1.min_pack * dead1.price_kzt
    # (2) без движения: завезли один раз, 60+ дней тишины → 99% так и не продали партию за 2 мес (бэктест)
    one = st[(st.n_ship == 1) & (st.since_days > 60)].copy()
    one = one.merge(s[["sku_id", "min_pack", "price_kzt"]], on="sku_id")
    one["reason"] = [f"Без движения: завезли один раз {dd} дн. назад, дозаказа не было" for dd in one.since_days]
    one["frozen_kzt"] = one.min_pack * one.price_kzt
    # (3) не ставить: товар «хорошо идёт в таких же точках», но у этой точки шанс продать партию < 10% (на val точность 93%)
    trap = cand[(cand.p_ok < 0.10) & (np.expm1(cand.te_type) * 0.6 > cand.min_pack / 2)].copy()
    trap["reason"] = [f"Не ставить: {PLURAL.get(t, t).lower() if t != 'АЗС' else t} обычно берут ~{np.expm1(te):.0f} шт, а эта точка — ~{u:.1f} шт/мес; партия {mp} шт пролежит {mp / max(u, 0.1):.0f}+ мес"
                      for t, te, u, mp in zip(trap.type, trap.te_type, trap.pred, trap.min_pack)]
    trap["frozen_kzt"] = trap.risk_kzt
    cols_ = ["outlet_id", "sku_id", "reason", "frozen_kzt"]
    dns = pd.concat([dead1[cols_], one[cols_], trap.sort_values("te_type", ascending=False).groupby("rep_id").head(10)[cols_]])
    dns = dns.drop_duplicates(["outlet_id", "sku_id"]); dns["action"] = "do_not_sell"; dns["units"] = 0.0

    frozen = dns.set_index(["outlet_id", "sku_id"]).frozen_kzt
    plan = pd.concat([cur[["outlet_id", "sku_id", "action", "units", "reason"]],
                      new[["outlet_id", "sku_id", "action", "units", "reason"]], dns.drop(columns="frozen_kzt")])
    plan = plan.merge(o[["outlet_id", "rep_id"]], on="outlet_id").merge(s[["sku_id", "price_kzt", "weight_kg"]], on="sku_id")
    plan["units"] = plan.units.round(1)
    plan["amount_kzt"] = (plan.units * plan.price_kzt).round()
    plan["kg"] = (plan.units * plan.weight_kg).round(4)  # точное равенство kg = units × вес
    plan = plan[["rep_id", "outlet_id", "sku_id", "action", "units", "amount_kzt", "kg", "reason"]]

    # ---------------- запись ответа
    OUT.mkdir(exist_ok=True)
    fa[["outlet_id", "sku_id", "category"]].to_csv(OUT / "categories.csv", index=False)
    fc[["outlet_id", "sku_id", "units_per_month"]].to_csv(OUT / "forecast.csv", index=False)
    plan.to_csv(OUT / "plan.csv", index=False)
    nn = plan[plan.action == "new"]
    assert len(fc) == len(test) and fc.units_per_month.ge(0).all()
    assert nn.groupby("rep_id").size().max() <= MAX_NEW
    assert not any((a, b) in have or (a, b) in vset for a, b in zip(nn.outlet_id, nn.sku_id))
    assert (nn.merge(o[["outlet_id", "rep_id"]], on="outlet_id", suffixes=("", "_o")).eval("rep_id == rep_id_o")).all()
    print(plan.groupby("action").agg(rows=("units", "size"), kzt=("amount_kzt", "sum")))

    export_web(o, s, reps, st, fa, prof, plan, new, cand, clog, frozen, dns_full=pd.concat([dead1.assign(kind='dead'), one.assign(kind='one')]), seas=seas)
    print("готово:", sorted(p.name for p in OUT.iterdir()))


# ====================================================================== JSON для сайта
def export_web(o, s, reps, st, fa, prof, plan, new, cand, clog, frozen, dns_full=None, seas=None):
    WEB.mkdir(parents=True, exist_ok=True)
    for f in WEB.glob("*.json"):
        if f.name not in {"sku_images.json"}:  # статичные ассеты (фото упаковок) не трогаем
            f.unlink()
    names = dict(zip(s.sku_id, s.name)); oi = o.set_index("outlet_id"); sk = s.set_index("sku_id")
    extra = new.set_index(["outlet_id", "sku_id"])[["p_ok", "risk_kzt", "scout"]]
    tags = dict(zip(prof.outlet_id, prof.tags))

    def rows(df):
        out = []
        for r in df.itertuples():
            row = {"outlet_id": r.outlet_id, "outlet_type": oi.at[r.outlet_id, "type"], "district": oi.at[r.outlet_id, "district"],
                   "sku_id": r.sku_id, "sku_name": names[r.sku_id], "group": sk.at[r.sku_id, "group"],
                   "units": float(r.units), "amount_kzt": float(r.amount_kzt), "kg": float(r.kg), "reason": r.reason}
            if (r.outlet_id, r.sku_id) in extra.index:
                e = extra.loc[(r.outlet_id, r.sku_id)]
                row.update(p_ok=round(float(e.p_ok), 3), risk_kzt=float(e.risk_kzt), scout=bool(e.scout))
            if r.action == "do_not_sell" and (r.outlet_id, r.sku_id) in frozen.index:
                row["frozen_kzt"] = float(frozen.loc[(r.outlet_id, r.sku_id)])
            out.append(row)
        return out

    def tot(p, a):
        q = p[p.action == a]
        return {k: round(float(q[k].sum()), 1) for k in ["units", "amount_kzt", "kg"]}

    summary = []
    for rp in reps.itertuples():
        p = plan[plan.rep_id == rp.rep_id]
        dn = p[p.action == "do_not_sell"]
        nr = new[new.rep_id == rp.rep_id]
        guar = {"expected_cost_kzt": round(float(((1 - nr.p_ok) * nr.risk_kzt).sum())),
                "expected_sales_kzt": round(float((nr.p_ok * nr.pred * nr.price_kzt).sum())),
                "worst_case_kzt": round(float(nr.risk_kzt.sum()))}
        dd = {"rep_id": rp.rep_id, "rep_name": rp.rep_name, "supervisor_id": rp.supervisor_id,
              "totals": {"current": tot(p, "current"), "new": tot(p, "new"), "do_not_sell_count": int(len(dn)),
                         "outlets": int((o.rep_id == rp.rep_id).sum()), "guarantee": guar},
              "new": rows(p[p.action == "new"].sort_values("amount_kzt", ascending=False)),
              "do_not_sell": rows(dn.assign(_f=[frozen.get((a, b), 0) for a, b in zip(dn.outlet_id, dn.sku_id)]).sort_values("_f", ascending=False)), "current": rows(p[p.action == "current"].sort_values("amount_kzt", ascending=False))}
        (WEB / f"rep_{rp.rep_id}.json").write_text(json.dumps(dd, ensure_ascii=False), encoding="utf-8")
        summary.append({k: dd[k] for k in ["rep_id", "rep_name", "supervisor_id", "totals"]})
    (WEB / "reps.json").write_text(json.dumps(summary, ensure_ascii=False), encoding="utf-8")

    # супервайзеры
    sv = []
    for sid, g in pd.DataFrame(summary).groupby("supervisor_id"):
        p = plan[plan.rep_id.isin(g.rep_id)]
        nn = p[p.action == "new"].sort_values("amount_kzt", ascending=False).head(5)
        sv.append({"supervisor_id": sid, "reps": g.rep_id.tolist(),
                   "totals": {"current": tot(p, "current"), "new": tot(p, "new"), "do_not_sell_count": int((p.action == "do_not_sell").sum())},
                   "top_new": rows(nn),
                   "top_risks": [{"rep_id": r, "rep_name": n, "do_not_sell_count": int(c["do_not_sell_count"])}
                                 for r, n, c in sorted(zip(g.rep_id, g.rep_name, g.totals), key=lambda x: -x[2]["do_not_sell_count"])[:5]]})
    (WEB / "supervisors.json").write_text(json.dumps(sv, ensure_ascii=False), encoding="utf-8")

    # паспорта точек
    stn = st[st.n_ship >= 2]
    top = stn.sort_values("q", ascending=False).groupby("outlet_id").head(5)
    top_map = {k: [{"sku_id": r.sku_id, "sku_name": names[r.sku_id], "units": round(float(r.q), 1)} for r in g.itertuples()]
               for k, g in top.groupby("outlet_id")}
    outlets = [{"outlet_id": r.outlet_id, "type": r.type, "district": r.district, "locality": r.locality,
                "area_m2": None if pd.isna(r.area_m2) else float(r.area_m2), "is_key_account": int(r.is_key_account),
                "is_new": bool(r.new), "rep_id": r.rep_id, "profile": tags.get(r.outlet_id, []), "top_skus": top_map.get(r.outlet_id, [])}
               for r in o.itertuples()]
    (WEB / "outlets.json").write_text(json.dumps(outlets, ensure_ascii=False), encoding="utf-8")

    # категории по товарам: фраза = чем категория ОТЛИЧАЕТСЯ (тип / район / аудитория / местность, «в N раз чаще обычного»)
    dims = o[["outlet_id", "type", "district", "locality"]].copy()
    dims["district"] = "район " + dims.district
    for k in AUDIENCES:
        dims[k] = dims.outlet_id.map(lambda x, k=k: k if k in tags.get(x, []) else None)
    dims = dims.set_index("outlet_id")
    base_share = {c: dims.loc[o[o.cat0 != "KA"].outlet_id, c].value_counts(normalize=True) for c in dims.columns}
    for sku_id, g in fa.groupby("sku_id"):
        cats = []
        for c, gc in g.groupby("category"):
            med = float(gc.pot.median())
            if c == "KA":
                phrase = "ключевые клиенты (сети): своя шкала, сравнивать с одиночными точками нельзя"
            else:
                cand_ = []
                for col in dims.columns:
                    sh_ = dims.loc[gc.outlet_id, col].value_counts(normalize=True)
                    for val_, cov in sh_.items():
                        lift = cov / base_share[col].get(val_, np.nan)
                        if cov >= 0.2 and lift >= 1.3:
                            cand_.append((lift, val_, cov))
                cand_ = sorted(cand_, reverse=True)[:2]
                parts = [f"{v} ×{l:.1f} чаще обычного" for l, v, _ in cand_]
                strength = float(np.exp(gc.o_res.median())) if gc.o_res.notna().any() else 1.0
                if strength >= 1.15:
                    parts.append(f"точки продают в {strength:.1f} раза больше типичной точки своего типа")
                elif strength <= 0.87:
                    parts.append(f"точки слабее типичной точки своего типа в {1 / strength:.1f} раза")
                phrase = f"{gc.pot.quantile(.25):.0f}–{gc.pot.quantile(.75):.0f} шт/мес; " + ("; ".join(parts) or "обычные точки своего типа")
            ex = gc.iloc[(gc.pot - med).abs().argsort()[:1]].outlet_id.iloc[0]
            cats.append({"category": c, "phrase": phrase, "n_outlets": int(len(gc)), "median_units": round(med, 1),
                         "p25": round(float(gc.pot.quantile(.25)), 1), "p75": round(float(gc.pot.quantile(.75)), 1),
                         "share_stocked": round(float((gc.pot_src == "факт").mean()), 2), "example_outlet": ex})
        (WEB / f"categories_{sku_id}.json").write_text(json.dumps(
            {"sku_id": sku_id, "sku_name": names[sku_id], "group": sk.at[sku_id, "group"], "categories": cats}, ensure_ascii=False), encoding="utf-8")
    # ---- обмен «мёртвое → живое»: в той же точке убрать товар без движения и поставить уверенный новый
    if dns_full is not None:
        good = cand[(cand.p_ok >= 0.7) & (cand.ev_kzt > 0)].sort_values("ev_kzt", ascending=False).drop_duplicates("outlet_id")
        good = good.set_index("outlet_id")
        dfz = dns_full.sort_values("frozen_kzt", ascending=False).drop_duplicates("outlet_id")
        sw = []
        for r in dfz.itertuples():
            if r.outlet_id not in good.index:
                continue
            g = good.loc[r.outlet_id]
            sw.append({"rep_id": oi.at[r.outlet_id, "rep_id"], "outlet_id": r.outlet_id, "outlet_type": oi.at[r.outlet_id, "type"],
                       "district": oi.at[r.outlet_id, "district"],
                       "remove": {"sku_id": r.sku_id, "sku_name": names[r.sku_id], "frozen_kzt": float(r.frozen_kzt), "reason": r.reason},
                       "add": {"sku_id": g.sku_id, "sku_name": names[g.sku_id], "units": round(float(g.pred), 1),
                               "amount_kzt": round(float(g.pred * g.price_kzt)), "p_ok": round(float(g.p_ok), 3)}})
        swdf = pd.DataFrame([{"rep_id": x["rep_id"], "add": x["add"]["amount_kzt"], "rel": x["remove"]["frozen_kzt"]} for x in sw])
        (WEB / "swaps.json").write_text(json.dumps({
            "totals": {"outlets": len(sw), "frozen_released_kzt": round(float(swdf.rel.sum())), "added_sales_kzt": round(float(swdf["add"].sum()))},
            "by_rep": {rep: sorted([x for x in sw if x["rep_id"] == rep], key=lambda x: -x["add"]["amount_kzt"])[:10] for rep in sorted(swdf.rep_id.unique())}},
            ensure_ascii=False), encoding="utf-8")
    # ---- календарь сезонов: индекс месяца к среднему году по группам (взвешено объёмом)
    if seas is not None:
        w = st.groupby("sku_id").units.sum()
        sg = seas.join(sk.group).assign(w=w).dropna()
        cal = {g: {int(m): round(float(np.average(x[m], weights=x.w)), 2) for m in range(1, 13)} for g, x in sg.groupby("group")}
        (WEB / "calendar.json").write_text(json.dumps(cal, ensure_ascii=False), encoding="utf-8")
    (WEB / "skus.json").write_text(json.dumps(s.to_dict("records"), ensure_ascii=False), encoding="utf-8")
    # качество модели: пишет evaluate.py (если запускали) — здесь только очистка
    mq = WEB / "model_quality.json"
    q = json.loads((ROOT / "docs" / "metrics.json").read_text(encoding="utf-8")) if (ROOT / "docs" / "metrics.json").exists() else {}
    q["cleaning"] = clog
    mq.write_text(json.dumps(q, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
