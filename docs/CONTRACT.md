# Контракт данных: pipeline → сайт

`python pipeline/run.py` кладёт JSON в `web/public/data/`. Сайт читает только их — никакого бэкенда, работает как статика (можно открыть жюри без интернета).
Меняем поля только через этот файл: кто меняет — пишет в чат команды.

## reps.json — список ТП
```json
[{ "rep_id": "R01", "rep_name": "Айгерим", "supervisor_id": "SV1",
   "totals": { "current": {"units": 0, "amount_kzt": 0, "kg": 0},
               "new":     {"units": 0, "amount_kzt": 0, "kg": 0},
               "do_not_sell_count": 0 } }]
```

## rep_<rep_id>.json — план одного ТП
```json
{ "rep_id": "R01", "rep_name": "Айгерим", "supervisor_id": "SV1", "totals": {...},
  "new":         [Row], // ≤15, по убыванию тенге
  "do_not_sell": [Row],
  "current":     [Row] }
```
`Row = { outlet_id, outlet_type, district, sku_id, sku_name, units, amount_kzt, kg, reason }`

## model_quality.json — экран «где модель ошибается»
```json
{ "val": {"x_err": 1.77, "wape": 0.61},
  "bias_by_group": {"Корма для животных": 3.2, ...},
  "bias_by_type":  {"киоск": 1.24, ...} }
```

## v1 — уже генерируется
- `Row` дополнительно: `group`; у строк `new`: `p_ok` (шанс продать партию за 2 мес, 0–1), `risk_kzt` (сколько денег магазина заморозим, если не уйдёт), `scout` (true = слот-разведка).
- У строк `do_not_sell`: `frozen_kzt` — сколько денег магазина заморожено/заморозится (стоимость минимальной партии); список уже отсортирован по нему, самое дорогое сверху.
- `p_ok` ограничен сверху 0,99 (100% не бывает). В одну точку — не больше 4 новых постановок.
- `reps.json` → `totals.outlets` (число точек ТП).
- `supervisors.json`: `[{supervisor_id, reps:[...], totals, top_new:[Row ×5], top_risks:[{rep_id, rep_name, do_not_sell_count}]}]`
- `outlets.json`: `[{outlet_id, type, district, locality, area_m2, is_key_account, is_new, rep_id, profile:["владельцы животных", ...], top_skus:[{sku_id, sku_name, units}]}]`.
  `profile` — точка берёт товары-маркеры аудитории в ≥1,5 раза больше типичной точки своего типа (только по фактическим продажам). Пустой — нет данных или ничего не выделяется.
- `categories_<sku_id>.json`: `{sku_id, sku_name, group, categories:[{category:"A".."F"|"KA", phrase, n_outlets, median_units, p25, p75, share_stocked, example_outlet}]}`. A — лучшие точки, F — худшие, KA — сети. Категорий 6 — окончательно (по прокси S2 лучше, чем 3/4/5).
- `skus.json` — справочник товаров.
- `model_quality.json` = `docs/metrics.json` (+ `cleaning`): `overall` {starter, simple_rule, model} → `x_err` и т.д.; `by_group`, `by_type`, `by_new`; `bias_by_group`, `bias_by_type`; `similarity_works` (похожие точки vs тип точки по группам); `n_categories`; `top_misses`; `do_not_sell_backtest` (правило применено на 31.08, окно сен–ноя; `wrongly_flagged_share` — доля помеченных пар, которые потом продавали ≥1 мин. партии за 2 месяца, т.е. помечены зря; `never_reordered_share` — доля, по которым за сен–ноя не было ни одной отгрузки); `placements.dead_by_expected_packs`.
