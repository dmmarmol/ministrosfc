---
description: "Task list for spec 035: schedule result count and year filters"
---

# Tasks: Schedule Result Count and Year Filters

**Input**: Design documents from `/specs/035-schedule-filters/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/games-api.md, quickstart.md

**Tests**: Required. The constitution (Principle IV) mandates TDD: every test task is written first and MUST fail before its implementation task starts.

**Organization**: Grouped by user story. US3 (the API) is placed first because US1, US2 and US4 call it; it is still independently testable with supertest.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1 count dropdown, US2 year dropdown, US3 games API, US4 shareable URLs
- Paths are relative to the repository root. CMS tests: `cd packages/cms && npx jest <file>`. Frontend tests: `cd packages/frontend && npx vitest run <file>`.

---

## Phase 1: Setup

- [X] T001 Confirm you are on the feature branch (`feat/030-schedule-filters`, cut from `develop`) and that `npm run docker:up` and `npm run dev:all` start cleanly; run `npm run test:all` once to record the baseline.
- [X] T002 Verify no in-repo caller of `GET /api/v1/games` relies on the old default `limit` of 20: run `grep -rn "api/v1/games" packages/frontend/src packages/cms/src packages/shared/src --include=*.ts --include=*.vue` and confirm every non-test caller sends an explicit `limit` (expected: `pages/index.vue` limit 5 and the `limit` argument it passes, `pages/admin/games/index.vue` 100, `pages/tournaments/[id].vue` 100, `pages/schedule.vue`). Add `limit` to any caller found without one, and record the result in a comment on this task. **Result**: every caller already sends an explicit `limit` (home via `listGames` 5/3/100/1, admin games 100, tournament page 100, admin dashboard 1/5, schedule now conditional); nothing to change.

---

## Phase 2: Foundational

No blocking work beyond Phase 1; the API in Phase 3 is the shared prerequisite.

---

## Phase 3: User Story 3 - Games API supports a count cap and a year filter (Priority: P1) 🎯 MVP

**Goal**: `GET /api/v1/games` accepts an optional `limit` (absent or empty = all, no ceiling) and an optional `year`; `GET /api/v1/games/years` lists the years of all games; `/statistics/years` is untouched.

**Independent Test**: the CMS integration suite in `tests/integration/game-list-filters.test.ts` passes, and `quickstart.md` API steps 1-6 behave as written.

### Tests (write first, must fail)

- [X] T003 [P] [US3] Create `packages/cms/tests/integration/game-list-filters.test.ts` (follow the setup/seed style of `tests/integration/game-crud.test.ts`) seeding games across 2024, 2025 and 2026 with statuses SCHEDULED, COMPLETED and CANCELLED, including one SCHEDULED game in a future year with no completed games. Cases: (a) `?limit=2` returns exactly 2 games, date descending, `meta.limit` is 2; (b) no `limit` returns every matching game and `meta.limit` is `null`, `meta.page` 1, `meta.totalPages` 1; (c) `?limit=` (empty) behaves like no `limit`; (d) `?limit=150` is honoured (not clamped to 100) using enough seeded games or a unit-level check of the model; (e) `?limit=0`, `?limit=-1`, `?limit=abc` → 400 with `success: false`; (f) `?year=2025` returns only games with `date` in `[2025-01-01T00:00Z, 2026-01-01T00:00Z)`; (g) `?year=` returns all years; (h) `?year=banana` and `?year=1800` → 400; (i) `?year=2025&status=COMPLETED&opponentTeamId=<id>` returns the intersection; (j) `?year=2025&dateFrom=2025-06-01` returns the intersection; (k) `?result=WIN&limit=1` still filters by result then caps; (l) `?page=2&limit=1` still paginates; (m) `GET /api/v1/games/years` → 200, `data` is distinct years descending and includes the scheduled-only future year, `Cache-Control` is `public, max-age=300`; (n) `GET /api/v1/games/years` is not captured by `/:id`; (o) `GET /api/v1/statistics/years` does NOT include the scheduled-only year.

### Implementation

- [X] T004 [P] [US3] Create `packages/cms/src/types/games/queries.ts` exporting `gameFilterSchema` (moved from `routes/games.ts`, keeping its `status`/`result`/`tournamentId`/`opponentTeamId`/`dateFrom`/`dateTo` fields and their `""` → `OPTION_FILTER_ALL` preprocessing exactly) plus: `page: z.coerce.number().int().min(1).default(1)`; `limit` as a preprocess mapping `""` and `undefined` to `undefined`, otherwise `z.coerce.number().int().min(1)` with NO `max`; `year` as a preprocess mapping `""` and `undefined` to `undefined`, otherwise `z.coerce.number().int().min(1900).max(2100)`. Export `GameFilterQuery = z.infer<typeof gameFilterSchema>`, and add `export * from "./queries";` to `packages/cms/src/types/games/index.ts`.
- [X] T005 [US3] In `packages/cms/src/models/Game.ts` `FindManyOptions`, add `year?: number` and make `limit?: number` explicitly optional-meaning-all. In `findMany`: remove `Math.min(options.limit ?? 20, 100)`; when `limit` is undefined omit `take`, force `skip` to 0 and ignore `page`; when `hasResultFilter` and `limit` is undefined drop the `take: 1000` prefetch cap too; apply `year` as `where.date` range `gte: new Date(Date.UTC(year,0,1))`, `lt: new Date(Date.UTC(year+1,0,1))`, combining with `dateFrom`/`dateTo` through an `AND` array so all bounds intersect; return `limit: number | null`, `totalPages: 1` when no limit (also fixed the double offset that made `page` > 1 return nothing: the in-memory slice now only runs for the result filter), and update `PaginatedResult.limit` to `number | null`. Add `GameModel.findYears(): Promise<number[]>` selecting `date` of every game (no status filter) and returning distinct `getUTCFullYear()` values sorted descending.
- [X] T006 [US3] In `packages/cms/src/services/GameService.ts`, make `SearchOptions` carry `year?: number` and `limit?: number`, pass them through `searchGames` (the cache key already serialises all options), and add `GameService.getGameYears()` calling `GameModel.findYears()`. Check the `PaginatedResult` consumers compile with `limit: number | null`.
- [X] T007 [US3] In `packages/cms/src/routes/games.ts`: import `gameFilterSchema` from `../types/games` and delete the local copy (also remove the now-unused `paginationSchema` import if nothing else uses it there); add `router.get("/years", ...)` BEFORE `router.get("/:id", ...)` (next to `/slug/:slug`) returning `{ data: await GameService.getGameYears() }` with `setCacheControl(res, "public, max-age=300")`; no auth. Run T003 and confirm it passes.
- [X] T008 [US3] Run `cd packages/cms && npx jest` fully (existing `game-crud` and participant tests included) and `npm run lint --workspace=@ministrosfc/cms`; fix regressions caused by the `limit`/`meta` change.

**Checkpoint**: the API contract in `contracts/games-api.md` is met; frontend work can start.

---

## Phase 4: User Story 1 - Choose how many games the schedule shows (Priority: P1)

**Goal**: a "Cantidad" select (25, 50, 100, Todos; default 50) next to "Rival" controls how many games each section requests and shows.

**Independent Test**: `schedule-filters.test.ts` cases for the count pass; `quickstart.md` UI steps 1-3.

### Tests (write first, must fail)

- [X] T009 [P] [US1] Extend `packages/frontend/src/pages/__tests__/schedule-filters.test.ts` (reuse its mocks) with: default shows `select#limit` value `50` and every games request has `query.limit === 50`; choosing `25` sends `limit: 25` on all three status requests and refreshes; choosing `ALL` sends requests whose `query` has no `limit` key; the count is kept when the rival or the view tab changes; the page passes the selected limit to the sections.
- [X] T010 [P] [US1] Create `packages/frontend/src/components/pages/schedule/__tests__/ScheduleSections.test.ts` (or extend an existing test if present): with `limit: 25` and a section `count` of 25 the note "Se muestran los 25 partidos más recientes." (or próximos) appears; with `count` 24 it does not; with `limit: null` it never appears.
- [X] T011 [P] [US1] Create `packages/frontend/src/components/pages/schedule/__tests__/ScheduleFilters.test.ts`: renders Rival, Cantidad and Año controls with ids `opponentFilter`, `limit`, `year`; Cantidad lists 25, 50, 100, Todos in that order; emits `update:` events (or writes v-model) when changed; labels come from `es.json`.

