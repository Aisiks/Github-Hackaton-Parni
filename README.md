# metrix × XCELERATE — куда поставить товар и сколько он продаст

## Запуск (одна команда)
```bash
pip install pandas numpy scipy scikit-learn lightgbm
# положить CSV кейса в data/
python pipeline/run.py          # ~45 сек → submission/ + web/public/data/
python pipeline/evaluate.py     # ~50 сек → docs/metrics.json (честная оценка на val, для method.md и сайта)
```
Результат: `submission/` (categories.csv, forecast.csv, plan.csv) и `web/public/data/*.json` для сайта.
Путь к данным задаётся в одном месте — `DATA` в `pipeline/run.py`. Seed фиксирован, n_jobs=2 — повторный запуск даёт тот же ответ.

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
