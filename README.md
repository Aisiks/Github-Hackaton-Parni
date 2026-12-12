# metrix × XCELERATE — куда поставить товар и сколько он продаст

## Запуск (одна команда, с пустой папкой ответа)
**Python 3.13** (проверено на 3.13.x). Версии библиотек зафиксированы в `requirements.txt`.

```bash
python -m venv .venv
# Windows:  .venv\Scripts\activate      macOS/Linux:  source .venv/bin/activate
pip install -r requirements.txt
# положить CSV кейса (outlets, skus, reps, shipments, val_pairs, test_pairs) в папку data/
python pipeline/run.py
```
- Результат: `submission/categories.csv`, `submission/forecast.csv`, `submission/plan.csv` (папка создаётся сама) + JSON для сайта в `web/public/data/`.
- Время: ~1 минута на ноутбуке (лимит кейса — 30 мин).
- Путь к данным задаётся в одном месте — `DATA` в начале `pipeline/run.py`.
- Воспроизводимость: seed фиксирован (`SEED = 42`), LightGBM с `deterministic=True`, `force_row_wise=True`, `n_jobs=2` (num_threads). Повторный запуск даёт побайтово тот же ответ.

Дополнительно (не нужно для ответа):
- `python pipeline/evaluate.py` — честная оценка на val (кросс-валидация по точкам) → `docs/metrics.json`, из неё все цифры `method.md`.
- `python pipeline/stability.py` — как меняются категории без последнего месяца.

## Сайт
**Прод: https://polka-metrix.vercel.app** — план ТП: https://polka-metrix.vercel.app/rep/R01/ · супервайзер: https://polka-metrix.vercel.app/supervisor/SV1/

Деплой автоматический: каждый пуш в `main` → Vercel (проект `polka-metrix`, Root Directory `web`, Next.js, статический экспорт). JSON сайта (`web/public/data/`) закоммичены в репо и обновляются только из чата модели.
```bash
cd web && npm install && npm run dev
```

## Структура
- `pipeline/` — модель и выгрузка ответа
- `web/` — сайт для ТП и супервайзера
- `research/` — разведка данных (скрипты, которыми нашли инсайты)
- `docs/PLAN.md` — стратегия, `docs/TASKS.md` — кто что делает, `docs/CONTRACT.md` — формат JSON
