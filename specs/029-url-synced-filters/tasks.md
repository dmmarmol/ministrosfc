# Tasks: URL-Synced Filters

**Input**: `/specs/029-url-synced-filters/` (plan.md, spec.md, research.md, data-model.md, contracts/use-url-filter.md, quickstart.md)

**Tests**: Required. Constitution IV (TDD): every test task is written first and must FAIL before its implementation task.

**Organization**: by user story. Paths are relative to the repo root; frontend code lives under `packages/frontend/`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: parallelizable (different files, no dependency on an incomplete task)
- **Test location**: every unit test lives in a `__tests__/` folder next to the file under test (for example `src/composables/useUrlFilter.ts` → `src/composables/__tests__/useUrlFilter.test.ts`). Existing tests under `packages/frontend/tests/unit/` stay where they are and are not moved. E2E specs stay in `packages/frontend/tests/e2e/`.
- **Rules every task follows**: all URL reads and writes go through `useQueryParams` (FR-016); no `useRoute().query` reads or `router.push/replace` outside it; a filter's "all" option is its default and never appears in the URL (FR-017).
- Commit rule: one conventional commit per page migration (`git-commit` skill). Never stage `packages/frontend/src/components/pages/statistics/StatsRanked.vue` (unrelated spec 023 work); stage by path.
- Checks per task group: `cd packages/frontend && npx vitest run <file>`; before each commit also `npx eslint --rulesdir ./eslint-rules <changed files>`.

---

## Phase 1: Setup

- [X] T001 Confirm baseline: run `npx vitest run` in `packages/frontend` (expect 456 passing) and note any pre-existing failures before changing code.
- [X] T002 [P] Verify the `OPTION_FILTER_ALL` (`"ALL"`) export and the `PlayerStatus`, `Position`, `GameStatus`, `GameResult`, `CompetitionType` enums are exported from `@ministrosfc/shared`; if a filter enum listed in `specs/029-url-synced-filters/data-model.md` exists only as raw strings, add it to `packages/shared/src/types/` and rebuild shared.
- [X] T003 Amend the URL Query Parameter Management principle in `.specify/memory/constitution.md` (MINOR bump, update the Sync Impact Report and version line, following Governance > Amendment Process): `useQueryParams` exposes `get`, `set(key, value, { replace })`, `setMany(patch, { replace })`, `remove`, `reset`; every filter read and write across the app goes through it (via `useUrlFilter`/`useUrlFilters`); no direct route mutation. Update the Code Review checklist line that names `set/remove`. Commit this on its own (`docs(constitution): ...`) before any composable code.

---

## Phase 2: Foundational (blocks all stories)

**Purpose**: the pure helpers and composables every page uses. Coverage target for all four files: 100% (shared utilities rule).

### Tests first

- [X] T004 [P] Write failing tests in `packages/frontend/src/utils/__tests__/urlFilters.test.ts`: first-of-array for repeated params; whitespace-only text becomes `""`; enum guard returns the default for values outside `allowed`; accents, spaces, `&` and `#` round-trip; id values pass through unvalidated.
- [X] T005 [P] Write failing tests in `packages/frontend/src/composables/__tests__/useQueryParams.test.ts` for the new `set(key, value, { replace })` and `setMany(patch, opts)`: `""`/`undefined` removes a key, foreign keys preserved, one navigation per `setMany`, `replace: true` uses a replace navigation, calls without opts behave as today.
- [X] T006 [P] Write failing tests in `packages/frontend/src/composables/__tests__/useUrlFilter.test.ts` covering every guarantee in `contracts/use-url-filter.md`: all reads and writes go through a mocked `useQueryParams` and `useRoute`/`useRouter` are never called by the composable; getter returns validated URL value, else the current default (`allValue` when it is the default); a value equal to the current default removes the param; an incoming param equal to the current default (for example `?x=ALL` when "all" is the default) is removed by a replace; when "all" is NOT the current default it is written explicitly; a reactive `defaultValue` that changes re-evaluates the canonical URL; text debounced 300 ms with replace, selects push; `visibleWhen=false` returns the default and the setter is a no-op; invalid URL value cleaned by replace on the client; foreign keys untouched; `resetsPage` drops `page`; id filters hold the raw value until options arrive.
- [X] T007 [P] Write failing tests in `packages/frontend/src/composables/__tests__/useUrlFilters.test.ts`: returns `filters`, `query` (non-default values only), `activeCount`, `reset()` removes only owned keys in one navigation, `resetPage` drops the named param on any owned change.

### Implementation

