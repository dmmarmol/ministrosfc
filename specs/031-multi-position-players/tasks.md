---

description: "Task list for Multi-Position Players (spec 031)"
---

# Tasks: Multi-Position Players

**Input**: Design documents from `/specs/031-multi-position-players/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md), [quickstart.md](./quickstart.md)

**Tests**: REQUIRED. The constitution mandates TDD (Principle IV, 80%+ coverage on new code), so in every phase the test tasks come first and MUST be seen failing before the implementation tasks start.

**Organization**: grouped by user story (US1 to US5 from spec.md). Foundational work that every story needs is in Phase 2.

**Status**: 64 of 65 tasks done. T065 (manual walkthrough with a signed-in user) is open. The Playwright spec (T061) is written but has not been run. Where the build differs from these tasks, the task text was updated in place and the full list of deviations is in [plan.md](./plan.md#deviations-from-the-first-plan-as-built). Work added after the first pass: the seed-import fix (T035), the position name in the opened group, and `setCacheControl` (no browser caching in development).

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
- [X] T002 [P] Read `packages/cms/docs/API_ARCHITECTURE_OVERVIEW.md` and `.claude/rules/cms-backend.md` and note the layering rules (routes, services, models, middleware, `types/<domain>/`) that the tasks below must respect

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: shared vocabulary, schema, access guard and appearance-position seeding that every story builds on

**CRITICAL**: no user story work starts until this phase is complete

### Shared types and grouping

- [X] T003 [P] Write failing Jest test `packages/shared/src/types/__tests__/position-group.test.ts`: `positionGroupOf` returns a group for every `Position` value (iterate `Object.values(Position)`); GK is goalkeeper; CB, RB, LB are defenders; RWB, LWB, DMF, CMF, AMF, RMF, LMF are midfielders; SS, CF, RWF, LWF are forwards; unknown or null input returns `null`
- [X] T004 Add `PositionGroup` enum (`GOALKEEPER`, `DEFENDER`, `MIDFIELDER`, `FORWARD`), `POSITION_GROUP: Record<Position, PositionGroup>` (exhaustive) and `positionGroupOf()` to `packages/shared/src/types/player.ts`, plus `currentPosition: Position | null` (derived, read-only) on the shared `Player` interface; make T003 pass
- [X] T005 [P] Create `packages/shared/src/types/player-positions.ts` with `PositionCount`, `PositionGroupCount`, `GoalkeeperRecord` and `PlayerPositionsResponse` exactly as in data-model.md, and export it from `packages/shared/src/types/index.ts`
- [X] T006 [P] Update `packages/shared/src/types/game-participant.ts`: add `position: Position | null` to `GameParticipant` and to `RosterEntry` (appearance position; `player.position` stays the default), add `ParticipantPositionUpdateDTO { position: Position | null }`, and change the guest signup `position` from `string | null` to `Position | null`
- [X] T007 Build the shared package (`npm run build -w @ministrosfc/shared`) and fix any compile errors in `cms` and `frontend` caused by the new required fields

### Schema and migration

- [X] T008 Add `position Position?` to `model GameParticipant` and `@@index([playerId, position])` in `packages/cms/prisma/schema.prisma` (data-model: nullable, existing `Position` enum, `Player.position` untouched)
- [X] T009 Generate the migration with `cd packages/cms && npx prisma migrate dev --name participant_position`, then edit `packages/cms/prisma/migrations/<timestamp>_participant_position/migration.sql` to add the backfill: `UPDATE "GameParticipant" gp SET "position" = p."position" FROM "Player" p WHERE gp."playerId" = p."id" AND p."position" IS NOT NULL`; run `npm run gen:prisma`
- [X] T010 [P] Verify the backfill with a SQL check script `packages/cms/prisma/checks/participant-position-backfill.sql` run against a scratch database seeded before the migration (not an integration test, which cannot see the pre-migration state): appearances of a player with a default get that default, appearances of a player without one stay null; then change `Player.position` and confirm existing appearances are unchanged; record the commands and expected output in `specs/031-multi-position-players/quickstart.md`

### Reusable access-guard middleware

- [X] T011 [P] Write failing Jest unit test `packages/cms/tests/unit/access-guards.test.ts` for `requireEditorAccess` and `requireAdminAccess`: no `Authorization` header gives 401; malformed header, bad signature and expired token give 401 (expired uses `TOKEN_EXPIRED`); a PLAYER token gives 403 on both; an EDITOR token calls `next` for the editor guard and gets 403 on the admin guard; an ADMIN token passes both; `req.user` is populated from the verified token only; the chain does not call `next` on rejection
- [X] T012 Create `packages/cms/src/middleware/access-guards.ts` exporting `requireEditorAccess` and `requireAdminAccess`, each a single middleware array composed from the existing `authenticate` (`middleware/auth.ts`) and `requireRole` (`middleware/rbac.ts`) so a route declares one guard and no inline auth code; add a short doc comment saying how other admin routes adopt it; make T011 pass (do not change existing routes in this feature)

### Appearance position seeding (model layer)

- [X] T013 [P] Write failing unit tests in `packages/cms/tests/unit/GameParticipantModel.test.ts`: `createParticipant` without an explicit position copies `Player.position`; with an explicit position uses it (including `null`); a player with no default gives a null position
- [X] T014 Update `createParticipant` in `packages/cms/src/models/GameParticipant.ts` to resolve and store the position (explicit value, else the player's default), include `position` in `getParticipants` selects, and add `updatePosition(participantId, position)`; make T013 pass

**Checkpoint**: shared types compile, schema migrated, guards tested, seeding works. Stories can start.

---

## Phase 3: User Story 1 - Admin sets a player's position per game (Priority: P1)

**Goal**: appearances are seeded with the default position and editors/admins can change one appearance's position in any game status, behind the token-secured guard.

**Independent Test**: add a player whose default is forward to a game, `PATCH` the participant to GK in a scheduled, in-progress, completed and cancelled game; each saves, other games are unchanged, and unauthenticated, expired-token and player requests are rejected.

### Tests for User Story 1 (write first, confirm failing)

- [X] T015 [P] [US1] Extend `packages/cms/tests/unit/ParticipationService.test.ts`: self signup, proxy signup and guest signup create the appearance with the player's default position (guest: the body `position`), and `RosterEntry.position` is the appearance position
- [X] T016 [P] [US1] Extend `packages/cms/tests/unit/GameService.test.ts`: `addParticipantToGame` seeds the default position when no position is given and uses the given position (or the default when `null`) when one is passed; `updateParticipantPosition` updates the position, accepts `null`, throws `NOT_FOUND` (404) when the participant is not in the game, and allows every `GameStatus`
- [X] T017 [P] [US1] Create `packages/cms/tests/integration/participant-position.test.ts` for `PATCH /api/v1/games/:gameId/participants/:participantId/position`: 200 for EDITOR and ADMIN in SCHEDULED, IN_PROGRESS, COMPLETED and CANCELLED games; 401 with no token, a malformed token and an expired token; 403 with a PLAYER token; 400 for an invalid UUID or a value outside the `Position` enum; 404 for a participant of another game; the stored position is unchanged after every rejected request; other games' appearances are untouched
- [X] T018 [US1] Extend `packages/cms/tests/integration/participant-position.test.ts` (or `game-crud.test.ts`) for `POST /api/v1/games/:gameId/participants/:participantId`: without a body the appearance gets the player's default; with `{ "position": "GK" }` it gets GK; `{ "position": null }` falls back to the default; an invalid value gives 400 and creates nothing; 401 without a token and 403 with a PLAYER token still hold
- [X] T019 [P] [US1] Add a frontend test `packages/frontend/src/components/pages/admin/games/__tests__/ParticipantPositionCell.test.ts` (the editable cell is its own component, `ParticipantPositionCell.vue`, used by `GameParticipantsFields.vue`): the position cell renders an editable select with the appearance's position, choosing a value calls the API once and shows the new value, and an API error shows a notification and restores the previous value

### Implementation for User Story 1

- [X] T020 [US1] Add the Zod body schema for `{ position: Position | null }` in a new `packages/cms/src/types/participants/queries.ts` with an `index.ts` barrel re-exported from `packages/cms/src/types/index.ts` (constitution VII: route schemas live in `types/<domain>/queries.ts`)
- [X] T021 [US1] Seed positions on signup in `packages/cms/src/services/ParticipationService.ts` (self, proxy, guest paths and `toRosterEntry` mapping the participant `position`); guest signup writes the validated `Position` or null; update the zod `signupSchema` in `packages/cms/src/routes/participants.ts` so guest `position` is `z.enum(Position).optional().nullable()` instead of `z.string().max(10)`
- [X] T022 [US1] Update `addParticipantToGame(gameId, participantId, position?)` to use the given position or the player's default, and add `updateParticipantPosition(gameId, participantId, position)` in `packages/cms/src/services/GameService.ts` (accepts the participant id or player id like `updateParticipantStats`, no status restriction; invalidates the game cache, `StatisticsService.invalidateCacheFor(playerId)` and `PlayerService.invalidateCache()`)
- [X] T023 [US1] Add `PATCH /:participantId/position` to `packages/cms/src/routes/participants.ts` using only `requireEditorAccess` from `middleware/access-guards.ts` (no inline `authenticate` or `requireRole`), `validate(gameParticipantParamsSchema, "params")` and `validate(<T020 schema>)`; the two-segment path does not clash with the existing one-segment `/:participantId` routes; make T015 to T018 pass
- [X] T024 [US1] Update the existing add route `POST /:participantId` in `packages/cms/src/routes/participants.ts` to parse the optional body with the same Zod schema (T020), pass `position` to `GameService.addParticipantToGame`, and keep `requireRole("EDITOR")` replaced by `requireEditorAccess` so both admin routes in this file use the guard; make T018 pass
- [X] T025 [P] [US1] Add `updateGameParticipantPosition` (PATCH with the auth token) and the optional `position` argument of `addGameParticipant` to the existing `packages/frontend/src/composables/useGames.ts`, next to `updateGameParticipantStats` (no new composable file; the cell refreshes the game in the admin store on success)
- [X] T026 [US1] Make the position cell editable in `packages/frontend/src/components/pages/admin/games/GameParticipantsFields.vue` using the existing `components/ui/Position/Select.vue`, reading the appearance `position` (not `player.position`) and showing it through `UiPositionLabel`; all new text through `t()` with keys added to `packages/frontend/i18n/locales/es.json` under `adminGames.*`; make T019 pass
- [X] T027 [US1] Add an optional position select (`components/ui/Position/Select.vue`, placeholder "Posición habitual del jugador") to `packages/frontend/src/components/pages/admin/games/GameAddParticipant.vue`; the chosen position is sent when a player is picked and reset afterwards, `addGameParticipant` in `packages/frontend/src/composables/useGames.ts` gains an optional `position` argument, and all new text goes through `t()` with keys in `packages/frontend/i18n/locales/es.json`; extend a test `packages/frontend/src/components/pages/admin/games/__tests__/GameAddParticipant.test.ts` (position sent when chosen, omitted when not)
- [X] T028 [P] [US1] Show the appearance position in the public and signup participant lists: `packages/frontend/src/components/pages/games/GamePublicParticipants.vue`, `packages/frontend/src/components/pages/games/signup/SignupRosterTable.vue`, `SignupPlayerTable.vue` and `packages/frontend/src/composables/useGameSignup.ts` read `RosterEntry.position` falling back to `player.position`; update their existing tests (`SignupPlayerTable.wave4.test.ts`, `useGameSignup.test.ts`)

**Checkpoint**: US1 works end to end and is independently demoable (MVP slice with US2).

---

## Phase 4: User Story 2 - Historical positions arrive through the CSV import (Priority: P1)

**Goal**: `apariciones.csv` "Posicion" becomes the appearance position; the file prevails, the default is only a fallback, an empty cell never erases.

**Independent Test**: import a file where the same player is GK in one game and CF in another and whose default differs: both games show the file's value; re-import changes nothing; an empty cell keeps a stored position.

### Tests for User Story 2 (write first, confirm failing)

- [X] T029 [P] [US2] Add `packages/cms/tests/integration/import/csv-import-position.test.ts` (own file next to `csv-import.test.ts`) with synthetic data only (CSV files with personal data are blocked by the pre-commit hook): valid `Posicion` overrides a backfilled default and a differing player default; `Posición` (accented) header works; first comma-separated value is used; Spanish names (for example "Arquero") map through `mapPosition`; empty cell keeps a stored position and seeds the default when none exists; unknown value adds a warning containing the game and player and is then treated as empty; re-import is idempotent; an appearance edited by an admin is overwritten only when the file carries a value
- [X] T030 [P] [US2] Add unit tests for the position-resolution helper in `packages/cms/tests/unit/csv-import-position.test.ts`: file value > stored value > player default > null, for each combination of empty, invalid and valid inputs

### Implementation for User Story 2

- [X] T031 [US2] Add `Posicion` to `AparicionesColumn`, `APARICIONES_COLUMN_MAP` (`"GameParticipant.position"`) and `AparicionesCols` in `packages/cms/src/services/csv-import/column-maps.ts`, remove the "intentionally omitted" comment, and accept the accented `Posición` header (normalise in the import, not in the enum)
- [X] T032 [US2] Add a pure `resolveAppearancePosition({ fileValue, stored, playerDefault })` helper in `packages/cms/src/services/csv-import/helpers.ts` reusing `mapPosition`; make T030 pass
- [X] T033 [US2] Use it in `packages/cms/src/services/csv-import/import-apariciones.ts` on both the create and the update path (look up the player's default and the stored appearance position), push the Spanish warning for unknown values (`apariciones: la posición "X" no es válida …` with the game date, rival and player), and never write `null` over a stored value; make T029 pass
- [X] T034 [US2] Cache after an import: `ImportJobService.markJobCompleted` already calls `flushRedisCache()` (`flushall`), which clears every player and statistics key, so no new helper is needed; this behaviour is relied on and checked by the cache test in the US4 phase
- [X] T035 [P] [US2] Seed-import script: `packages/cms/src/scripts/seed-import/` (`parseApariciones.ts` finds the optional `Posicion` / `Posición` header by name, `transformers/gameParticipants.ts` resolves the position with the same precedence as the API import using the players' default as fallback, `index.ts` passes the defaults); covered by `tests/unit/scripts/seed-import/*` and `tests/integration/seed-import.integration.test.ts` (fixture `Apariciones.csv` gains a `Posicion` column). Ignoring the column here was a bug, fixed after the first implementation pass

**Checkpoint**: US1 + US2 deliver the full recording path (MVP).

---

## Phase 5: User Story 3 - Roster and profile show the latest position (Priority: P2)

**Goal**: one `currentPosition` per player (latest played appearance, else default) drives the roster, the player page and the roster position filter; positions are grouped by the shared mapping.

**Independent Test**: a player who was GK earlier and CF in the latest completed game appears as CF in the roster and on `player/{id}`, and the CF filter includes them; with no appearances the default shows.

### Tests for User Story 3 (write first, confirm failing)

- [X] T036 [P] [US3] Add integration tests (real SQL, so not mocked unit tests) in `packages/cms/tests/integration/player-current-position.test.ts`: latest COMPLETED + CONFIRMED appearance that has a position wins (a newer appearance with a null position is skipped); ordering by game date, then `startTime`, then appearance `createdAt`; upcoming, in-progress, cancelled, declined and null-position appearances are ignored; fallback to `Player.position`, then null; no N+1 (one derivation query for a page of players)
- [X] T037 [P] [US3] In the same new file `packages/cms/tests/integration/player-current-position.test.ts`: `GET /players` and `GET /players/:id` return `currentPosition`; `GET /players?position=CF` filters on it (not the default) and `total`, `totalPages`, page 2 and `limit` are correct with the filter on; roster ordering uses the current position's group
- [X] T038 [P] [US3] Add frontend tests: `packages/frontend/src/pages/__tests__/roster.test.ts` and `roster-filters.test.ts` (sections and filter use `currentPosition`, RWB and LWB land in the midfield section, RB and LB in defence), `packages/frontend/tests/components/PlayerFicha.test.ts` (shows `currentPosition ?? position`)

### Implementation for User Story 3

- [X] T039 [US3] Add a `currentPositions(playerIds?)` derivation to `packages/cms/src/models/Player.ts` (single `DISTINCT ON ("playerId")` raw query joined to `Game`, ordered by game `date` desc, `startTime` desc, appearance `createdAt` desc, restricted to COMPLETED + CONFIRMED and non-null positions, coalesced with `Player.position`); use it to attach `currentPosition` to `findById` and `findMany`, to rank with the shared group mapping instead of the local `POSITION_GROUP_RANK`, and to filter by `position` as specified in research.md (when `position` is requested, resolve the derived position for all players matching the other filters, filter on it, then paginate in memory so `total`, `totalPages` and page contents refer to the derived set; without the filter keep database pagination); make T036 pass
- [X] T040 [US3] Document the accepted 5-minute browser caching of `GET /players` and the statistics routes in `packages/cms/docs/API_ARCHITECTURE_OVERVIEW.md` (done together with T062); no `Cache-Control` change in this feature
- [X] T041 [US3] Surface `currentPosition` through `packages/cms/src/services/PlayerService.ts` (`getPlayerById`, `searchPlayers`), keep `position` meaning the default, and check `packages/cms/src/routes/players.ts` cache headers and the player cache invalidation on position change; make T037 pass
- [X] T042 [P] [US3] Replace the local line map in `packages/frontend/src/components/ui/Position/Label.vue` with `positionGroupOf` from `@ministrosfc/shared` (visual output unchanged)
- [X] T043 [US3] Use `currentPosition` in `packages/frontend/src/pages/roster.vue` (section grouping via `POSITION_GROUP` instead of the hard-coded arrays, so carrileros move to midfield), `packages/frontend/src/utils/roster.ts` (filter), `packages/frontend/src/components/pages/roster/RosterFilters.vue`, `packages/frontend/src/components/player/PlayerFicha.vue`, and `packages/frontend/src/composables/useGetPlayerById.ts` / `usePlayers.ts` types; keep the position filter bound through `useUrlFilter` (constitution VI); make T038 pass
- [X] T044 [P] [US3] Show the current position in the statistics views: the CMS statistics queries (`packages/cms/src/models/Statistics.ts`: player aggregation, tournament aggregation and the all-players table) now return `PlayerModel.currentPositions` instead of the default, so `StatsRanked.vue`, `StatsTableByPlayer.vue` and `top-scorers.vue` show it without frontend changes; admin forms (`PlayerForm.vue`, `ProfileEditForm.vue`, onboarding) stay on the default `position`

**Checkpoint**: roster and profile reflect the latest position.

---

## Phase 6: User Story 4 - Player page lists positions played, grouped, with counts (Priority: P2)

**Goal**: `player/{id}` shows each played group with its count, expandable to specific positions whose counts sum to the group count.

**Independent Test**: a player with 12 GK and 3 CB/RB appearances shows Goalkeeper 12 and Defender 3, ordered by count; opening Defender lists CB 2 and RB 1; works by keyboard; groups never played are absent.

### Tests for User Story 4 (write first, confirm failing)

- [X] T045 [P] [US4] Add unit tests for the pure builder `buildPositionGroups` in `packages/cms/tests/unit/PlayerPositionHistory.test.ts`: counts per group and per specific position; detail counts sum to the group count; wing-backs are midfielders and full-backs defenders; groups ordered by appearances desc then GK, DEF, MID, FWD; positions inside a group by appearances desc then enum order; empty history gives `[]`; zero or unknown rows ignored (the filtering of played appearances and null positions is covered with real SQL in T046)
- [X] T046 [P] [US4] Create `packages/cms/tests/integration/statistics/player-positions.test.ts` for `GET /api/v1/statistics/players/:id/positions`: shape matches `PlayerPositionsResponse`, public access, 404 `PLAYER_NOT_FOUND`, 400 for a malformed id, and the response changes after a position PATCH (cache invalidated)
- [X] T047 [P] [US4] Create `packages/frontend/src/components/pages/player/__tests__/PlayerPositions.test.ts`: lists groups most played first with counts; a group button has `aria-expanded` false by default; click, Enter and Space toggle it and reveal `UiPositionLabel` + count rows that sum to the group count; groups never played are not rendered; empty history renders nothing; Spanish text comes from `es.json`

### Implementation for User Story 4

- [X] T048 [US4] Add the aggregation row types `PositionCountRow` and `GoalkeeperGameRow` to `packages/cms/src/types/statistics/internal.ts` (the route reuses the existing `uuidSchema` for `:id`, so no new params schema) and the pure builders `buildPositionGroups` / `buildGoalkeeperRecord` in `packages/cms/src/utils/player-positions.ts`; make T045 pass
- [X] T049 [US4] Implement `positionHistory(playerId)` in `packages/cms/src/models/Statistics.ts` (one grouped query over played appearances) and `getPlayerPositions(playerId)` in `packages/cms/src/services/StatisticsService.ts` with the existing `withCache` helper under the key `cache:stats:player:${playerId}:positions` (so the existing `cache:stats:player:<id>:*` pattern in `invalidateCacheFor` already covers it; add a unit test that proves the key matches the pattern), grouping with `positionGroupOf`; make T045 pass
- [X] T050 [US4] Add `GET /players/:id/positions` to `packages/cms/src/routes/statistics.ts` (public, same cache policy as the other player statistics); make T046 pass
- [X] T051 [US4] Cache behaviour: `tests/unit/StatisticsCacheInvalidation.test.ts` proves `invalidateCacheFor` clears the player's keys, the top scorers and the all-players table (found missing during the manual walkthrough: the table kept a deleted player and a stale position for up to five minutes); `tests/integration/statistics/player-positions.test.ts` ("reads after a position change") proves fresh reads after `PATCH …/position` (Redis is a stub under Jest, so it does not exercise the cache itself); imports are covered because `markJobCompleted` flushes all of Redis (T034); browsers may still hold the response for `max-age=300` in production
- [X] T052 [P] [US4] Create `packages/frontend/src/composables/useGetPlayerPositionsById.ts` (SSR-safe, typed with `PlayerPositionsResponse`, error and empty states explicit)
- [X] T053 [US4] Create `packages/frontend/src/components/pages/player/PlayerPositions.vue`: one sheet-styled row per group as a `<button aria-expanded aria-controls>` showing the group name, a `PositionGroup` badge colour via `--sheet-*` tokens and the count as the headline number; the controlled region lists `UiPositionLabel` + count per specific position; expanded state is a local `ref` per group (not in the URL); all strings under a `playerPositions.*` scope in `packages/frontend/i18n/locales/es.json` (group names, aria labels, empty text); readable at 320px, light and dark; make T047 pass
- [X] T054 [US4] Wire it into `packages/frontend/src/pages/players/[id].vue` (routing entry only: call the composable, pass props; page keeps `definePageMeta({ public: true, ... })`), and run `packages/frontend/tests/unit/i18n-keys.test.ts` so no key is undefined

**Checkpoint**: player page shows grouped, expandable position history.

---

## Phase 7: User Story 5 - Goalkeeper statistics for any player (Priority: P3)

**Goal**: any player with GK appearances sees games, goals conceded and clean sheets, whatever their current position.

**Independent Test**: a current forward with three GK games (conceding 0, 2, 1) shows 3 games, 3 goals conceded, 1 clean sheet; a player without GK games shows no block; a game without a final score is excluded.

**Dependency note**: the CMS side (T056, T058) extends the `GET /statistics/players/:id/positions` endpoint and test file created in US4 (T046, T049, T050), so it needs US4 first; only the frontend component (T057, T059) can start independently.

### Tests for User Story 5 (write first, confirm failing)

- [X] T055 [P] [US5] Add unit tests in `packages/cms/tests/unit/GoalkeeperRecord.test.ts`: goals conceded = `awayTeamScore`; clean sheet when it is 0; games with a missing home or away score excluded; non-COMPLETED and non-CONFIRMED appearances excluded; non-GK appearances excluded; two keepers in one game both credited; `null` when there are no qualifying games
- [X] T056 [P] [US5] Extend `packages/cms/tests/integration/statistics/player-positions.test.ts` with the goalkeeper block (`goalkeeper: null` when none, correct figures for a current forward)
- [X] T057 [P] [US5] Create `packages/frontend/src/components/pages/player/__tests__/PlayerGoalkeeperStats.test.ts`: renders games, goals conceded and clean sheets with Spanish labels; renders nothing when `goalkeeper` is null

### Implementation for User Story 5

- [X] T058 [US5] Implement `goalkeeperRecord(playerId)` in `packages/cms/src/models/Statistics.ts` and include it in `getPlayerPositions` in `packages/cms/src/services/StatisticsService.ts` (home score is always Ministros FC, see `packages/cms/src/utils/ministros-record.ts`); make T055 and T056 pass
- [X] T059 [P] [US5] Create `packages/frontend/src/components/pages/player/PlayerGoalkeeperStats.vue` using `components/ui/Sheet/*` building blocks and `units.*` / new `playerPositions.goalkeeper*` keys in `packages/frontend/i18n/locales/es.json`; make T057 pass
- [X] T060 [US5] Render it in `packages/frontend/src/pages/players/[id].vue` next to `PlayerPositions`, only when `goalkeeper` is not null

**Checkpoint**: all five stories work independently.

---

## Phase 8: Polish and cross-cutting concerns

- [X] T061 [P] Add a Playwright spec `packages/frontend/tests/e2e/player-positions.spec.ts` covering quickstart scenarios 2, 4, 5 and 6 with `QA Temp ...` data cleaned up afterwards (the user signs in; never type passwords)
- [X] T062 [P] Update documentation: `packages/cms/docs/API_ARCHITECTURE_OVERVIEW.md` (new endpoints, access-guards middleware and how other admin routes adopt it), `packages/frontend/DESIGN.md` only if a new sheet pattern was introduced by `PlayerPositions.vue`, and any docs under `docs/` describing the CSV columns
- [X] T063 [P] Add `[Unreleased]` entries to `CHANGELOG.md`, `packages/cms/CHANGELOG.md`, `packages/frontend/CHANGELOG.md` and `packages/shared/CHANGELOG.md` (per-game position, `currentPosition`, new endpoints, access guard middleware, CSV `Posicion`, carrileros now in the roster's midfield section); no version bump here (release step)
- [X] T064 Run `/speckit.analyze`, then the full gate: `npm run test:all`, `npm run lint:all`, `npm run build:all`; check coverage of new code is at least 80%
- [ ] T065 Walk through every manual step (including the SC-001 check that changing a position takes under 15 seconds from the game page) in `specs/031-multi-position-players/quickstart.md` against `https://localhost.ministrosfc.com:5103` (read-only on the dev database where possible, clean up `QA Temp ...` records) and tick the checklist items in `checklists/requirements.md`

---

## Dependencies and Execution Order

### Phase dependencies

- **Setup (1)** has no dependencies.
- **Foundational (2)** depends on Setup and blocks every story. Inside it: T003 before T004; T004 to T006 before T007; T008 before T009 and T010; T011 before T012; T013 before T014 (which needs T008, T009 and T004).
- **US1 (3)** needs Phase 2. **US2 (4)** needs Phase 2 and is independent of US1 (it only needs the column and `mapPosition`).
- **US3 (5)** needs Phase 2; its data is more meaningful after US1 and US2 but it is testable alone with fixtures.
- **US4 (6)** needs Phase 2 and T049 uses `positionGroupOf` from T004. It is independent of US3.
- **US5 (7)** extends the endpoint created in US4 (T049 and T050), so it follows US4 on the CMS side; its frontend component (T059) is independent.
- **Polish (8)** needs the stories you ship.

### Within each story

Tests first and failing, then types and schemas, models, services, routes, then frontend composables, components and page wiring.

### User story dependency graph

```text
Setup -> Foundational -> US1 ----\
                     \-> US2 -----+-> Polish
                     \-> US3 ----/
                     \-> US4 -> US5
```

## Parallel Opportunities

- Phase 2: T003, T005, T006, T010, T011 and T013 in parallel (different files).
- US1: T015, T016, T017 and T019 in parallel (T018 follows T017, same test file); then T025 and T028 in parallel with the service work.
- US2: T029 and T030 in parallel; T035 in parallel with T033.
- US3: T036, T037 and T038 in parallel; T042 and T044 in parallel with T039.
- US4: T045, T046 and T047 in parallel; T052 in parallel with T049.
- US5: T055, T056 and T057 in parallel; T059 in parallel with T058.
- Different stories can be handled by different people once Phase 2 is done (US1, US2, US3 and US4 touch mostly different files; the shared touch points are `GameParticipant.ts`, `Statistics.ts` and `es.json`, so merge those carefully).

### Parallel example: User Story 1

```text
T015 ParticipationService seeding tests
T016 GameService position tests
T017 PATCH position integration tests (token security matrix)
T018 POST add-participant position tests (after T017, same file)
T019 GameParticipantsFields position cell test
```

## Implementation Strategy

### MVP first (US1 + US2)

1. Phase 1 and Phase 2 (shared types, migration, guard middleware, seeding).
2. US1: editors can set positions, secured by the reusable guard.
3. US2: history gets real positions from the CSV.
4. Validate with quickstart steps 1, 2, 3 and 7, then stop and demo.

### Incremental delivery

5. US3: roster and profile show the latest position.
6. US4: grouped expandable counts.
7. US5: goalkeeper record.
8. Polish and release (version bump through the `create-release` skill, not here).

## Notes

- Commit by scope with the `git-commit` skill (shared, schema/migration, cms, frontend, docs); keep the migration in its own commit.
- Use only synthetic CSV data in tests and fixtures.
- Prefer the shared `Position` and `PositionGroup` enums over string literals.
- Admin pages are not translated yet, but every new string in this feature goes through `t()`.
