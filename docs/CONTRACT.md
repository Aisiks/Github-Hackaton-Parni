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

## v3 — новые фишки (уже в данных)
- `reps.json` и `rep_*.json` → `totals.guarantee`: `{expected_cost_kzt, expected_sales_kzt, worst_case_kzt}` — сколько дистрибьютору в среднем стоит гарантия «не продастся — заберём бесплатно» на все постановки ТП, против ожидаемых продаж (у Айгерим 5 143 ₸ на 1,8 млн ₸; по компании 0,42%). Шанс откалиброван, поэтому цена гарантии честная.
- `swaps.json`: `{totals:{outlets, frozen_released_kzt, added_sales_kzt}, by_rep:{R01:[{outlet_id, outlet_type, district, remove:{sku_id, sku_name, frozen_kzt, reason}, add:{sku_id, sku_name, units, amount_kzt, p_ok}}]}}` — «обмен на полке»: в той же точке убрать мёртвый товар и поставить уверенный новый (шанс ≥70%). Топ-10 на ТП.
- `calendar.json`: `{группа: {1..12: индекс месяца к среднему году}}` — когда что ставить (шоколад: дек ×1,32, март ×1,22).
- `model_quality.json` → `tp_backtest`: если бы ТП летом ставили по нашей шкале (модель до 31.05, постановки июнь–сентябрь): ТП сделали 5 030, умерли 47%, заморозили 19,2 млн ₸; при шансе ≥50% умерло бы 24%, сохранили бы 14,2 млн ₸ (74%), продаж потеряли бы 8% (`th0.5`). Также `th0.3`, `th0.7`.