### Implementation

- [X] T012 [P] [US1] Add i18n keys in `packages/frontend/i18n/locales/es.json` under `schedule`: `"cantidad": "Cantidad"`, `"anio": "Año"` (keep alphabetical order as the file does); reuse `common.todos` for "Todos". Run `npx vitest run tests/unit/i18n-keys.test.ts` to confirm no undefined keys.
- [X] T013 [US1] Create `packages/frontend/src/components/pages/schedule/ScheduleFilters.vue` (page-scoped, constitution V): props `teams: { id: string; name: string }[]`, `years: number[]`; `defineModel` for `opponent` (string), `limit` (string) and `year` (string); template is the existing `role="search"` bar from `pages/schedule.vue` (same `border-y-[3px]` classes, `sheet-label`, `sheet-field`), laid out as a responsive grid (stacked on mobile, three columns from `sm`). The Cantidad select has options `25`, `50`, `100` and `ALL` labelled `t("common.todos")`, id `limit`; the Rival select keeps id `opponentFilter`. Year is rendered by `YearSelect` (T021). Until T021 exists render the Año select inline, then swap in T021.
- [X] T014 [US1] In `packages/frontend/src/components/pages/schedule/ScheduleSections.vue` change the `limit` prop to `number | null` and render the note only when `limit !== null && sec.count >= limit`.
- [X] T015 [US1] In `packages/frontend/src/pages/schedule.vue`: delete `const LIMIT = 50`; add a `limit` filter to `useUrlFilters` as `{ kind: "enum", allowed: ["25","50","100","ALL"], defaultValue: "50", allValue: "ALL" }` (ensure `defaultValue` makes `50` the omitted value and `ALL` is written to the URL); compute `limitNumber = limit.value === "ALL" ? null : Number(limit.value)`; in `list()` send `...(limitNumber !== null ? { limit: limitNumber } : {})`; `watch([opponentFilter, limit], () => refresh())`; replace the inline filter bar with `<ScheduleFilters>`; pass `:limit="limitNumber"` to `ScheduleSections`. Run T009-T011 and confirm they pass.

