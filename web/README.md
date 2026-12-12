# web — сайт «Полка» (план ТП, супервайзер, точки, товары, модель, разведка)

Прочитай `../docs/PLAN.md`, `../docs/TASKS.md`, `../docs/CONTRACT.md`.

Прод: **https://polka-metrix.vercel.app** (деплой на каждый пуш в `main`).

## Запуск
```powershell
cd web
npm install
npm run dev      # http://localhost:3000
npm run build    # статика в web/out/ — перед пушем должна проходить
```
Данные `public/data/*.json` закоммичены в репо и обновляются **только из чата модели**. Pipeline сами не запускаем и JSON не коммитим;
если запускал — `git checkout -- web/public/data`.

`postbuild` (`scripts/flatten-segments.mjs`) чинит 404 предзагрузки при раздаче `out/` обычным статическим сервером.
На Vercel адаптер Next раскладывает сегменты сам — там скрипт штатно пишет «0 файлов».

## Стек
Next.js 16 (App Router, `output: 'export'`, `trailingSlash: true`) + TypeScript + Tailwind 4 + shadcn/ui (radix) + Recharts + framer-motion.
Версия Next новее, чем знают модели: перед кодом загляни в `node_modules/next/dist/docs/` (см. `AGENTS.md`).
В Next 16 `params` — это Promise: `const { id } = await params`, тип `PageProps<"/rep/[id]">`.

## Как устроены данные
- JSON читается **при сборке** в серверных компонентах через `lib/data.ts`: `getReps()`, `getRep(id)`, `getModelQuality()`, `getSupervisors()`, `readJsonOptional<T>(file)`.
- Нет файла → `readJsonOptional` вернёт `null` → прячем блок (`components/shared/empty-state.tsx`). Фейковые цифры не рисуем.
- Типы по контракту — `lib/types.ts` (там же v1: `p_ok`, `risk_kzt`, `scout`, `Outlet`, `SkuCategory`).
- Динамические маршруты (`/rep/[id]`, `/outlet/[id]`…) обязаны иметь `generateStaticParams()` и `export const dynamicParams = false`.
- Файлы `public/data/*` также лежат в `out/data/`, их можно грузить в браузере через `fetch("/data/...")`.

## Общие компоненты (`components/shared/`)
| Файл | Что |
|---|---|
| `format.ts` | `fmtKzt` «12 345 ₸», `fmtKztShort` «35,6 млн ₸», `fmtUnits` «169 шт», `fmtKg`, `fmtPct`, `fmtTimes` «×3,2» |
| `site-nav.tsx` | навигация по разделам |
| `page-header.tsx` | заголовок страницы |
| `empty-state.tsx` | «нет данных» вместо блока |
| `coming-soon.tsx` | временная страница раздела |

UI-примитивы shadcn — `components/ui/` (button, card, tabs, badge, table, separator, progress). Добавить: `npx shadcn@latest add <name>`.

## Кто чем владеет
- Track A (Айсултан): `app/page.tsx`, `app/rep/`, `app/supervisor/`, `app/layout.tsx`, `components/shared/`, деплой.
- Track B (Абай): `app/outlet/`, `app/sku/`, `app/model/`, `app/scout/`, `components/insights/`. В этих папках сейчас заглушки из каркаса — заменяй.
