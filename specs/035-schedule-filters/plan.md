# Implementation Plan: Schedule Result Count and Year Filters

**Branch**: `feat/030-schedule-filters` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/035-schedule-filters/spec.md`

## Summary

Add a count ("Cantidad": 25, 50, 100, Todos) and a year ("Año") select next to the Rival select on `/schedule`, both URL-synced (spec 024). The games list API reuses its existing `limit` param (absent or empty now means "no cap") and gains a `year` param. A new public `GET /api/v1/games/years` feeds the year select with the years of every game (scheduled included); `/statistics/years` stays untouched. The page's filter bar moves into a page-scoped `ScheduleFilters` component and the year select is a reusable `YearSelect`.

## Technical Context

**Language/Version**: TypeScript 5.x strict, Node.js >= 23

**Primary Dependencies**: Express, Prisma, Zod, Redis (CMS); Nuxt 4, Vue 3 `<script setup>`, `@nuxtjs/i18n` (frontend)

**Storage**: PostgreSQL via Prisma. No schema change, no migration.

**Testing**: Jest + supertest (CMS integration, `packages/cms/tests/integration`), Vitest + Vue Test Utils (frontend). TDD per the constitution.

**Target Platform**: Fly.io (Express API + Nuxt SSR), browsers

**Project Type**: Web application (npm-workspaces monorepo: `shared`, `cms`, `frontend`)

**Performance Goals**: "Todos" on the schedule renders the full history in one request per section; the dataset is an amateur club (hundreds of games), so no pagination is needed. Years endpoint is HTTP-cached for 5 minutes like `/statistics/years`.

**Constraints**: Existing callers of `GET /api/v1/games` that rely on the old default of 20 must keep their results (all current callers already send an explicit `limit`). `/statistics/years` is not modified.

**Scale/Scope**: 1 public page, 1 new reusable component, 1 page-scoped component, 1 composable, 1 new endpoint, 1 changed endpoint.

## Constitution Check

*GATE: passed before Phase 0; re-checked after Phase 1 (no change).*

| Principle | Status | Notes |
|-----------|--------|-------|
| I–III Feature/Spec/Plan first | PASS | spec.md approved, this plan precedes tasks |
| IV TDD | PASS | tasks order tests before implementation (CMS integration + Vitest) |
| V Component isolation / page decomposition | PASS | the filter bar (>30 lines, named feature area) is extracted to `components/pages/schedule/ScheduleFilters.vue`; `schedule.vue` keeps data wiring only. `definePageMeta` already declared (`public: true`). |
| VI URL query params | PASS | `limit` and `year` go through `useUrlFilters`/`useQueryParams`; no direct route mutation |
| VII Shared types / CMS domain types | PASS | the games query schema moves to `packages/cms/src/types/games/queries.ts` (single Zod source for route/service/model); the years response is `number[]` inside the standard `{ data }` envelope |
| VIII Changelog | PASS | root, `packages/cms` and `packages/frontend` CHANGELOGs updated |
| i18n rule (AGENTS.md) | PASS | all new strings in `es.json`, via `t()` |
| Pagination naming (AGENTS.md) | PASS | `page` / `limit` only; no `maxCount` |
| Sheet design rules | PASS | `sheet-field`, `sheet-label`, `--sheet-*` tokens; no hex or palette classes |

No violations, so no Complexity Tracking entries.

## Project Structure

### Documentation (this feature)

```text
specs/035-schedule-filters/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── games-api.md
└── tasks.md             # /speckit.tasks (not created here)
```

### Source Code (repository root)

```text
packages/cms/
├── src/
│   ├── types/games/
│   │   ├── index.ts                 # + export * from "./queries"
│   │   └── queries.ts               # NEW: gameFilterSchema (limit optional/empty = all, year)
│   ├── routes/games.ts              # use shared schema; add GET /years before /:id
│   ├── services/GameService.ts      # searchGames passes year/limit; getGameYears()
│   └── models/Game.ts               # findMany: optional limit, year range; findYears()
└── tests/integration/
    └── game-list-filters.test.ts    # NEW

packages/frontend/
├── i18n/locales/es.json             # schedule.cantidad, schedule.anio, schedule.limit* updates
├── src/
│   ├── composables/useGameYears.ts  # NEW: GET /api/v1/games/years, SSR
│   ├── components/ui/YearSelect.vue                   # NEW reusable select
│   ├── components/pages/schedule/ScheduleFilters.vue  # NEW: Rival + Cantidad + Año bar
│   ├── components/pages/schedule/ScheduleSections.vue # limit: number | null
│   └── pages/schedule.vue           # remove LIMIT, wire new filters
└── src/pages/__tests__/schedule-filters.test.ts       # extended
```

**Structure Decision**: existing web-app monorepo layout; backend changes stay in the games route/service/model chain, frontend changes stay under `components/pages/schedule` plus one reusable `ui/YearSelect`.

## Design Decisions

1. **`limit` semantics (CMS)**: a games-specific schema in `types/games/queries.ts` replaces `paginationSchema.extend`. `limit` is `""` or absent → `undefined` (no cap), else a positive integer with no upper bound; `page` keeps `default(1)`. `GameModel.findMany` omits `take` when `limit` is undefined, ignores `page` in that case, and returns `limit: null`, `totalPages: 1` in `meta`. With a result filter the 1000-row prefetch becomes uncapped when no limit is given.
2. **`year` (CMS)**: optional 4-digit integer (1900–2100, same bounds as statistics), `""` → undefined. Applied as `date >= Jan 1 <year> 00:00Z` and `< Jan 1 <year+1> 00:00Z`, intersected with `dateFrom`/`dateTo` via `AND`. UTC matches how `getGameYears` already buckets years.
3. **`GET /api/v1/games/years`**: public, `setCacheControl(res, "public, max-age=300")`, registered before `/:id`, returns distinct UTC years of all games (any status), newest first. Not cached in Redis (cheap query, HTTP-cached).
4. **Redis list cache**: `searchGames` cache key is already `JSON.stringify(options)`, so `year` and `limit` produce distinct keys; existing invalidation on game writes keeps working.
5. **Frontend filters**: `useUrlFilters` gains `limit` (`enum`, allowed `25|50|100|ALL`, default `50`) and `year` (`id` kind, allowed = loaded years as strings, `allValue ""`, same hold-until-loaded behaviour as the rival). Request query: `limit` only when not `ALL`; `year` only when set.
6. **Refresh**: `watch([opponentFilter, limit, year], refresh)`.
7. **Limit note**: `ScheduleSections` takes `limit: number | null`; the note shows only when a number is set and a section's count reached it.
8. **Reuse**: `YearSelect` is a labelled native `select.sheet-field` with `years: number[]`, an "all" option via `t("common.todos")`, `id`, `modelValue`; it can replace the statistics selects later (out of scope).

## Risks and Rollback

- **Behaviour change of an absent `limit`** (20 → all): mitigated by an integration test that every in-repo caller sends `limit` (grep gate in tasks) and by the explicit-limit test; rollback = revert the schema file.
- **Heavy "Todos" on large history**: acceptable for current data size; revisit with pagination if the table grows beyond a few thousand games.
- **Pre-existing issue, not in scope**: `GET /games` for a PLAYER sends the response twice (no `return` after the first `res.json`). Noted for a separate fix.
