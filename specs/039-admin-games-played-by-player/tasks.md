---

description: "Task list for 039-admin-games-played-by-player"
---

# Tasks: Admin Player Edit with Games Played

**Input**: Design documents from `/specs/039-admin-games-played-by-player/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/player-games.md, quickstart.md

**Tests**: Included. The constitution requires TDD (Principle IV): write each test first and see it fail before the implementation task.

**Organization**: grouped by user story. Paths are repository-relative. `frontend` = `packages/frontend`, `cms` = `packages/cms`, `shared` = `packages/shared`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 games list (P1) · US2 edit position and stats per game (P1) · US3 single save at top right (P1) · US4 players-list status filter bug (P2)

---

## Phase 1: Setup

- [ ] T001 Confirm the baseline is green before changing anything: `npm run gen:prisma` then `npm test --workspace @ministrosfc/shared`, `npm test --workspace @ministrosfc/cms -- player` and `npm test --workspace @ministrosfc/frontend -- admin/players`; note any failure that already exists so it is not blamed on this feature. **Open: the test suites were not run locally (CI runs them, per the owner); nothing to compare against yet.**

---

## Phase 2: Foundational (blocks US1, US2 and US3)

**Purpose**: shared contracts, validation schemas, the confirmed-games query and the reusable "Cantidad" select.

- [X] T002 [P] Write tests in `shared/src/types/__tests__/player-games.test.ts`: `GamesSort` has exactly `NEWEST = "desc"` and `OLDEST = "asc"`; the exported contract types compile against sample rows (a `PlayerGameRow` with `position: null`, a `PlayerGameUpdate` with only `gameId`)
- [X] T003 Create `shared/src/types/player-games.ts` per data-model.md (`GamesSort`, `PlayerGameRow`, `PlayerGamesQuery` with `limit?: 25 | 50 | 100 | typeof OPTION_FILTER_ALL`, `PlayerGameUpdate`, `PlayerGamesResponse`) and export it from `shared/src/types/index.ts`; keep enums over literals, reuse `Position`, `GameStatus` and `OPTION_FILTER_ALL`; then run `npm run build --workspace @ministrosfc/shared`
- [X] T004 [P] Write tests in `cms/tests/unit/PlayerGamesSchemas.test.ts`: `playerGamesQuerySchema` accepts `limit` 25, 50, 100 and `ALL` (also as strings from the query string), defaults `limit` to 50 and `sort` to `desc`, rejects `limit=10`, `limit=0`, `sort=up`; `playerGamesUpdateSchema` accepts a row with only `gameId`, accepts `position: null`, rejects stats that are negative, decimal or not numbers ("integers, `>= 0`"), rejects a duplicate `gameId`, rejects a non-uuid `gameId`, rejects an unknown position
- [X] T005 Add `playerGamesQuerySchema` and `playerGamesUpdateSchema` (plus the inferred types) to `cms/src/types/players/queries.ts` and re-export them from `cms/src/types/players/index.ts`, to satisfy T004 (constitution VII: schemas live in `types/<domain>/queries.ts`, not inline in the route); the games field is a JSON string in the multipart body, so export a small parser that turns the string into the validated array (invalid JSON = 400 `VALIDATION_ERROR`)
- [X] T006 [P] Write tests in `cms/tests/unit/GameParticipant.confirmedByPlayer.test.ts`: `findConfirmedByPlayer(playerId, { limit, sort })` returns only `CONFIRMED` participations; with 5 games and `limit: 3` it returns the 3 most recent games, ordered by `sort` (`desc` newest first, `asc` oldest first, same 3 games in both); games with the same date keep a stable order by game id; `limit: "ALL"` returns every confirmed game; `total` counts all confirmed games, not the returned ones; PENDING (`NOT_RESPONDED`) and `DECLINED` participations are never returned
- [X] T007 Implement `findConfirmedByPlayer` in `cms/src/models/GameParticipant.ts` (select the most recent N by `game.date desc, game.id desc`, then order for display; join the game's `slug`, `date`, `status`, scores and `opponentTeam.name`; use `ConfirmationStatus.CONFIRMED` from `@ministrosfc/shared`), to satisfy T006
- [X] T008 [P] Write tests in `frontend/src/components/ui/__tests__/LimitSelect.test.ts`: renders a `<select>` with options 25, 50, 100 and "Todos" (value `ALL`), label "Cantidad" through `t()`, emits `update:modelValue` on change, default `"50"`; and extend `frontend/src/components/pages/schedule/__tests__/ScheduleFilters.test.ts` so it still finds the "Cantidad" control with id `limit` after the extraction
- [X] T009 Extract the schedule's `<select id="limit">` block into `frontend/src/components/ui/LimitSelect.vue` (`UiLimitSelect`, `defineModel<string>({ default: "50" })`, `id` prop defaulting to `limit`, `sheet-field` styling kept) and use it from `frontend/src/components/pages/schedule/ScheduleFilters.vue` with no visual or behavior change, to satisfy T008

**Checkpoint**: contracts, schemas, query and shared select ready.

---

## Phase 3: User Story 1 - See every game a player has played (P1) 🎯 MVP

**Goal**: the player edit page shows the confirmed games list in a white box (right column on large screens, below the form on small ones) with "Cantidad" and sort dropdowns; the creation page shows nothing.

**Independent Test**: quickstart scenarios 1, 2 and 3 (read-only list, order, Cantidad, creation page has no box).

### Tests for User Story 1 ⚠️ write first, see them fail

- [X] T010 [P] [US1] Write tests in `cms/tests/unit/PlayerService.games.test.ts`: `PlayerService.listPlayerGames(playerId, query)` throws 404 `PLAYER_NOT_FOUND` for an unknown player, maps model rows to `PlayerGameRow` (numbers default to 0 when stored `null`), returns `meta { total, limit, sort }`
- [X] T011 [P] [US1] Write integration tests in `cms/tests/integration/player-games-list.test.ts` for `GET /api/v1/players/:id/games`: 401 without a token, 403 for a role below EDITOR, 200 for EDITOR and ADMIN, 400 for an invalid `limit` or `sort`, 404 for an unknown player, only CONFIRMED games are returned, `Cache-Control: private, no-store`, default order newest first, `?sort=asc` reverses it
- [X] T012 [P] [US1] Write tests in `frontend/src/composables/__tests__/usePlayerGames.test.ts` (fetch part): calls `GET /api/v1/players/:id/games` with `limit` and `sort`, exposes `rows`, `total`, `pending` and `error`, refetches when `limit` or `sort` change, `limit` of `ALL` is sent as `ALL`
- [X] T013 [P] [US1] Write tests in `frontend/src/components/pages/admin/players/__tests__/PlayerGamesFilters.test.ts`: shows the "Cantidad" select (via `UiLimitSelect`) and an order select with "Más recientes primero" and "Más antiguos primero" (newest first is the default); changing either emits the matching update event
- [X] T014 [P] [US1] Write tests in `frontend/src/components/pages/admin/players/__tests__/PlayerGamesPanel.test.ts`: renders inside a white box (`bg-white`) with the filters heading above the rows; one row per game in the given order; each row has a link to `/admin/games/<gameId>` (use the id route the admin games table already links to) with the opponent name and date; shows the empty message when there are no rows; shows a loading state while `pending`; shows an error alert when `error` is set
- [X] T015 [P] [US1] Write tests in `frontend/src/pages/admin/players/__tests__/edit-games-layout.test.ts`: the edit page renders the games panel next to the form on large screens (`lg:grid-cols` two-column layout) and after the form on small ones; `create.vue` does not render the panel

### Implementation for User Story 1

- [X] T016 [US1] Add `listPlayerGames` to `cms/src/services/PlayerService.ts` (404 `PLAYER_NOT_FOUND` via the existing `createError`/`ErrorCode`, calls `GameParticipantModel.findConfirmedByPlayer`, maps to `PlayerGameRow`), to satisfy T010
- [X] T017 [US1] Add `GET /:id/games` to `cms/src/routes/players.ts` before `/:id`: `authenticate`, `requireRole("EDITOR")`, `validate(uuidSchema, "params")`, `validate(playerGamesQuerySchema, "query")`, `setCacheControl(res, "private, no-store")`, respond `{ data, meta }`, to satisfy T011
- [X] T018 [US1] Create `frontend/src/composables/usePlayerGames.ts` (fetch only for now): takes `playerId`, reads `limit` and `sort` filters through `useUrlFilters` (`defineUrlFilter` enum, `limit` default `"50"` with `OPTION_FILTER_ALL`, `sort` default `GamesSort.NEWEST`, defaults never written to the URL, constitution VI), uses `useAsyncData` with a key that includes both, types from `@ministrosfc/shared`, to satisfy T012
- [X] T019 [P] [US1] Create `frontend/src/components/pages/admin/players/PlayerGamesFilters.vue` (v-models `limit` and `sort`; `UiLimitSelect` + a native select styled like the admin filters) to satisfy T013
- [X] T020 [US1] Create `frontend/src/components/pages/admin/players/PlayerGamesPanel.vue` (white box, filters heading, list, empty/loading/error states with `UAlert`, rows rendered by a read-only version of `PlayerGameRow` for now) and `frontend/src/components/pages/admin/players/PlayerGameRow.vue` (link + position label via `PositionDisplayName` + four stats as text), to satisfy T014
- [X] T021 [US1] Add the Spanish messages to `frontend/i18n/locales/es.json` under `adminPlayerGames.*`: `titulo`, `vacio`, `cargando`, `error`, `orden`, `masRecientes`, `masAntiguos`, `goles`, `asistencias`, `amarillas`, `rojas`, `posicion`, `sinPosicion`; shared words stay under `common.*`; `frontend/tests/unit/i18n-keys.test.ts` must pass
- [X] T022 [US1] Wire `frontend/src/pages/admin/players/[id]/edit.vue`: widen the container from `max-w-xl` to a `grid gap-6 lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)]` layout with the form on the left and `PlayerGamesPanel` on the right (below on small screens); keep the page a wiring file and call `usePlayerGames(id)` once; `create.vue` is not touched, to satisfy T015

**Checkpoint**: US1 works read-only and is independently demoable.

---

## Phase 4: User Story 2 - Edit position and stats per game (P1)

**Goal**: each row has the position dropdown and four number inputs; edits are held as pending changes (drafts), validated, and survive "Cantidad"/order changes.

**Independent Test**: quickstart scenarios 6 and 9 (drafts survive filters, invalid stats blocked), plus scenario 4's row edits once US3 saves.

### Tests for User Story 2 ⚠️

- [X] T023 [P] [US2] Extend `frontend/src/composables/__tests__/usePlayerGames.test.ts` (drafts part): `setDraft(gameId, patch)` overlays the fetched row; a draft equal to the fetched value is dropped (not dirty); drafts survive a `limit` or `sort` change and a refetch; `dirty` is true only when a draft differs; `payload()` returns only changed rows with only the changed fields (`position: null` kept as `null`); `discard()` clears every draft; `hasInvalid` is true when any draft stat is negative, decimal or empty
- [X] T024 [P] [US2] Extend `frontend/src/components/pages/admin/players/__tests__/` with `PlayerGameRow.test.ts`: renders `UiPositionSelect` bound to the row position and emits `update:draft` with the new position (including clearing it to `null`); renders four number inputs (goals, assists, yellow, red) with `min="0"` and `step="1"`; typing a negative number, a decimal or leaving it empty marks the input invalid and shows the row message; a valid change emits the integer
- [X] T025 [P] [US2] Extend `PlayerGamesPanel.test.ts`: the panel passes each row's draft overlay to its row and forwards `update:draft`; changing `limit` in the filters emits without clearing drafts
- [X] T026 [P] [US2] Write tests in `cms/tests/unit/PlayerService.updateGames.test.ts`: `PlayerService.updatePlayer(id, dto, photo, games)` writes only the listed games' participations and changes nothing else; a `gameId` where the player has no CONFIRMED participation throws 404 and writes nothing; a stat that makes the sum of player goals exceed `homeTeamScore` throws 400 with "Los goles de los jugadores superan los goles de Ministros." and writes nothing (player fields included); a goals value above 0 on a game with no team score throws 400; `position: null` resets the participation position to the player's default; after a COMPLETED game changes, `PlayerStatusService.recalculateSafely("game-participants-changed")` is called once and the player and game caches are invalidated; when the second of two rows fails, the first is rolled back
- [X] T027 [P] [US2] Write integration tests in `cms/tests/integration/player-games-update.test.ts` for `PATCH /api/v1/players/:id` with `games`: ADMIN with player fields + games stores both; EDITOR with only `games` succeeds (200); EDITOR with any player field or a photo gets 403 and nothing is written; invalid JSON or an invalid row returns 400; duplicate `gameId` returns 400; unknown game returns 404; the response is the updated player

### Implementation for User Story 2

- [X] T028 [US2] Export the lineup check from `cms/src/services/GameService.ts` (or move `assertValidLineup` and its messages to a small shared helper the two services import; do not copy it) so `PlayerService` can run it per affected game
- [X] T029 [US2] Extend `PlayerService.updatePlayer` in `cms/src/services/PlayerService.ts` with an optional `games: PlayerGameUpdate[]` argument: load the affected games with their participants, merge each change, run the lineup check per game, then write the player fields and every participation inside one `prisma.$transaction`; validate everything before the first write; after commit invalidate `PlayerService` and `GameService` caches and call `PlayerStatusService.recalculateSafely("game-participants-changed")` once if any COMPLETED game changed; reuse `Position` and `ConfirmationStatus` from `@ministrosfc/shared`, to satisfy T026
- [X] T030 [US2] Change `PATCH /:id` in `cms/src/routes/players.ts` to `requireRole("EDITOR")`, parse the optional `games` multipart field with the T005 parser, and return 403 (`FORBIDDEN`, "No tenés permisos suficientes.") when the caller is not ADMIN and the request carries any player field or a photo; pass `games` to `PlayerService.updatePlayer`, to satisfy T027
- [X] T031 [US2] Add drafts to `frontend/src/composables/usePlayerGames.ts`: `drafts` map keyed by game id, `setDraft`, `rowsWithDrafts`, `dirty`, `hasInvalid`, `payload()`, `discard()`; drafts are never cleared by a refetch; immutability (replace the map, no in-place edits), to satisfy T023
- [X] T032 [US2] Make `PlayerGameRow.vue` editable: `UiPositionSelect` (existing component, same dropdown as the game page) and four `UInput type="number"` fields with `min=0` and `step=1`, whole numbers only, inline error through `t()`; emits `update:draft`; keep the game link, to satisfy T024
- [X] T033 [US2] Update `PlayerGamesPanel.vue` to pass drafts through and forward `update:draft` and `discard`, to satisfy T025
- [X] T034 [P] [US2] Add the extra messages to `frontend/i18n/locales/es.json` under `adminPlayerGames.*`: `statEntera` ("Ingresá un número entero de 0 o más."), `golesSuperan`, `cambiosPendientes`

**Checkpoint**: rows are editable with drafts; nothing is stored yet.

---

## Phase 5: User Story 3 - One save at the top right (P1)

**Goal**: Cancelar and Guardá los cambios move to the title row; the single button saves the player and every changed game atomically; Cancelar discards; failures keep edits; Eliminar stays.

**Independent Test**: quickstart scenarios 4, 5, 7, 8 and 10.

### Tests for User Story 3 ⚠️

- [X] T035 [P] [US3] Extend `frontend/src/components/pages/admin/players/__tests__/PlayerForm.status.test.ts` or add `PlayerForm.header.test.ts`: with `formId="player-form"` and `hideSubmit` the form has that `id` and renders no submit button; without them (create page) it still renders its own submit button and the existing tests pass
- [X] T036 [P] [US3] Write tests in `frontend/src/pages/admin/players/__tests__/edit-save.test.ts`: the title row shows "Editar Jugador", Cancelar and Guardá los cambios at the right (`GameFormHeader` with `formId="player-form"`, `cancelTo="/admin/players"`), no submit button at the bottom of the form; Eliminar is still inside the form for admins and hidden for non-admins; submitting sends one `PATCH /api/v1/players/:id` containing the form data and `games` with only changed rows; success navigates to `resolveReturnUrl(returnUrl, "/admin/players")`; failure shows the error, keeps every draft and form value and does not navigate; the save button is disabled and shows the saving label while in flight and cannot submit twice; Cancelar (link) leaves without any request; an editor-only save (no player field changed) sends only `games`
- [X] T037 [P] [US3] Add a test in `frontend/src/composables/__tests__/usePlayerGames.test.ts`: `payload()` is empty (`undefined`) when nothing is dirty so the page sends no `games` field

### Implementation for User Story 3

- [X] T038 [US3] Add `formId?: string` and `hideSubmit?: boolean` props to `frontend/src/components/pages/admin/players/PlayerForm.vue` (bind `id` on the `<form>`, hide the bottom submit button when `hideSubmit`; the `buttons` slot with Eliminar stays; `create.vue` unchanged), to satisfy T035
- [X] T039 [US3] In `frontend/src/pages/admin/players/[id]/edit.vue` replace the `<h2>` with `GameFormHeader` (`title`, `submitLabel="Guardá los cambios"` through `t()`, `formId="player-form"`, `cancelTo` from `returnUrl` with fallback `/admin/players`, `loading`, `disabled` while the player loads); build the PATCH body from the form data plus `JSON.stringify(games)` only when dirty; keep the overlay and error paragraph; on success call `resolveReturnUrl`, on failure leave drafts untouched; admin-only fields: when the user is not admin send only `games`, to satisfy T036 and T037
- [X] T040 [US3] Move the strings used by this page to `t()`: header title, submit label, saving label, error fallback ("No se pudo guardar el jugador.") under `adminPlayerForm.*` in `frontend/i18n/locales/es.json`; `GameFormHeader` already takes labels as props, and if its saving label key is game-specific, move it to `common.guardando` and update its tests

**Checkpoint**: US1 + US2 + US3 complete; quickstart scenarios 1 to 10 pass.

---

## Phase 6: User Story 4 - Players list status filter (P2)

**Goal**: with "Todos los estados" the admin list shows ACTIVE and INACTIVE players; Activos and Inactivos still filter.

**Independent Test**: quickstart scenario 11.

### Tests for User Story 4 ⚠️

- [X] T041 [P] [US4] Extend `frontend/src/pages/admin/players/__tests__/index-filters.test.ts`: with no `statusFilter` in the URL the request to `/api/v1/players` carries `status=ALL` (`OPTION_FILTER_ALL`), the select shows "Todos los estados", and both ACTIVE and INACTIVE players are rendered; `?statusFilter=ACTIVE` sends `status=ACTIVE`; going back to all sends `status=ALL` again; a reload with `?statusFilter=INACTIVE` sends `status=INACTIVE`
- [X] T042 [P] [US4] Confirm with a CMS integration test in `cms/tests/integration/player-crud.test.ts` (extend) that `GET /api/v1/players?status=ALL` returns both statuses and that a missing `status` still means ACTIVE (guards the unchanged default)

### Implementation for User Story 4

- [X] T043 [US4] Fix `frontend/src/pages/admin/players/index.vue`: always send `status` (`statusFilter.value`, including `OPTION_FILTER_ALL`) instead of dropping it, and keep `createTruthyObject` for the other keys; no CMS change, to satisfy T041

**Checkpoint**: all four stories work.

---

## Phase 7: Polish & cross-cutting

- [ ] T044 [P] Run the full gates: `npm run test:all`, `npm run build:all`, and `npm run lint:all` compared with the baseline from T001 (new lint errors only); check coverage of new files is at least 80%. **Done locally: `build:all` passes; `lint:all` reports no errors in any file this branch changed (the existing errors predate it). Open: `test:all` and the coverage check are left to CI.**
- [X] T045 [P] Update changelogs: root `CHANGELOG.md` `[Unreleased]` (Added: games list on the admin player page, per-game edits, single save, "Cantidad"/order controls; Fixed: players list status filter), and `packages/cms/CHANGELOG.md`, `packages/frontend/CHANGELOG.md`, `packages/shared/CHANGELOG.md` with their parts
- [X] T046 [P] Document the endpoint in `cms/docs/API_ARCHITECTURE_OVERVIEW.md` (new `GET /players/:id/games`, `games` field and role split on `PATCH /players/:id`) and mention the new components in `docs/` only if a guide already lists admin player components
- [x] T047 Walk through every scenario in `specs/039-admin-games-played-by-player/quickstart.md` with Claude in Chrome against `https://localhost.ministrosfc.com:5103` (the user signs in; read-only unless a scenario needs an edit; clean up any `QA Temp ...` records) and tick the result. **Walked on 2026-12-05 against the dev database; scenarios 1 (except the pending/declined check), 2, 3, 4, 5, 6, 8, 9, 11 and 12 pass; 7 (stop the CMS) and 10 (editor role, no editor account) were not run; every edited value was restored. Scenario 12 found a bug (saving games did not clear the cached statistics), fixed in `PlayerService.afterGameChanges` and re-verified.**
- [x] T048 Mark the tasks done in this file and re-run `/speckit.analyze` if the plan changed during implementation. **Marked; the plan did not change (the unsaved-changes guard and the shared UI pieces were added on top, documented in `docs/guides/UNSAVED_CHANGES.md`).**

