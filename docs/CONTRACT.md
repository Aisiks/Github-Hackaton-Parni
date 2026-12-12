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

## Будет добавлено (v1, не ломает старое)
- `Row.p_ok` — шанс, что партия уйдёт за 2 месяца; `Row.risk_kzt` — сколько денег магазина заморозим, если не уйдёт; `Row.scout: bool` — слот-разведка.
- `outlets.json` — паспорт точки: `{outlet_id, type, district, locality, area_m2, profile: ["школа рядом", ...], top_skus: [...]}`.
- `categories_<sku_id>.json` — категории товара: `{label, phrase, n_outlets, median_units, example_outlet}`.
- `supervisors.json` — сводка SV: сумма по ТП, топ-постановки, топ-риски.
- `districts.json` — портрет района для карты.
