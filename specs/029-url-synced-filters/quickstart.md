# Quickstart: validating URL-synced filters

Run from the repo root unless stated. Frontend dev server recipe (from project notes): `cd packages/frontend && NUXT_HTTPS=false NUXT_HOST=localhost NUXT_PORT=3000 npm run dev`. Use read-only checks against the dev database.

## Automated

```bash
cd packages/frontend
npx vitest run tests/unit/composables      # useQueryParams, useUrlFilter, useUrlFilters, useStatsFilters
npx vitest run src/pages src/composables src/utils   # per-page and composable tests, next to the code
npx vitest run                             # full suite, must stay green
npx eslint src --rulesdir ./eslint-rules
```

E2E (Playwright config needs `channel: 'chrome'` locally; see project notes): run `tests/e2e/url-filters.spec.ts`.

## Manual scenarios

| # | Steps | Expected |
|---|-------|----------|
| 1 | Open `/roster?search=gom&positionFilter=DEF` in a new tab | Search shows `gom`, position shows defender, list already filtered on first paint |
| 2 | On `/roster`, type 10 characters, then press Back | At most one history step added; Back leaves the page or restores prior filters, not 10 steps |
| 3 | Choose rival "Todos" on `/schedule?opponentFilter=<id>` | `opponentFilter` disappears from the URL |
| 4 | Open `/roster?positionFilter=banana` | Page renders with "Todas"; param removed from URL |
| 5 | Signed out, open `/admin/players?statusFilter=INACTIVE&search=ana` | Redirected to `/login?redirect=...`; after sign-in (user signs in themselves) land on the same URL with both controls populated |
| 6 | `/admin/games?status=COMPLETED&opponentTeamId=<id>`, change result, reload | URL and controls keep all three filters |
| 7 | `/admin/users/pending-approvals?search=x&page=2`, change search | `page` returns to 1, other params preserved |
| 8 | Open an old statistics link `/statistics/years?year=2025` | Works unchanged |
| 9 | Signed out, open `/roster` | Status control visible showing "Activos", active players only; "Todos" writes `?statusFilter=ALL`, "Inactivos" writes `?statusFilter=INACTIVE` |
| 10 | Signed in, open `/roster`, then `/roster?statusFilter=ALL` | Control shows "Todos" in both; the second URL is cleaned to `/roster`. "Activos"/"Inactivos" write `ACTIVE`/`INACTIVE`; "Todos" removes the param |
| 11 | Click "Plantilla" on the home page, in the header navigation, or the back button on a player page | Signed out: `/roster` showing "Activos". Signed in: `/roster` showing "Todos" |
| 12 | `/admin/games?opponentTeamId=<id>`, choose rival "Todos" | `opponentTeamId` disappears from the URL |

## Done when

All automated checks pass, scenarios 1-12 behave as listed, QA clean-up leaves no `QA Temp ...` records, and `CHANGELOG.md` (root and frontend) is updated.