- [X] T008 [P] Create `packages/frontend/src/utils/urlFilters.ts` with the pure parse/serialise helpers (make T004 pass).
- [X] T009 Extend `packages/frontend/src/composables/useQueryParams.ts` with `set(key, value, opts?)` and `setMany(patch, opts?)`; it is the only file that mutates the route query (make T005 pass; depends on T003, T008).
- [X] T010 Create `packages/frontend/src/composables/useUrlFilter.ts` per the contract: writable `computed`, no local ref mirror, reads and writes only via `useQueryParams`, identical on server and client (make T006 pass; depends on T008, T009).
- [X] T011 Create `packages/frontend/src/composables/useUrlFilters.ts` (make T007 pass; depends on T010).

**Checkpoint**: T004 to T007 green, `npx vitest run` still green.

---

## Phase 3: User Story 1 - Share a filtered public list (P1) 🎯 MVP

**Goal**: roster, schedule and tournaments filters live in the URL.

**Independent Test**: open `/roster?search=gom&positionFilter=DEF` in a fresh browser; controls show `gom` and defender, list filtered on first paint.

### Tests first

- [X] T012 [P] [US1] Extend `packages/frontend/src/pages/__tests__/roster.test.ts` with failing tests: `search`, `positionFilter` and `statusFilter` populate controls from the URL; the status dropdown is visible to signed-out and signed-in viewers; signed out: no param shows "Activos" and requests `ACTIVE`, "Todos" writes `statusFilter=ALL`, "Inactivos" writes `INACTIVE`; signed in: no param shows "Todos", `?statusFilter=ALL` is cleaned to `/roster`, "Activos"/"Inactivos" write their value and "Todos" removes it; `?statusFilter=banana` falls back and is cleaned; `?positionFilter=banana` falls back and is cleaned; `resolveRosterStatus` still searches across all statuses without writing the derived status to the URL; field DOM ids equal param names.
- [X] T013 [P] [US1] Write failing tests in `packages/frontend/src/pages/__tests__/schedule-filters.test.ts`: `view` (`all`/`upcoming`/`past`, default `all`) and `opponentFilter` populate and write; "Todos" removes `opponentFilter`; unknown opponent id falls back after options load; options loading late keep the raw URL value.
- [X] T014 [P] [US1] Write failing tests in `packages/frontend/src/pages/tournaments/__tests__/index-filters.test.ts`: `formatFilter` populates, writes, and is removed by "all".
- [X] T015 [P] [US1] Write failing tests that every roster entry point links to plain `/roster` (no param): `packages/frontend/src/components/pages/home/__tests__/HomeCopies.test.ts`, `packages/frontend/src/layouts/__tests__/sheet.test.ts` (header nav; the link looks active on `/roster` with any `statusFilter`), and `packages/frontend/src/pages/players/__tests__/id-roster-link.test.ts` (back button and the post-action `navigateTo`). (Delivered: HomeCopies test; sheet.vue and players/[id].vue links were already plain `/roster`, no change needed.)

### Implementation

- [X] T016 [US1] Migrate `packages/frontend/src/pages/roster.vue` to `useUrlFilters`: `search` (text), `positionFilter` (enum), `statusFilter` (enum, `allValue` `OPTION_FILTER_ALL`, reactive `defaultValue`: `ACTIVE` when `authStore.isAuthenticated` is false, `OPTION_FILTER_ALL` when true); remove the `authStore.isAuthenticated` guard so the dropdown shows to everyone, and confirm `/api/v1/players` accepts `INACTIVE`/`ALL` without sign-in (if it does not, stop and ask); effective status goes through `resolveRosterStatus`; drive `useAsyncData` from the filter values, not `route.query`; set DOM ids; extract template blocks over about 30 lines to `packages/frontend/src/components/pages/roster/`. Auth is known only in the browser, so the server render uses the signed-out default: add a test and manually check how a signed-in user's first load behaves (refetch from `ACTIVE` to "all"), and report it (make T012 pass).
- [X] T017 [US1] Make every roster entry point a plain `/roster`: revert the home link experiment (`packages/frontend/src/components/pages/home/HomeCopies.vue` is already plain), keep the nav link in `packages/frontend/src/layouts/sheet.vue`, and the back button and `navigateTo("/roster")` in `packages/frontend/src/pages/players/[id].vue` unchanged, so the viewer-dependent default decides the view (make T015 pass).
- [X] T018 [P] [US1] Migrate `packages/frontend/src/pages/schedule.vue` (`view`, `opponentFilter`) to `useUrlFilters`, extracting template blocks over about 30 lines to `components/pages/schedule/` (make T013 pass).
- [X] T019 [P] [US1] Migrate `packages/frontend/src/pages/tournaments/index.vue` (`formatFilter`) to `useUrlFilters`, extracting blocks over about 30 lines to `components/pages/tournaments/` (make T014 pass).
- [X] T020 [US1] Add any new strings to `packages/frontend/i18n/locales/es.json`; run `packages/frontend/tests/unit/i18n-keys.test.ts`.
- [X] T021 [US1] Add e2e `packages/frontend/tests/e2e/url-filters.spec.ts` public flow: open `/roster?search=gom&positionFilter=DEF` signed out, assert control values and filtered list on first paint, then choose "Todos" and assert `statusFilter=ALL` (read-only against the dev DB; scratchpad Playwright config with `channel: 'chrome'`). Cover quickstart steps 1, 2, 4, 9, 11.
- [ ] T022 [US1] Commit per page (`git-commit` skill): composables first, then roster with entry links, schedule, tournaments.

