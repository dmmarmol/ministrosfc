---

description: "Task list for Automatic Player Status Calculation (spec 025)"
---

# Tasks: Automatic Player Status Calculation

**Input**: Design documents from `/specs/025-player-status-auto-calculation/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/player-status.md](./contracts/player-status.md), [contracts/settings.md](./contracts/settings.md), [quickstart.md](./quickstart.md)

**Tests**: REQUIRED. The constitution mandates TDD (Principle IV, 80%+ coverage on new code), so in every phase the test tasks come first and MUST be seen failing before the implementation tasks start.

**Organization**: grouped by user story (US1 to US5 from spec.md). Foundational work that every story needs is in Phase 2.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US5; omitted in Setup, Foundational and Polish
- Paths are relative to the repository root

## Path Conventions

npm-workspaces monorepo: `packages/shared/src`, `packages/cms/{src,prisma,tests}`, `packages/frontend/{src,tests,i18n}`.

---

## Phase 1: Setup

**Purpose**: confirm a working baseline before changing anything

- [X] T001 Start the local stack and confirm a green baseline: `npm run docker:up`, `npm run gen:prisma`, `npm run test:all`, `npm run lint:all` (record any pre-existing failures so they are not blamed on this feature)
- [X] T002 [P] Read `packages/cms/docs/API_ARCHITECTURE_OVERVIEW.md` and `.claude/rules/` and note the layering rules (routes, services, models, middleware, `types/<domain>/`) the tasks below must respect

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: schema, shared types, settings registry and the pure rule. Every story depends on these.

**⚠️ CRITICAL**: no user story work can begin until this phase is complete

### Tests first

- [X] T003 [P] Write failing unit tests for the pure rule `isActiveByAppearances(appearances, minActiveGames)` and `selectWindowGames` in `packages/cms/tests/unit/PlayerStatusRule.test.ts`: appearances 0, 1, 2, 3, 4 against minimums 1 to 4 (`>=`, so 2 of 4 is active at minimum 2); fewer than 4 completed games; ties on `date` broken by `createdAt desc`; SCHEDULED, IN_PROGRESS and CANCELLED excluded; a game completed out of order still sorts by `date`
- [X] T004 [P] Write failing unit tests for the settings registry and validation in `packages/cms/tests/unit/SettingsService.test.ts`: `AppSetting.getValueOrDefault` returns the default 2 when no row and the stored value otherwise; 0, 5, 2.5, "a", null and undefined rejected by `SettingsService.set`; 1 and 4 accepted; unknown key rejected with `SETTING_NOT_FOUND`
- [X] T005 [P] Write failing tests in `packages/cms/tests/integration/player-status-mode.test.ts`: a registered player created by an admin has `statusMode = AUTO`; a guest created by an admin, by guest signup (`ParticipationService`) and through any `ProfileService` path has `statusMode = MANUAL`; `AppSetting` rows round-trip a JSON value

### Implementation

- [X] T006 Add `enum PlayerStatusMode { AUTO MANUAL }`, `Player.statusMode PlayerStatusMode @default(AUTO)` with `@@index([statusMode])`, and `model AppSetting { key String @id @db.VarChar(100); value Json; updatedAt DateTime @updatedAt; updatedById String? }` (relation to `User`, `onDelete: SetNull`) in `packages/cms/prisma/schema.prisma`
- [X] T007 Create the migration `packages/cms/prisma/migrations/20261201120000_player_status_mode_app_settings/migration.sql` via `npx prisma migrate dev --name player_status_mode_app_settings` (run from `packages/cms`), then edit the SQL to add `UPDATE "Player" SET "statusMode" = 'MANUAL' WHERE "playerType" = 'GUEST'` after the column is added; run `npm run gen:prisma` (depends on T006)
- [X] T008 [P] Add `PlayerStatusMode` enum, `PlayerStatusSelection` (`PlayerStatus | "AUTO"` helper type) and an optional `statusMode` on `Player` (admin responses only; do NOT add it to `PlayerPublic`) in `packages/shared/src/types/player.ts`; add `statusMode?: PlayerStatusMode` to `PlayerUpdateDTO`
- [X] T009 [P] Create `packages/shared/src/types/settings.ts` with `AppSettingKey` enum (`PLAYERS_MIN_ACTIVE_GAMES = "players.minActiveGames"`), `APP_SETTING_DEFINITIONS` registry (`type: "integer"`, `default: 2`, `min: 1`, `max: 4`), `PLAYER_STATUS_WINDOW_GAMES = 4`, `AppSettingDTO` and `UpdateAppSettingResponse` (shape in `contracts/settings.md`); export from `packages/shared/src/types/index.ts`; rebuild shared (`npm run build -w @ministrosfc/shared`)
- [X] T010 [P] Create `packages/cms/src/types/settings/{index,queries,responses}.ts` (Zod `updateSettingBodySchema` built from the registry, `SettingKeyParams`, response DTO re-exports) and `packages/cms/src/types/players/{index,queries,internal}.ts` (`playerStatusChangeSchema`: `{ statusMode: "MANUAL", status } | { statusMode: "AUTO" } | { status }` legacy; `RecalculationResult`, `WindowAppearanceRow`); re-export both barrels from `packages/cms/src/types/index.ts`
- [X] T011 [P] Add error codes `SETTING_NOT_FOUND` and `PLAYER_STATUS_AUTO_NOT_ALLOWED` to `packages/cms/src/utils/error-codes.ts`
- [X] T012 Create `packages/cms/src/models/AppSetting.ts` (`findByKey`, `findAll`, `upsert(key, value, updatedById, tx?)`, `getValueOrDefault(key)` reading the registry default from `@ministrosfc/shared`) (depends on T006). `PlayerStatusService` reads the minimum through this model, never through `SettingsService`, so the dependency direction is `SettingsService → PlayerStatusService → AppSetting model` with no cycle
- [X] T013 Create `packages/cms/src/services/SettingsService.ts` with `list()`, `get(key)` and `set(key, value, userId)` that validates against the registry and stores the value; it does NOT trigger recalculation yet (T042 adds that, once `PlayerStatusService` exists); make T004 pass (depends on T009, T010, T011, T012)
- [X] T014 Create `packages/cms/src/services/PlayerStatusService.ts` containing the pure `isActiveByAppearances` and `selectWindowGames`, plus `recalculate(reason, tx?)` and `recalculateSafely(reason)`: read the minimum with `AppSetting.getValueOrDefault`; load ids of the 4 latest COMPLETED games (`date desc, createdAt desc`); one `groupBy playerId` on `GameParticipant` with `confirmationStatus = CONFIRMED` and non-null `playerId` in those games; two `updateMany` calls limited to `statusMode = AUTO` and `playerType = REGISTERED` and to rows whose value would change; `recalculate` accepts an optional Prisma transaction client and runs every query on it; it returns `{ toActive, toInactive }` and the caller invalidates player and statistics caches only after commit (a `invalidateCachesIfChanged(result)` helper); log `{ reason, windowGameIds, minActiveGames, toActive, toInactive }` at `info`; `recalculateSafely` opens its own transaction, invalidates after commit, catches and logs at `error`, and never throws; make T003 pass (depends on T008, T012)
- [X] T015 Make T005 pass: set `statusMode` at every player-creation site from `playerType` (registered = `AUTO`, `GUEST` = `MANUAL`): `packages/cms/src/services/PlayerService.ts`, the guest-signup paths in `packages/cms/src/services/ParticipationService.ts`, and `packages/cms/src/models/Player.ts`; first check whether `packages/cms/src/services/ProfileService.ts` actually creates players (it references `GUEST`) and, if it does, set the mode there too, otherwise leave it untouched (depends on T007). Hiding `statusMode` from public reads moves to T059

**Checkpoint**: schema migrated, shared types built, the rule and settings service unit-tested and green

---

## Phase 3: User Story 1 - Status follows recent participation automatically (Priority: P1) 🎯 MVP

**Goal**: every AUTO registered player's status is recalculated right after any game transitions to COMPLETED.

**Independent Test**: with Auto players and four completed games, complete a fifth and verify each status matches "at least the minimum of the last 4 team games" (quickstart scenario 1).

### Tests for User Story 1 ⚠️ write first, see them fail

- [X] T016 [P] [US1] Integration test in `packages/cms/tests/integration/player-status-recalculation.test.ts`: completing a game via `PATCH /api/v1/games/:id` with `status = COMPLETED` updates statuses (2 of 4 becomes ACTIVE, 1 of 4 becomes INACTIVE, a player who just reached 2 becomes ACTIVE); it triggers even when no scores are sent; SCHEDULED, IN_PROGRESS and CANCELLED transitions do NOT recalculate; running twice changes nothing
- [X] T017 [P] [US1] Unit tests in `packages/cms/tests/unit/GameStatusTransitionJob.test.ts` (extend the existing file): `recalculateSafely("game-transition-job")` is called exactly once when `toCompleted.count > 0` (even for several games in one run) and not when it is 0; a throwing recalculation does not stop the job
- [X] T018 [P] [US1] Unit tests in `packages/cms/tests/unit/GameService.test.ts` (extend): `updateGame` calls `recalculateSafely("game-completed")` only when the previous status is not COMPLETED and the saved status is COMPLETED; a failing recalculation does not fail the update (FR-017); `addParticipantToGame` and `removeParticipantFromGame` trigger `recalculateSafely("game-participants-changed")` when the game is COMPLETED and not otherwise. In `packages/cms/tests/unit/ParticipationService.test.ts` (extend): `adminModifyParticipant`, `signupParticipant` and `removeParticipant` trigger it only when the game is COMPLETED
- [X] T019 [P] [US1] Edge-case tests in `packages/cms/tests/unit/PlayerStatusService.test.ts`: guests and MANUAL players untouched; a player with no history becomes INACTIVE; fewer than four completed games; participant rows with `playerId = null` ignored (a deleted or merged player); idempotent second run reports `toActive: 0, toInactive: 0`; the minimum is read when the run starts (changing the stored value between two runs changes the result of the second); `recalculate` inside a transaction that rolls back leaves statuses unchanged

### Implementation for User Story 1

- [X] T020 [US1] Hook `PlayerStatusService.recalculateSafely("game-completed")` into `packages/cms/src/services/GameService.ts` `updateGame`, comparing `currentGame.status` with the saved status, before `GameService.invalidateCache()`; independent of the score-based `recalculateStats` condition (depends on T014, T016, T018)
- [X] T021 [US1] Hook `recalculateSafely("game-transition-job")` once after the batch in `packages/cms/src/jobs/GameStatusTransitionJob.ts` when `toCompleted.count > 0` (depends on T014, T017)
- [X] T022 [US1] Hook `recalculateSafely("game-participants-changed")`, only when the game is COMPLETED, into `GameService.addParticipantToGame` and `removeParticipantFromGame` in `packages/cms/src/services/GameService.ts` and into `ParticipationService.removeParticipant` and `adminModifyParticipant` in `packages/cms/src/services/ParticipationService.ts`. Deliberately excluded: `GameService.updateParticipantStats` (does not change attendance) and `ParticipationService.signupParticipant`, `selfUnregister` and `updateParticipationStatus` (they only accept SCHEDULED games, so they can never touch a COMPLETED one) (depends on T014, T018)
- [X] T023 [US1] Run T016 to T019 until green; confirm the log line in `contracts/player-status.md` is emitted (reason, window ids, counts)

**Checkpoint**: User Story 1 works end to end with the default minimum of 2 and no UI changes

---

## Phase 4: User Story 2 - Admin can pin a status manually (Priority: P1)

**Goal**: the admin dropdown offers Activo / Inactivo / Auto; pinned players are never recalculated; choosing Auto recalculates immediately.

**Independent Test**: pin a player to Inactivo while they meet the rule, complete a game and confirm they stay Inactivo; switch to Auto and confirm Activo (quickstart scenario 2).

### Tests for User Story 2 ⚠️ write first, see them fail

- [X] T024 [P] [US2] Integration tests in `packages/cms/tests/integration/player-status-endpoint.test.ts` for `PATCH /api/v1/players/:id/status` per `contracts/player-status.md`: `MANUAL`+`ACTIVE`/`INACTIVE` sets both fields; `AUTO` recalculates immediately and returns the new status; `MANUAL` without `status` is 400; `AUTO` with `status` is 400; legacy `{ status }` is MANUAL; `AUTO` on a guest is 422 `PLAYER_STATUS_AUTO_NOT_ALLOWED`; DT on a non-guest is 403; DT on a guest with MANUAL works; unknown player is 404; a failed recalculation returns 500 and leaves the mode unchanged
- [X] T025 [P] [US2] Integration tests added to `packages/cms/tests/integration/player-crud.test.ts`: `POST /players` and `PATCH /players/:id` accept `statusMode`; `MANUAL` requires `status`; registered default is AUTO; guest is forced to MANUAL; `statusMode` is present in Editor+ reads
- [X] T026 [P] [US2] Integration test in `packages/cms/tests/integration/player-status-endpoint.test.ts`: a MANUAL player keeps its status after a game completes while an AUTO player with identical history changes (FR-007, SC-003). This test needs the US1 trigger (T020) merged
- [X] T027 [P] [US2] Vitest component test `packages/frontend/src/components/pages/admin/players/__tests__/PlayerStatusSelectionSelect.test.ts`: exactly three options with Spanish labels "Activo", "Inactivo", "Auto"; maps `{ status, statusMode }` to the selected option and back; `AUTO` shows the resulting status badge; emits `{ status, statusMode }` for each choice
- [X] T028 [P] [US2] Frontend tests: (a) `packages/frontend/src/utils/__tests__/player-status.test.ts` for the pure mappers `toStatusSelection({ status, statusMode })` and `fromStatusSelection(selection)` (ACTIVE+MANUAL ↔ ACTIVE, INACTIVE+MANUAL ↔ INACTIVE, AUTO ↔ AUTO); (b) extend `packages/frontend/src/composables/__tests__/usePlayers.test.ts` for the new `updatePlayerStatusSelection(id, selection)`: sends `PATCH /api/v1/players/:id/status` with `{ statusMode: "AUTO" }` or `{ statusMode: "MANUAL", status }`, returns the updated player and surfaces the 422 guest error; (c) update `packages/frontend/src/components/pages/admin/players/__tests__/PlayerForm.photo.test.ts` (or add `PlayerForm.status.test.ts`): the submitted `FormData` carries `statusMode`, and carries `status` only when `statusMode = MANUAL`; editing an existing AUTO player preselects Auto

### Implementation for User Story 2

- [X] T029 [US2] Extend `PlayerService` in `packages/cms/src/services/PlayerService.ts` with `setStatusSelection(id, { statusMode, status? })` that updates mode and status in one transaction, rejects `AUTO` for `playerType = GUEST`, then calls the throwing `PlayerStatusService.recalculate("player-set-auto")` for `AUTO`; keep `deactivatePlayer`/`reactivatePlayer` as thin MANUAL wrappers (depends on T014, T024)
- [X] T030 [US2] Update the `PATCH /:id/status` handler and `playerStatusSchema` use in `packages/cms/src/routes/players.ts` to the body in `contracts/player-status.md`, importing the schema from `packages/cms/src/types/players/queries.ts`; keep the DT-guests-only guard; log `{ playerId, statusMode, status, adminId }` (depends on T010, T029)
- [X] T031 [US2] Accept `statusMode` in the multipart create and PATCH schemas and in `PlayerService.create/update` in `packages/cms/src/routes/players.ts` and `packages/cms/src/services/PlayerService.ts`; `status` required only for MANUAL; guests forced to MANUAL (depends on T029)
- [X] T032 [P] [US2] Add i18n keys to `packages/frontend/i18n/locales/es.json`: `common.auto` ("Auto"), `admin.players.statusSelection.label`, `.placeholder`, `.autoHint` (for example "El estado se calcula según los últimos partidos"); reuse `common.activo` and `common.inactivo`
- [X] T033 [US2] First create `packages/frontend/src/utils/player-status.ts` with the pure mappers `toStatusSelection` and `fromStatusSelection` (make the mapper tests in T028 pass), then create `packages/frontend/src/components/pages/admin/players/PlayerStatusSelectionSelect.vue` using them (props: `status`, `statusMode`; emits `update:status`, `update:statusMode`; all text via `t()`; renders `UiPlayerStatusBadge` next to the select while Auto is selected). Do NOT modify `packages/frontend/src/components/ui/Player/Status/Select.vue` (depends on T027, T032)
- [X] T034 [US2] Wire the status change in the frontend through one place: reuse the mappers from `packages/frontend/src/utils/player-status.ts` created in T033 (no duplicated mapping logic), add `updatePlayerStatusSelection(id, selection)` to `packages/frontend/src/composables/usePlayers.ts` (extends the existing composable; uses `authHeaders()` like its neighbours), and in `packages/frontend/src/components/pages/admin/players/PlayerForm.vue` replace `UiPlayerStatusSelect` with the new select, add `statusMode` to the form state (default `AUTO` for new registered players, current value when editing), append `statusMode` to the `FormData` and `status` only when MANUAL; extend the player form types as needed (depends on T028, T033)
- [ ] T035 [US2] Run T024 to T028 until green (DONE: backend 61 tests and frontend 80 tests pass) and walk quickstart scenario 2 (the manual browser walk needs a signed-in user and is folded into T066)

**Checkpoint**: Stories 1 and 2 both work; the roster stays correct without manual edits and exceptions can be pinned

---

## Phase 5: User Story 3 - Admin configures the minimum games in a settings section (Priority: P2)

**Goal**: Admin-only `/admin/settings` page with the "Cantidad mínima de partidos para que un jugador se considere activo" setting; saving recalculates immediately.

**Independent Test**: change the minimum from 2 to 3, save, and verify Auto players with exactly 2 appearances become Inactivo while pinned players do not change (quickstart scenario 3).

### Tests for User Story 3 ⚠️ write first, see them fail

- [X] T036 [P] [US3] Integration tests in `packages/cms/tests/integration/settings.test.ts` per `contracts/settings.md`: `GET /api/v1/settings` lists the registry with `isDefault: true`; anonymous 401; Editor, DT and Player 403; `PATCH /settings/players.minActiveGames` stores the value, returns `recalculated` counts and flips statuses; 0, 5, 2.5, "a" and a missing value are 400 with the Spanish message; unknown key 404; a failing recalculation returns 500 and the stored value is rolled back; last write wins on two sequential saves
- [X] T037 [P] [US3] Vitest tests `packages/frontend/src/components/pages/admin/settings/__tests__/SettingNumberField.test.ts`: renders the Spanish label from `es.json`; blocks empty, non-integer, below-1 and above-4 values with the Spanish validation message; disables save while invalid or unchanged; emits `save` with the integer
- [X] T038 [P] [US3] Vitest tests `packages/frontend/src/components/pages/admin/settings/__tests__/SettingsList.test.ts`: renders one field per registry entry; save calls the composable, refetches, then shows the Spanish success toast; a server error shows the Spanish error toast and keeps the previous value
- [X] T039 [P] [US3] Vitest tests `packages/frontend/src/composables/__tests__/useAppSettings.test.ts`: loads `GET /api/v1/settings`, saves with `PATCH`, refetches after success, exposes `loading`/`error`
- [X] T040 [P] [US3] Vitest test `packages/frontend/tests/unit/admin-layout-settings-link.test.ts`: the sidebar shows "Configuración" for ADMIN and not for EDITOR/DT; `packages/frontend/src/pages/admin/__tests__/` test that `settings.vue` declares `layout: "admin"`, `middleware: "auth"`, `requiresAuth: true`, `requiresRole: "admin"`

### Implementation for User Story 3

- [X] T041 [US3] Create `packages/cms/src/routes/settings.ts`: `GET /` and `PATCH /:key`, guarded with the Admin access guard from `packages/cms/src/middleware/access-guards.ts` (`authenticate` + `requireRole("ADMIN")` or the existing admin guard), validating with the schemas from `packages/cms/src/types/settings/queries.ts`; mount as `app.use("/api/v1/settings", settingsRouter)` in `packages/cms/src/config/server.ts` (depends on T013, T036)
- [X] T042 [US3] Add `SettingsService.update` (`packages/cms/src/services/SettingsService.ts`), used by the route: it runs `SettingsService.set(..., tx)` and `PlayerStatusService.recalculate("settings-changed", tx)` inside one `prisma.$transaction` for `players.minActiveGames`, so a recalculation failure rolls the value back; caches are invalidated after the commit; returns `{ setting, recalculated }`. `set` stays a pure validate-and-store method (depends on T014, T041)
- [X] T043 [P] [US3] Add i18n keys to `packages/frontend/i18n/locales/es.json` under `admin.settings.*`: `nav` ("Configuración"), `title` ("Configuración"), `description`, `players.minActiveGames.label` ("Cantidad mínima de partidos para que un jugador se considere activo"), `.help`, `.invalid` ("La cantidad mínima de partidos debe ser un número entero entre 1 y 4."), `save`, `saved`, `saveError`, `loadError`; run `packages/frontend/tests/unit/i18n-keys.test.ts`
- [X] T044 [US3] Create `packages/frontend/src/composables/admin/useAppSettings.ts` (fetch, save, refetch, loading and error state; uses the shared `AppSettingDTO`) (depends on T039)
- [X] T045 [P] [US3] Create `packages/frontend/src/components/pages/admin/settings/SettingNumberField.vue` (single-purpose numeric field driven by a registry definition; min/max from `APP_SETTING_DEFINITIONS`; all text via `t()`) (depends on T037, T043)
- [X] T046 [US3] Create `packages/frontend/src/components/pages/admin/settings/SettingsList.vue` (iterates the registry; one field per setting; toast on success/error) (depends on T038, T044, T045)
- [X] T047 [US3] Create `packages/frontend/src/pages/admin/settings.vue` as a routing entry only: `definePageMeta({ layout: "admin", middleware: "auth", requiresAuth: true, requiresRole: "admin" })`, `useHead` title from `t()`, and `<SettingsList />` (depends on T040, T046)
- [X] T048 [US3] Add the "Configuración" link to the sidebar in `packages/frontend/src/layouts/admin.vue`, visible only when `authStore.user.role === UserRole.ADMIN`, label via `t("admin.settings.nav")` (depends on T040, T043)
- [ ] T049 [US3] Run T036 to T040 until green (DONE: backend 30 tests and frontend 75 tests pass) and walk quickstart scenario 3 including Editor access denied (the manual browser walk needs a signed-in user and is folded into T066)

**Checkpoint**: the club can tune the threshold without a code change; the settings page is ready for future entries

---

## Phase 6: User Story 4 - CSV import starts everyone on Auto (Priority: P2)

**Goal**: imported registered players are AUTO and the calculation runs once after a successful import.

**Independent Test**: import a synthetic CSV set and verify all imported registered players are Auto with statuses matching the imported history, and exactly one recalculation logged (quickstart scenario 4).

### Tests for User Story 4 ⚠️ write first, see them fail

- [X] T050 [P] [US4] Integration tests in `packages/cms/tests/integration/import/` (extend the existing import tests, synthetic data only): imported registered players have `statusMode = AUTO` regardless of the CSV status column; imported guests are MANUAL; `recalculate("csv-import")` runs exactly once, after `importApariciones`; a failed import does not call it and changes no statuses
- [X] T051 [P] [US4] Unit test in `packages/cms/tests/unit/csv-import-helpers.test.ts` (or the existing helpers test): `mapPlayerStatus` still maps the CSV value as an initial placeholder, and the import never writes `statusMode = MANUAL` for registered players

### Implementation for User Story 4

- [X] T052 [US4] In `packages/cms/src/services/csv-import/import-jugadores.ts` write `statusMode: AUTO` (registered) or `MANUAL` (guest) on both create and update branches of the upsert, leaving `status` as the placeholder from `mapPlayerStatus` (depends on T050)
- [X] T053 [US4] In `packages/cms/src/services/csv-import/handler.ts` call `PlayerStatusService.recalculate("csv-import")` once after `importApariciones` returns successfully and before the result is returned; surface a failure as an import warning without discarding imported data (depends on T014, T052)
- [X] T054 [P] Create the idempotent backfill `packages/cms/src/jobs/backfill-player-status.ts` (under `src/jobs` because `src/scripts/**` is excluded from the production image build; calls `recalculate("backfill")`, prints `toActive`/`toInactive`, disconnects Prisma and Redis) and register `backfill:player-status` in `packages/cms/package.json`
- [X] T055 [P] Document the post-migration step in `docs/guides/DEPLOYMENT.md` (section 9): run the backfill once on DEV and then on PRO with `flyctl ssh console --app <cms-app> -C "node packages/cms/dist/jobs/backfill-player-status.js"`, that rerunning is safe, and the shell-free alternatives
- [X] T056 [US4] Run T050 and T051 until green; run the backfill twice locally and confirm the second run reports zero changes

**Checkpoint**: historical data and new data follow the same rule from day one

---

## Phase 7: User Story 5 - Public views only display the result (Priority: P3)

**Goal**: nothing changes publicly; "Auto" and `statusMode` never leave the admin.

**Independent Test**: browse roster, statistics and a player page for players in each mode and confirm only Activo/Inactivo appear and filters still work (quickstart scenario 5).

### Tests for User Story 5 ⚠️ write first, see them fail

- [X] T057 [P] [US5] Integration tests in `packages/cms/tests/integration/player-status-public.test.ts`: unauthenticated and Player-role `GET /api/v1/players`, `GET /api/v1/players/:id` and every roster/statistics payload that embeds a player contain NO `statusMode` key; Editor+ reads do; filtering by `status=ACTIVE|INACTIVE` uses the resulting status for both modes
- [X] T058 [P] [US5] Vitest non-regression tests: `packages/frontend/src/pages/admin/players/__tests__/index-filters.test.ts` keeps passing unchanged (list filter still offers Activos/Inactivos/Todos with no Auto); a new test confirms `packages/frontend/src/components/ui/Player/Status/Select.vue` renders only the existing options and public pages do not import `PlayerStatusSelectionSelect`

### Implementation for User Story 5

- [X] T059 [US5] Audit where player rows reach responses (`GET /players` and `/players/:id` leaked; game detail and participants use narrow selects; profile and user endpoints include whole `player` rows) and add the safety net `packages/cms/src/middleware/hide-status-mode.ts`, mounted in `packages/cms/src/config/server.ts` before the routers: `statusMode` is removed from every JSON body unless the caller's Bearer token is EDITOR or ADMIN (public routes never authenticate, so the middleware reads the optional token itself). Unit test `packages/cms/tests/unit/hide-status-mode.test.ts` (depends on T057)
- [ ] T060 [US5] Run T057 and T058 until green (DONE: 14 + 8 backend tests and 6 frontend tests pass) and walk quickstart scenario 5 (the manual browser walk needs a signed-in user and is folded into T066)

**Checkpoint**: all five stories are independently functional and the public surface is unchanged

---

## Phase 8: Polish & cross-cutting concerns

- [X] T061 [P] Playwright E2E `packages/frontend/tests/e2e/player-status-auto.spec.ts` (next to `admin-flow.spec.ts`): Admin changes the minimum in `/admin/settings`, sees an Auto player flip; pins a player and completes a game; skips sign-in by using a pre-authenticated session (never type passwords) (WRITTEN, NOT RUN: it needs a running stack, a seeded database and the `E2E_ADMIN_*` credentials)
- [X] T062 [P] Update `packages/cms/docs/API_ARCHITECTURE_OVERVIEW.md` with the settings endpoints, the extended status endpoint and the `PlayerStatusService` triggers
- [X] T063 [P] Update `[Unreleased]` in `CHANGELOG.md`, `packages/cms/CHANGELOG.md`, `packages/frontend/CHANGELOG.md` and `packages/shared/CHANGELOG.md` (Added: statusMode, auto calculation, `/admin/settings`, backfill script; Changed: CSV import status handling, status endpoint body)
- [X] T064 [P] Update `packages/cms/src/scripts/seed-db.ts` (and `packages/cms/src/scripts/seed-import/transformers/players.ts` if it sets `status`) so seeded registered players get `statusMode: AUTO` and guests `MANUAL`
- [X] T065 Run the full gates: `npm run lint:all`, `npm run build:all`, `npm run test:all`; confirm 80%+ coverage on new CMS and frontend code (DONE 2026-12-01: CMS 870 passed, frontend 659 passed, build complete. Pre-existing and unrelated: lint error `defineAppConfig` in `packages/frontend/src/app.config.ts`, lint parse errors for CMS `src/scripts/**` files excluded from tsconfig, and `role-management.test.ts` failing only in the full CMS run (passes alone, also failed at the baseline). Coverage on new code: CMS 82-100% per file, frontend 96-100% statements)
- [ ] T066 Walk the full [quickstart.md](./quickstart.md) with a signed-in Admin in Claude in Chrome (read-only where possible; prefix any record with `QA Temp` and delete it afterwards); record results in this file (PARTIAL 2026-12-01, signed-in Admin in Claude in Chrome. Verified: sidebar link, `/admin/settings` label/help/value, Guardar disabled while unchanged or invalid, Spanish validation message for 9 and for an empty field, valid value enables save, save toast, new player form defaults to Auto with the hint. FOUND AND FIXED a real bug the unit tests missed: the real `UInput type=number` emits a Number, so `draft.value.trim` crashed the settings field; regression tests with a number-emitting input added in `SettingNumberField.test.ts`. NOT DONE: pin/Auto from the edit form, the list toggle, game completion in the UI, public-page check and the scheduled-job scenario. Side effects on the dev DB to review: minimum-games setting saved as 1 (default is 2, no row existed before), which recalculated 8 real players (INACTIVE->ACTIVE: Nicolas Pandulio, Lucas Garnero, Alexis Flores; ACTIVE->INACTIVE: Juan Perez, Juan Pérez, María González, Marcos Marasco, Amigo de Pandu 4), and one leftover `QA Temp Uno` player. User chose to handle these himself/herself.)
- [ ] T067 Cut the minor release (constitution "Package Version Management", choice A; timing decided on 2026-12-01: after implementation, so the tag lands with the code) with the `create-release` skill once the feature is implemented and green: bump root `package.json` and `package-lock.json` to the next minor, promote `[Unreleased]` in the root and per-package changelogs, commit as `chore(release): X.Y.Z`, and create the annotated tag `vX.Y.Z` on that commit (depends on T063, T065, T066)

---

## Dependencies & execution order

### Phase dependencies

- **Setup (1)** → **Foundational (2)** → user stories → **Polish (8)**
- Foundational blocks every story; T014 (`PlayerStatusService`) is used by US1 to US4.
- Dependency direction in the CMS: `SettingsService → PlayerStatusService → AppSetting model` (no cycles); frontend: `PlayerForm` and the select use `utils/player-status.ts` and `usePlayers().updatePlayerStatusSelection`.

### Story dependencies

- **US1 (P1)**: needs Phase 2 only. This is the MVP.
- **US2 (P1)**: needs Phase 2; can run in parallel with US1 (different files except `GameService` is only touched by US1). Its endpoint and UI work needs only Phase 2, but the integration test T026 (a pinned player survives a completed game) needs the US1 trigger T020 merged, so run T026 after US1.
- **US3 (P2)**: needs Phase 2; independent of US1 and US2 on the backend; the page can ship before them but its effect is only visible once US1 is in.
- **US4 (P2)**: needs Phase 2 (T014) and is independent of US1 to US3.
- **US5 (P3)**: verification story; run after US2 (and the serializers touched by it).

### Within each story

1. Tests first and failing, 2. models/services, 3. routes/hooks, 4. frontend, 5. green run and quickstart scenario.

### Parallel opportunities

- Phase 2: T003, T004, T005, T008, T009, T010, T011 in parallel; then T012; after it T013 and T014 can run in parallel (T014 reads settings through the `AppSetting` model, not `SettingsService`).
- After Phase 2: US1, US3 and US4 backends can proceed in parallel by different people; US2 frontend (T027, T028, T032) alongside US3 frontend (T037 to T040, T043).
- Polish: T061 to T064 in parallel; T067 (release) is last and needs T063, T065 and T066.

```bash
# Example: Phase 2 tests together
Task: T003 PlayerStatusRule.test.ts
Task: T004 SettingsService.test.ts
Task: T005 player-status-mode.test.ts
```

---

## Implementation strategy

### MVP first (User Story 1)

1. Phase 1 and Phase 2.
2. Phase 3 (US1): statuses follow participation with the default minimum of 2.
3. Stop and validate quickstart scenario 1; run the backfill locally.

### Incremental delivery

1. US1 → automatic statuses (MVP).
2. US2 → admin can pin exceptions (ship together with US1 if possible, since without the override the rule is not acceptable per the spec).
3. US3 → configurable minimum and settings page.
4. US4 → import and backfill, required before the production release.
5. US5 → public non-regression check and Polish.

### Release notes

The migration and the backfill (T007, T054, T055) must ship together; run the backfill once after `prisma migrate deploy` on DEV, validate, then on PROD (see `promote-to-prod`).
