# Quickstart: validate spec 037

Prerequisites: `npm run docker:up`, `npm run dev:all`; frontend at `https://localhost.ministrosfc.com:5103` (see AGENTS.md Manual QA).

## 1. Indexing (User Stories 1 and 2)
1. Unit: `cd packages/frontend && npx vitest run tests/unit/server-robots-tag.test.ts tests/unit/seo-rules.test.ts tests/unit/seo-pages-audit.test.ts tests/unit/no-sitemap.test.ts tests/unit/server-robots.test.ts tests/unit/server-bot-protection.test.ts src/composables/__tests__/useRobotsMeta.test.ts`.
2. Production mode check: run the built server with `APP_ENV=production` and request each page type:
   `curl -sI http://localhost:5103/players/<id> | grep -i x-robots-tag` (expect noindex), repeat for `/roster`, `/statistics`, `/games/<slug>`, `/`; `/schedule` must have no noindex.
3. Repeat the first request twice to hit the SWR cache; header must still be there.
4. `curl -s http://localhost:5103/robots.txt` (production env): no protected public path listed. `curl -sI /sitemap.xml` returns 404.
5. View source of a player page: `<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">` is in the initial HTML.

## 2. Share button (User Story 4)
1. Unit: `npx vitest run src/composables/__tests__/useSharePage.test.ts src/components/ui/__tests__/ShareButton.test.ts src/components/pages/statistics/__tests__/StatisticsSubNav.test.ts src/pages/players/__tests__/share-button.test.ts tests/unit/share-button-scope.test.ts`.
2. Manual (Claude in Chrome or a phone): open `/players/<id>`, the share icon sits beside the name; open `/statistics/top-scorers?playerStatus=ACTIVE`, the icon is at the far right of the tabs row; narrow the viewport so the tabs wrap, the icon stays visible.
3. Desktop without share sheet: click, expect the "enlace copiado" toast and the address (with query) in the clipboard.
4. Turn "Hacer públicas las estadísticas" off in `/admin/settings`: statistics pages show no share button.

## 3. Loading bar (User Story 3)
1. Unit: `npx vitest run src/composables/__tests__/usePageNavigationLoading.test.ts src/components/ui/__tests__/PageLoadingBar.test.ts tests/unit/page-loading-bar-placement.test.ts`.
2. Manual with DevTools network throttling "Slow 4G": click Plantilla → Calendario, the blue bar under the header appears, creeps left to right and disappears; on `/schedule` change a filter, no spinner.
3. Emulate reduced motion: the bar is static at full width while loading, label still announced.

## 4. Regression
`npm run test:all` and `npm run lint:all` pass; existing page tests need no edits (SC-004).
