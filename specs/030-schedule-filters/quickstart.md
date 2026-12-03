# Quickstart: validating spec 030

Prerequisites: `npm run docker:up`, `npx prisma db seed` (or existing dev data), `npm run dev:all`.

## Automated

```bash
cd packages/cms && npx jest tests/integration/game-list-filters.test.ts tests/integration/game-crud.test.ts
cd packages/frontend && npx vitest run src/pages/__tests__/schedule-filters.test.ts src/components/ui src/components/pages/schedule
npm run lint:all && npm run build:all
```

## API (CMS on :5102)

1. `GET /api/v1/games?status=COMPLETED&limit=25` → ≤ 25 items.
2. `GET /api/v1/games?status=COMPLETED` and `...&limit=` → same full list, `meta.limit` null.
3. `GET /api/v1/games?year=<y>` → every `date` falls in `<y>`.
4. `GET /api/v1/games?limit=0` and `?year=banana` → 400.
5. `GET /api/v1/games/years` → descending years, includes a year that only has SCHEDULED games.
6. `GET /api/v1/statistics/years` → does not include that scheduled-only year.

## UI (`https://localhost.ministrosfc.com:5103/schedule`, per AGENTS.md Manual QA)

1. Load with no params: Cantidad shows 50, Año shows Todos; Network shows `limit=50` on each games request, no `year`.
2. Pick Todos in Cantidad: URL gains `limit=ALL`; requests carry no `limit`; the "limit reached" note disappears.
3. Pick 25: URL gains `limit=25`; no section lists more than 25 and the note appears when full.
4. Pick a year: URL gains `year=<y>`; both sections only list that year; combine with a Rival.
5. Open `/schedule?year=<y>&limit=ALL` in a fresh tab: controls and list match on first paint.
6. `?year=banana` and `?limit=7` fall back to defaults and are removed from the URL.
7. Back/forward follow the URL. Check narrow widths with a same-origin iframe.
