# web — для Claude Айсултана и Абая

Прочитай `../docs/PLAN.md`, `../docs/TASKS.md`, `../docs/CONTRACT.md`.

- Next.js (App Router) + `output: 'export'` (чистая статика, без сервера) + Tailwind + shadcn/ui + Recharts.
- Данные: `public/data/*.json`, генерирует `python pipeline/run.py` из корня. Не хардкодить цифры.
- Язык интерфейса — русский. Деньги: `12 345 ₸`, штуки «шт», вес «кг».
- Mobile-first для экрана ТП. Без тяжёлых анимаций: лёгкие переходы (framer-motion) — максимум.
- Каждая рекомендация показывает одну фразу «почему» (`reason`). Это прямо оценивает жюри.