**Checkpoint**: count dropdown works end to end, year not yet.

---

## Phase 5: User Story 2 - Filter the schedule by year (Priority: P1)

**Goal**: an "Año" select (Todos first, then years with games, newest first) filters both sections to that calendar year.

**Independent Test**: year cases in `schedule-filters.test.ts` pass; `quickstart.md` UI step 4.

### Tests (write first, must fail)

- [X] T016 [P] [US2] Create `packages/frontend/src/components/ui/__tests__/YearSelect.test.ts`: renders `Todos` (value `""`) first then the given years in the given order; selecting a year updates `v-model`; selecting Todos sets `""`; associates the visible label with the select through `id`/`for`; renders only Todos when `years` is empty.
- [X] T017 [P] [US2] Create `packages/frontend/src/composables/__tests__/useGameYears.test.ts`: calls `GET /api/v1/games/years` once, returns `years` as `number[]` newest first, and returns `[]` when the call fails or `data` is missing.
- [X] T018 [P] [US2] Extend `packages/frontend/src/pages/__tests__/schedule-filters.test.ts`: the mock for `/api/v1/games/years` returns `{ data: [2026, 2025] }`; `select#year` offers Todos, 2026, 2025; choosing 2025 sends `year: "2025"` (or `2025`, match the implementation and assert consistently) on all three requests and refreshes; choosing Todos sends no `year` key; year combined with a rival sends both.

### Implementation

- [X] T019 [P] [US2] Create `packages/frontend/src/composables/useGameYears.ts`: `useAsyncData("schedule-years", () => $api<{ data: number[] }>("/api/v1/games/years").catch(() => ({ data: [] })))` (SSR enabled so the URL value can be validated on first paint), returning `{ years: ComputedRef<number[]>, loaded: ComputedRef<boolean> }`. Follow `useStatisticsAvailableYears.ts` for style; the key differs from `statistics-available-years` so caches never mix.
- [X] T020 [P] [US2] Add any further i18n key needed by YearSelect in `packages/frontend/i18n/locales/es.json` (reuse `schedule.anio` and `common.todos`; add nothing if not needed).
- [X] T021 [US2] Create `packages/frontend/src/components/ui/YearSelect.vue`: props `years: number[]`, `label?: string` (falls back in a `computed` to `t("schedule.anio")`, because prop defaults cannot call `t()`), `id?: string` (default `"year"`); `defineModel<string>()`; template is `<label>` with `sheet-label` span and a `select.sheet-field` containing `<option value="">{{ t("common.todos") }}</option>` followed by one option per year. Replace the inline Año select in `ScheduleFilters.vue` (T013) with it. Make T016 pass.
- [X] T022 [US2] In `packages/frontend/src/pages/schedule.vue`: call `useGameYears()`; add a `year` filter to `useUrlFilters` as `{ kind: "id", allowed: () => (loaded ? years.map(String) : undefined), allValue: "" }`; in `list()` add `...(year.value ? { year: Number(year.value) } : {})`; extend the watcher to `watch([opponentFilter, limit, year], () => refresh())`; pass `years` to `ScheduleFilters` and `:filtered="!!opponentFilter || !!year"` to `ScheduleSections`. Make T017 and T018 pass.