---

## Dependencies & Execution Order

- **Phase 1** first. **Phase 2** blocks US1, US2 and US3 (T003 before T005/T010 onward; T007 before T016; T009 before T019).
- **US1** (Phase 3) can ship alone as the MVP (read-only list).
- **US2** depends on US1's panel and row (T020) and on Phase 2; the CMS part (T026–T030) is independent of the frontend part (T023–T025, T031–T034) and can run in parallel with it.
- **US3** depends on US2 (drafts and the `games` write); T038 and T035 only need Phase 2.
- **US4** is independent of everything else and can be done at any time after T001.
- **Polish** last.

## Parallel Opportunities

- Phase 2 tests T002, T004, T006, T008 run together; implementations T003, T005, T007, T009 follow their tests.
- US1 tests T010–T015 run together; T019 runs beside T018.
- US2 CMS (T026, T027) and frontend (T023, T024, T025) tests run together; T034 runs beside any implementation.
- US4 (T041–T043) can be done by a second person at the same time as US1.

## Implementation Strategy

1. **MVP**: Setup, Foundational, US1 (read-only list). Demo, then continue.
2. Add US2 (edit with drafts, CMS write path) and US3 (single save and header) as one deliverable, because editing without the single save would leave edits with nowhere to go.
3. Ship US4 whenever convenient; it is a standalone fix and can go first if the list bug is urgent.
4. Finish with Polish, the quickstart walk-through and the changelogs. Commit per scope with the `git-commit` skill (one logical group per commit).