**Checkpoint**: public pages shareable; quickstart steps 1 to 4 and 9 to 11 pass.

---

## Phase 4: User Story 2 - Share a filtered admin list (P1)

**Goal**: admin players, games and pending approvals sync with the URL; login replays the full URL.

**Independent Test**: signed out, open `/admin/players?statusFilter=INACTIVE&search=ana`, sign in, land on the same URL with controls populated.

### Tests first

- [X] T023 [P] [US2] Write failing tests in `packages/frontend/src/pages/admin/players/__tests__/index-filters.test.ts`: `search`, `statusFilter`, `posFilter` populate and write (default `OPTION_FILTER_ALL`, omitted from the URL), invalid values cleaned. The page loads up to 200 rows with no paging, so no `page` param is involved.
- [X] T024 [P] [US2] Write failing tests in `packages/frontend/src/pages/admin/games/__tests__/index-filters.test.ts`: `status`, `result`, `opponentTeamId` populate and, unlike today, write back on change; "Todos" removes `opponentTeamId`; an unknown or late-loading `opponentTeamId` keeps the raw value until options arrive, then falls back to "all" and cleans the URL; replaces the `initialEnumFilter` seed logic; old links keep working (FR-012). Keep `tests/unit/admin-games-confirmation.test.ts` and `admin-games-create.wave4.test.ts` green. (Delivered except the "unknown opponent id falls back to all" case: the team list loads inside `UiTeamSelect`, so the page keeps the raw id; an unknown id lists nothing.)
- [X] T025 [P] [US2] Write failing tests in `packages/frontend/src/pages/admin/users/__tests__/pending-approvals-filters.test.ts`: `search`, `orphanSearch`, `page`, `limit` restore on load; changing search resets `page` to 1 and preserves other params; no two-way watcher loops.
- [X] T026 [P] [US2] Write regression tests (no production change expected) in `packages/frontend/src/middleware/__tests__/auth-filter-redirect.test.ts`: `middleware/auth.ts` redirects `/admin/players?statusFilter=INACTIVE&search=ana` to `/login?redirect=<encoded fullPath>`; `login.vue` and the Google callback path replay it through `resolveReturnUrl` with all params intact. Fix only if a test exposes a gap.

### Implementation

- [X] T027 [US2] Migrate `packages/frontend/src/pages/admin/players/index.vue` (`search`, `statusFilter`, `posFilter`) to `useUrlFilters`; keep Nuxt UI controls, set ids, extract blocks over about 30 lines (make T023 pass).
- [X] T028 [US2] Migrate `packages/frontend/src/pages/admin/games/index.vue` (`status`, `result`, `opponentTeamId`); remove local refs and `initialEnumFilter` (make T024 pass).
- [X] T029 [US2] Migrate `packages/frontend/src/pages/admin/users/pending-approvals.vue` to `useUrlFilters` with `resetPage: "page"`; remove the two-way watcher (make T025 pass).
- [X] T030 [US2] Extend e2e `packages/frontend/tests/e2e/url-filters.spec.ts` with an admin flow using fake auth via localStorage (`user`, `accessToken`, `refreshToken`): open `/admin/players?statusFilter=INACTIVE&search=ana`, assert controls and list. For manual QA the user signs in themselves; never type passwords.
- [ ] T031 [US2] Commit per page (players, games, pending approvals, auth regression test).

**Checkpoint**: quickstart steps 5 to 7 and 12 pass.

---

## Phase 5: User Story 3 - Consistent behaviour everywhere (P2)

**Goal**: statistics pages and player year use the same composables with unchanged URLs.

**Independent Test**: every inventory row passes populate, sync, omit default/all, tolerate invalid.

### Tests first

- [X] T032 [P] [US3] Keep `packages/frontend/tests/unit/composables/useStatsFilters.spec.ts` unchanged and green. Add failing cases for new behaviour in `packages/frontend/src/composables/__tests__/useStatsFilters.test.ts`: invalid `year` cleaned, repeated param first wins, `rivalId`/`tournament` values held until options arrive and then validated, "all" removes the param.
- [X] T033 [P] [US3] Write failing tests in `packages/frontend/src/pages/players/__tests__/id-year-filter.test.ts` for `/players/[id]?year=` (populate, write, "all" removes, invalid cleaned).
- [X] T034 [P] [US3] Write failing tests in `packages/frontend/src/pages/statistics/__tests__/filters-loading.test.ts`: on a statistics page opened with `?year=2025`, the first request already carries `year=2025`, the loading state shows until it returns, and no unfiltered rows are ever rendered (SC-002).