**Checkpoint**: both filters work together.

---

## Phase 6: User Story 4 - Shareable filter links (Priority: P2)

**Goal**: `limit` and `year` follow the spec 024 rules (populate on load, sync both ways, omit defaults, drop invalid values).

**Independent Test**: URL cases in `schedule-filters.test.ts` pass; `quickstart.md` UI steps 5-7.

### Tests (write first, must fail)

- [X] T023 [US4] Extend `packages/frontend/src/pages/__tests__/schedule-filters.test.ts` with URL cases (reuse the `route`/`replaceSpy` helpers): `?limit=100&year=2025` populates both controls and the first request carries `limit: 100` and the year; `?limit=ALL` shows Todos and sends no `limit`; choosing `50` removes `limit` from the URL and choosing `25` writes `limit=25` and `ALL` writes `limit=ALL`; choosing the year Todos removes `year`; `?limit=7` falls back to `50` and the param is removed; `?year=banana` and `?year=1999` (not in the loaded list) are removed from the URL and requests carry no `year`; a valid year with no games stays; opponent and view params are untouched by changes to the new filters.

### Implementation

- [X] T024 [US4] Make T023 pass by fixing any gap in the filter definitions in `packages/frontend/src/pages/schedule.vue` (T015, T022). The hold-until-loaded behaviour for `year` mirrors `opponentFilter`; confirm the first server render requests the games only after the years list resolved, so no flash of unfiltered data occurs. Change `useUrlFilters` only if a real defect is found, and cover it with a test in `packages/frontend/src/composables/__tests__/`.

---

## Phase 7: Polish & Cross-Cutting

- [X] T025 [P] Update `CHANGELOG.md` (root, under `[Unreleased]`), `packages/cms/CHANGELOG.md` and `packages/frontend/CHANGELOG.md` with: schedule count and year filters; `limit` absent/empty returns all games on `GET /games` and `year` param; new `GET /games/years`. Do not bump versions.
- [X] T026 [P] Document the new endpoint and the `limit`/`year` semantics in `packages/cms/docs/API_ARCHITECTURE_OVERVIEW.md` (games section) if it lists game endpoints; otherwise skip and note it.
- [X] T027 [P] Update `specs/035-schedule-filters/spec.md` status from Draft to Implemented once everything below is green.
- [X] T028 Run the full gates: `npm run lint:all`, `npm run test:all`, `npm run build:all`; confirm 80%+ coverage on new files.
- [X] T029 Manual QA per `quickstart.md` UI steps against `https://localhost.ministrosfc.com:5103/schedule` (Claude in Chrome per AGENTS.md; the user signs in, read-only checks, check narrow layouts with same-origin iframes). Also confirm `/statistics/years` UI dropdowns do not list a scheduled-only year.
- [X] T030 Confirm AGENTS.md already contains the `page`/`limit` naming rule (FR-015) and that no new `maxCount`, `max_count` or similar identifier exists: `grep -rniE "maxCount|max_count" packages specs/035-schedule-filters` returns only the AGENTS.md rule text.

---

## Dependencies & Execution Order

- Phase 1 first. T002 must finish before T007 is merged (it guards the default change).
- US3 (T003-T008) blocks every frontend phase.
- US1 (T009-T015) → US2 (T016-T022) → US4 (T023-T024). US2 builds on `ScheduleFilters.vue` and the `schedule.vue` wiring from US1; US4 only adds assertions over both.
- Within a phase: tests (fail) → implementation; T004 before T005-T007; T013 before T015; T019 and T021 before T022.
- Polish after all stories.

### Parallel Opportunities

- US3: T003 and T004 together.
- US1: T009, T010, T011, T012 together (different files).
- US2: T016, T017, T018, T019, T020 together.
- Polish: T025, T026, T027 together.

## Implementation Strategy

1. **MVP**: Phases 1, 3 and 4 (API plus the count dropdown). This already removes the hardcoded 50 and ships on its own.
2. Add US2 (year) next, then US4 (URL hardening).
3. Polish, QA, then a PR to `develop` (no per-PR version bump).
4. Commit with the `git-commit` skill, one conventional commit per scope (`feat(cms)`, `feat(frontend)`, `docs`).