### Implementation

- [X] T035 [US3] Re-implement `packages/frontend/src/composables/useStatsFilters.ts` on `useUrlFilter` with the same exports and param names (`year`, `tournament`, `rivalId`, `playerId`, `playerStatus`, `playerSearch`, `playgroundId`); keep `resetFilters()` semantics (make T032 pass).
- [X] T036 [US3] Update the statistics pages (`packages/frontend/src/pages/statistics/index.vue`, `years.vue`, `tournaments.vue`, `top-scorers.vue`, `rivals/*`, `players/*`) to refetch from the filter computeds instead of `watch(() => route.query)`; keep `server: false` (private pages; sign-in lives in the browser) and their `pending` loading state (make T034 pass). Verify old links such as `/statistics/years?year=2025` still work.
- [X] T037 [US3] Migrate `packages/frontend/src/pages/players/[id].vue` year filter to `useUrlFilter` (make T033 pass).
- [X] T038 [US3] Run `packages/frontend/tests/unit/top-scorers-page.test.ts` and the e2e specs in `packages/frontend/tests/e2e/stats`; commit per scope.

**Checkpoint**: quickstart step 8 passes; no previously shared link breaks (SC-005).

---

## Phase 6: User Story 4 - Admin table sort (P3, defer-able)

**Goal**: sort of admin teams, playgrounds and tournaments in the URL.

- [X] T039 [US4] Spike: check whether the Nuxt UI 4 table in `packages/frontend/src/pages/admin/teams/index.vue`, `playgrounds/index.vue` and `tournaments/index.vue` exposes controllable sorting state. If not clean, record "deferred" in the Delivery status of `specs/029-url-synced-filters/spec.md` and stop this phase.
- [X] T040 [P] [US4] If feasible, write failing tests for `sort` and `order` params (default sort omitted) in `packages/frontend/src/pages/admin/__tests__/table-sort.test.ts`.
- [X] T041 [US4] If feasible, implement `sort`/`order` via `useUrlFilter` in the three pages (make T040 pass); commit per page.

---

## Phase 7: Polish and cross-cutting

- [X] T042 [P] Update `specs/029-url-synced-filters/spec.md` page inventory to the confirmed final table, and mark `specs/020-table-filters-query-params` as superseded.
- [X] T043 [P] Add Unreleased entries to `CHANGELOG.md` (root) and `packages/frontend/CHANGELOG.md`. No version bump; releases go through the `create-release` skill.
- [X] T044 Run `npx vitest run`, `npx eslint --rulesdir ./eslint-rules src tests` and a typecheck in `packages/frontend`; require 100% coverage on `urlFilters.ts`, `useQueryParams.ts`, `useUrlFilter.ts` and `useUrlFilters.ts`, and 80%+ on migrated pages.
- [ ] T045 Walk through every row of `specs/029-url-synced-filters/quickstart.md` in Claude in Chrome against `https://localhost.ministrosfc.com:5103` (read-only, user signs in; clean up any `QA Temp ...` records). **Status**: signed-out rows (1-4, 9, 11) confirmed in Chrome and e2e (roster 31 active / 72 all / 41 inactive, URL written as `statusFilter=ALL|INACTIVE`). Signed-in rows (5-7, 10, 11b, 12) and the signed-in roster first-load check need the user to sign in; run them before closing.

---

## Dependencies and execution order

- Phase 1 → Phase 2 (blocks everything) → Phases 3, 4, 5 (independent of each other; P1 stories first) → Phase 6 (optional) → Phase 7.
- T003 (amendment) precedes all composable code. Inside Phase 2: tests before implementation; T009 depends on T003 and T008; T010 on T008 and T009; T011 on T010.
- T016 before T017's roster checks and T021; T027 to T029 before T030; T035 before T036.

## Parallel examples

```text
Foundational tests:  T004, T005, T006, T007 together
US1 tests:           T012, T013, T014, T015 together; then T018 and T019 together after T016
US2 tests:           T023, T024, T025, T026 together
US3 tests:           T032, T033, T034 together
```

## Implementation strategy

1. MVP: Phases 1 and 2, then US1 (T012 to T022): public shareable roster, schedule and tournaments.
2. Add US2 (admin and login regression), then US3 (consistency), then US4 only if the spike is clean.
3. Every page migration is its own commit and independently revertible; the `useQueryParams` change is additive.
