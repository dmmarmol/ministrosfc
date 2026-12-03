---

description: "Task list for spec 034: Fix Game Creation Form"
---

# Tasks: Fix Game Creation Form

**Input**: Design documents from `/specs/034-fix-game-create-form/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/games-api.md, quickstart.md

**Tests**: Included and written FIRST. The constitution (Principle IV) makes TDD non-negotiable, so every implementation task is preceded by a failing test.

**Organization**: Grouped by user story. US1 and US2 are both P1 and together make the form usable end to end; US3 and US4 are independent increments after them.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 (pick adds a row), US2 (one save, button on the title line), US3 (full score), US4 (no position selector above the dropdown)
- Paths are relative to the repository root

## Path Conventions

Monorepo (npm workspaces): `packages/shared/src`, `packages/cms/src` + `packages/cms/tests`, `packages/frontend/src` + `packages/frontend/tests`.

---

## Phase 1: Setup

**Purpose**: Know the starting point before changing anything.

- [X] T001 Run the baseline suites and record that they pass before any change: `cd packages/shared && npm test`, `cd packages/cms && npx jest tests/unit/GameService.test.ts tests/integration/game-crud.test.ts`, `cd packages/frontend && npx vitest run src/pages/admin/games src/components/pages/admin/games tests/unit`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The shared contract, the lineup rule, the CMS participant schema and the staged lineup state. Every story uses them.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T002 [P] Write failing tests for `validateGameLineup` in `packages/shared/src/utils/__tests__/gameLineup.test.ts`: `DUPLICATE_PLAYER` when a `playerId` repeats; `OVER_CAP` when `maxPlayers` is a number and `participants.length > maxPlayers` (and no issue when `maxPlayers` is `null`); with the option `{ goals: false }` the two goals rules are skipped (cap and duplicates still apply); `GOALS_REQUIRE_TEAM_SCORE` when any `goalsScored > 0` and `homeTeamScore` is `null`/absent; `PLAYER_GOALS_EXCEED_TEAM_SCORE` when the sum of `goalsScored` > `homeTeamScore`; a sum lower than or equal to `homeTeamScore` returns no issue; no goals and no team score returns no issue; empty list when valid
- [X] T003 Add `GameParticipantInput` to `packages/shared/src/types/game.ts` with these constraints quoted from data-model.md: `playerId` string (uuid), required, unique within the array; `position` `Position | null`, optional (`null`/absent = the player's default position); `goalsScored`, `assists`, `yellowCards`, `redCards` integer ≥ 0, optional, default 0. Change `GameCreatePayload.participants` to `participants?: GameParticipantInput[]` (was `GameParticipant[]`), add `homeTeamScore?: number | null` and `awayTeamScore?: number | null` to `GameCreatePayload`, change `GameUpdatePayload.homeTeamScore`/`awayTeamScore` to `number | null` and add `participants?: GameParticipantInput[]` (full desired lineup; absent = untouched, `[]` = remove everyone)
- [X] T004 Implement `validateGameLineup(input, options = { goals: true })` (pure function returning a list of the four issue codes from data-model.md, exported enum `GameLineupIssue`) in `packages/shared/src/utils/gameLineup.ts` and export it from `packages/shared/src/index.ts`, until T002 passes; run `npm run build` in `packages/shared`
- [X] T005 [P] Write failing tests for the CMS participant input schema in `packages/cms/tests/unit/gameParticipantInput.test.ts`: accepts a valid item; rejects a non-uuid `playerId`; rejects a negative or non-integer `goalsScored`/`assists`/`yellowCards`/`redCards`; defaults stats to 0; accepts `position: null` and omitted `position`; rejects an unknown position value
- [X] T006 Create the Zod schema `gameParticipantInputSchema` (and the array schema) built from `GameParticipantInput` in `packages/cms/src/types/games/participants.ts` with `packages/cms/src/types/games/index.ts` re-exporting it (new domain folder, constitution VII), until T005 passes
- [X] T007 [P] Write failing tests for the staged lineup in `packages/frontend/src/composables/__tests__/useGameLineup.test.ts`: `add` appends a row with the player snapshot and default stats 0; adding the same `playerId` twice keeps one row; `remove` drops the row; `setPosition` and `setStat` change only that row (and reject negative or non-integer values); `count`, `goalsTotal` and `excludedIds` are derived; `reset` replaces all rows; `toPayload()` returns `GameParticipantInput[]` without display fields
- [X] T008 Implement `useGameLineup` (rows keyed by `playerId`; fields `playerId`, `player` snapshot (`firstName`, `lastName`, `nickname`, `jerseyNumber`, `playerType`, `invitedByName?`, default `position`), `position` `Position | null`, `goalsScored`, `assists`, `yellowCards`, `redCards` integers ≥ 0, `savedParticipantId?`; operations `add`, `remove`, `setPosition`, `setStat`, `reset`, `toPayload`) in `packages/frontend/src/composables/useGameLineup.ts`, until T007 passes
- [X] T009 [P] Add the new i18n keys under `adminGameForm.*` in `packages/frontend/i18n/locales/es.json`: save and saving labels, title row, the four lineup issue messages (duplicate player, more players than the cap, player goals need a team total, player goals exceed team goals), Ministros goals and rival goals labels, goals validation message, game-save failure message; run `npx vitest run tests/unit/i18n-keys.test.ts`

**Checkpoint**: shared rule, CMS participant schema and staged lineup exist and pass their tests; user stories can start.

---

## Phase 3: User Story 1 - Picking a player adds them to the participants list (Priority: P1) 🎯 MVP

**Goal**: On the new-game and edit-game screens, picking a player adds a row to the participants table immediately and stores nothing; rows can be removed; the count and the cap follow the rows.

**Independent Test**: Open `/admin/games/create`, pick two players: two rows appear, "Participantes (2)", the dropdown no longer offers them, and the games list shows no new game. Remove one: it is offered again.

### Tests for User Story 1 ⚠️ (write first, they must fail)

- [X] T010 [P] [US1] Write failing tests in `packages/frontend/src/components/pages/admin/games/__tests__/GameAddParticipant.test.ts`: picking a player makes exactly one `GET /players/:id` (`fetchPlayerById`), calls `lineup.add` with that snapshot, and makes no game or participant API call; already-picked players are in `excludeIds`; the control is disabled with the existing "cupo máximo" message when `lineup.count >= maxPlayers`
- [X] T011 [P] [US1] Write failing tests in `packages/frontend/src/components/pages/admin/games/__tests__/GameParticipantsFields.test.ts`: the table renders one row per lineup row (name, nickname, position, goals, assists, cards, jersey); the trash button removes the row locally without a confirmation modal and without an API call; editing a stats cell changes the lineup row only
- [X] T012 [P] [US1] Write failing tests in `packages/frontend/src/components/pages/admin/games/__tests__/ParticipantPositionCell.test.ts`: changing the position calls `lineup.setPosition` and makes no API call
- [X] T013 [P] [US1] Write failing test in `packages/frontend/src/components/pages/admin/games/__tests__/GameForm.test.ts`: the "Participantes (N)" count equals the lineup rows; on the edit screen the lineup starts from `game.participants` and a pick or removal does not touch the game until submit; with more rows than `maxPlayers` submit emits nothing and shows the cap message, and it emits once the rows are at or below the cap

### Implementation for User Story 1

- [X] T014 [US1] Refactor `packages/frontend/src/components/pages/admin/games/GameAddParticipant.vue` to add the picked player to the injected lineup (resolve the player snapshot with one `fetchPlayerById` per pick), drop `addGameParticipant`, `store.setSelectedParticipantId` and the saved-game cap getter, and compute "full" from `lineup.count` and the form's `maxPlayers`, until T010 passes
- [X] T015 [US1] Make `packages/frontend/src/components/pages/admin/games/GameParticipantsFields.vue` render the lineup rows, with the trash action calling `lineup.remove` (no modal, no API) and the goals, assists, yellow and red card cells calling `lineup.setStat` (no `updateGameParticipantStats`), until T011 passes
- [X] T016 [P] [US1] Make `packages/frontend/src/components/pages/admin/games/ParticipantPositionCell.vue` call `lineup.setPosition` instead of the API and the `useAdminGamesStore` refresh, until T012 passes
- [X] T017 [US1] Wire `useGameLineup` into `packages/frontend/src/components/pages/admin/games/GameForm.vue`: create the lineup (initial rows from `game.participants` on edit, from the draft on the create-team detour, empty on create), provide it to the add control and the table, drive the "Participantes (N)" count from it, load the game's stored `homeTeamScore`/`awayTeamScore` into the form state on edit, drop the old `participants` and `draftParticipantIds` fields from `GameFormData`, and run `validateGameLineup(…, { goals: false })` before emitting submit so the cap (and duplicate) issues block saving and show their messages (the goals rules are switched on in T034), until T013 passes
- [X] T018 [US1] Remove the now-dead immediate-save plumbing: delete `packages/frontend/src/components/pages/admin/games/GameParticipantRemoveModal.vue`, drop `selectedParticipantId`, `confirmationModalOpen`, `askRemoveParticipant`, `cancelRemoveParticipant`, `getParticipantFromGame` and `isGameParticipantsFull` from `packages/frontend/src/stores/admin-games.ts`, remove the modal from `packages/frontend/src/pages/admin/games/[id]/index.vue`, and update or delete `packages/frontend/tests/unit/admin-games-confirmation.test.ts` accordingly

**Checkpoint**: Story 1 works alone: picks, removals, position and stats edits are local on both screens; nothing is stored.

---

## Phase 4: User Story 2 - One save button for the game and its participants (Priority: P1)

**Goal**: "Guardá el partido" saves the game and the whole lineup in one request, sits at the far right of the title line, shows a saving state, keeps the admin's input on failure, and the CMS stores everything in one transaction.

**Independent Test**: Fill the details, pick three players, press the button once: one `POST /games` with `participants`, and the game exists with exactly those three players and positions. With the CMS stopped, the error shows and all picks remain.

### Tests for User Story 2 ⚠️ (write first, they must fail)

- [X] T019 [P] [US2] Write failing unit tests in `packages/cms/tests/unit/GameService.test.ts`: `createGame` with `participants` creates the game and all participants in one transaction (confirmed, position defaulted to the player's default when omitted); a failing participant (unknown `playerId`) leaves no game behind; `updateGame` with `participants` creates the new players, deletes the missing ones, updates position and stats of the kept ones (an omitted `position` key leaves the stored position unchanged; an explicit `null` resets it to the player's default), leaves participants untouched when the field is absent, and removes everyone for `[]`; `COMPLETED` games trigger `PlayerStatusService.recalculateSafely("game-participants-changed")` once; the cache is invalidated
- [X] T020 [P] [US2] Write failing integration tests in `packages/cms/tests/integration/game-create-participants.test.ts` for `POST /api/v1/games` and `PATCH /api/v1/games/:id` per contracts/games-api.md: `201`/`200` with the participants in the response; `400` for duplicate players, over the cap and non-integer stats; an EDITOR may send `participants`; the existing per-participant endpoints still behave as before (regression in `tests/integration/participant-position.test.ts` stays green)
- [X] T021 [P] [US2] Write failing tests in `packages/frontend/src/components/pages/admin/games/__tests__/GameFormHeader.test.ts`: the title is at the left and the submit button at the far right of the same row; the button uses `type="submit"` with the `form` attribute pointing at the form id; it shows a saving label and is disabled while `loading`
- [X] T022 [P] [US2] Write failing tests in `packages/frontend/src/pages/admin/games/__tests__/game-create-submit.test.ts`: pressing save calls `createGame` exactly once with `participants` built from the lineup and the game fields; while saving the button cannot trigger a second call; on a rejected call the error is shown and the lineup and form values are unchanged and no navigation happens; on success it navigates to the return destination; same for `updateGame` on the edit page (`[id]/index.vue`) with the full lineup; leaving without saving makes no request; the edit page still sends `status` only for an admin. Update `game-save-navigation.test.ts` and `game-team-return.test.ts` in the same folder and `packages/frontend/tests/unit/admin-games-create.wave4.test.ts` to the new flow
- [X] T023 [P] [US2] Write failing tests in `packages/frontend/tests/unit/gameCreationDraft.test.ts`: the draft saves and restores staged rows (player snapshot, position, stats) and still reads an old draft that has only `participantIds`

### Implementation for User Story 2

- [X] T024 [US2] Extend the create and update route schemas in `packages/cms/src/routes/games.ts` to accept `participants` using `gameParticipantInputSchema` from T006, and add `participants` to `NON_ADMIN_ALLOWED_FIELDS` in `packages/cms/src/services/GameService.ts` (the score fields join it in T032; `status` stays admin-only)
- [X] T025 [US2] Implement the one-transaction create and the lineup diff on update in `packages/cms/src/services/GameService.ts` (`createGame`, `updateGame`): nested participant creates with `confirmationStatus: CONFIRMED` and default position resolution (`resolveDefaultPosition`), diff by `playerId` for update, server-side `validateGameLineup(…, { goals: false })` for cap and duplicates mapped to `400 VALIDATION_ERROR` with a Spanish message (the goals rules are switched on in T032), cache invalidation and status recalculation as in research R10, until T019 and T020 pass
- [X] T026 [P] [US2] Create `packages/frontend/src/components/pages/admin/games/GameFormHeader.vue` (title row with the submit button at the far right, saving state, `form` attribute) until T021 passes; give the `<form>` in `GameForm.vue` an `id`, remove its in-card submit button (keep Cancel), and keep Enter and native validation working
- [X] T027 [US2] Update `packages/frontend/src/pages/admin/games/create.vue` and `packages/frontend/src/pages/admin/games/[id]/index.vue` to render `GameFormHeader`, build one explicit payload (replace the old `...payload` spread in `[id]/index.vue`, which would send the form's read-model participants) including `participants` from `lineup.toPayload()`, keep sending the scores and `status` only for an admin until T034 opens the scores to every role, call `createGame`/`updateGame` once, keep all input and show the error on failure, navigate only after success, until T022 passes; use `t()` for the new strings
- [X] T028 [US2] Extend `packages/frontend/src/utils/gameCreationDraft.ts` (and its callers in `create.vue` `handleCreateTeam` and `GameForm.vue`) to save and restore the staged rows through the "create team" detour, until T023 passes

**Checkpoint**: Stories 1 and 2 together: pick, edit, one click saves the game and the lineup atomically; failure keeps everything.

---

## Phase 5: User Story 3 - Record the full score when creating a game (Priority: P2)

**Goal**: Two optional inputs for Ministros goals and the rival's goals (admins), saved with the game; player goals can never exceed the Ministros goals, and goals require a team total.

**Independent Test**: Create a game with Ministros goals 3 and rival goals 1 and two players with 1 goal each: it saves and shows 3–1. Player goals totalling 4 are blocked; clearing the Ministros goals while a player has goals is blocked.

### Tests for User Story 3 ⚠️ (write first, they must fail)

- [X] T029 [P] [US3] Write failing tests in `packages/cms/tests/integration/game-create-participants.test.ts` (score section) and `packages/cms/tests/unit/GameService.test.ts`: an ADMIN and an EDITOR can create with `homeTeamScore`/`awayTeamScore` (integers ≥ 0, `null` = no score) and the game returns both; on update an EDITOR and a DT may send the scores while sending `status` still gets `403`; update the assertions in `tests/integration/game-dt-permissions.test.ts` that treat the score fields as forbidden for non-admins; negative or non-integer values get `400`; `GOALS_REQUIRE_TEAM_SCORE` and `PLAYER_GOALS_EXCEED_TEAM_SCORE` give `400`; on update a lineup-only request is checked against the stored scores
- [X] T030 [P] [US3] Write failing tests in `packages/frontend/src/components/pages/admin/games/__tests__/GameScoreFields.test.ts`: two labeled inputs (Ministros goals, rival goals) render for any role allowed to edit the game (admin and editor); empty is allowed; `-1`, `1.5` and text show the validation message; the inputs update the form
- [X] T031 [P] [US3] Write failing tests in `packages/frontend/src/components/pages/admin/games/__tests__/GameForm.test.ts` (score section): with Ministros goals 2 and player goals totalling 3 saving is blocked with the "exceed" message and nothing is emitted; with 3 and a total of 2 it emits; with some player goals and an empty Ministros goals it is blocked with the "need a team total" message; the message disappears as soon as the values are consistent

### Implementation for User Story 3

- [X] T032 [US3] Accept `homeTeamScore` and `awayTeamScore` (integer ≥ 0, nullable) in the create schema of `packages/cms/src/routes/games.ts`, add `homeTeamScore` and `awayTeamScore` to `NON_ADMIN_ALLOWED_FIELDS` (keep `status` admin-only) so every role that may create or edit a game can send them, let update clear them with `null` in `packages/cms/src/services/GameService.ts`, and run `validateGameLineup` with the goals rules on (default options) against the request (or stored) scores, until T029 passes
- [X] T033 [P] [US3] Create `packages/frontend/src/components/pages/admin/games/GameScoreFields.vue` (Ministros goals and rival goals inputs, shown to every role that can create or edit a game, integer ≥ 0) until T030 passes, and place it with the other game details in `GameFormFields.vue`/`GameForm.vue`
- [X] T034 [US3] In `packages/frontend/src/components/pages/admin/games/GameForm.vue` pass the two scores to the `validateGameLineup` call added in T017 and remove its `{ goals: false }` option, then show the mapped Spanish messages for the goals issues (the cap and duplicate issues are already handled there), until T031 passes; include `homeTeamScore`/`awayTeamScore` in the payload built in `create.vue` and `[id]/index.vue` and keep them in the draft (`gameCreationDraft.ts`)
- [X] T035 [US3] Show both score values wherever the score appears today (`packages/frontend/src/pages/admin/games/index.vue`, `packages/frontend/src/pages/admin/games/[id]/detail.vue`, `AdminGameHeader.vue`) and confirm an empty side shows no score; add or update a test in `packages/frontend/src/pages/admin/games/__tests__/` for the empty and filled cases

**Checkpoint**: Full results can be recorded at creation, consistent with the lineup.

---

## Phase 6: User Story 4 - Position is chosen only in the participants table (Priority: P3)

**Goal**: No position selector above the player dropdown; position is set in the table and saved with the game.

**Independent Test**: The "Anotar jugador" block contains only the player dropdown; change a position in the table, save, and the saved participant has it; a never-changed position falls back to the player's default.

### Tests for User Story 4 ⚠️ (write first, they must fail)

- [X] T036 [P] [US4] Add failing tests to `packages/frontend/src/components/pages/admin/games/__tests__/GameAddParticipant.test.ts`: no position selector is rendered in the block; the added row's position is `null` (default) until changed in the table
- [X] T037 [P] [US4] Add a failing test in `packages/cms/tests/integration/game-create-participants.test.ts`: a participant sent with `position: "CB"` is stored with it, and one sent without a position is stored with the player's default position

### Implementation for User Story 4

- [X] T038 [US4] Remove `UiPositionSelect`, `chosenPosition` and the position wrapper from `packages/frontend/src/components/pages/admin/games/GameAddParticipant.vue`, and keep the `adminGameParticipants.posicionHabitual`/`posicionEnPartido` i18n keys (`ParticipantPositionCell.vue` still uses them), until T036 passes (T037 passes with T025)

**Checkpoint**: All four stories work together.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T039 [P] Update the admin end-to-end flow in `packages/frontend/tests/e2e/admin-create-minimal-flows.spec.ts` (or the closest admin game spec) so it creates a game with two picked players, a score and one save click
- [X] T040 [P] Update changelogs: root `CHANGELOG.md` (Fixed: game creation picks, one save button, rival goals, no position selector; Changed: save button on the title line), `packages/frontend/CHANGELOG.md`, `packages/cms/CHANGELOG.md` (games accept participants and scores), `packages/shared/CHANGELOG.md` (`GameParticipantInput`, `validateGameLineup`)
- [X] T041 Remove dead code left by the change (unused composable functions in callers, unused i18n keys, unused imports) and run `npm run lint:all`
- [X] T042 Run all suites and the build: `npm run test:all`, `npm run build:all`; check coverage stays at or above 80% for the changed files
- [X] T043 Run the manual walkthrough in `specs/034-fix-game-create-form/quickstart.md` against `https://localhost.ministrosfc.com:5103` (admin and editor), including the stopped-CMS failure case and the create-team detour; fix anything found

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: after Setup; blocks every story. Inside it: T002 → T004 (rule), T003 before T004; T005 → T006; T007 → T008; T009 is independent.
- **US1 (Phase 3)**: after Phase 2. No dependency on other stories.
- **US2 (Phase 4)**: after Phase 2. Its frontend part (T026–T028) reads the lineup from US1 (T017) to build the payload, so run it after US1 (or at least after T017); its CMS part (T019–T025) is independent of US1 and can run in parallel with it.
- **US3 (Phase 5)**: after Phase 2; the form part (T033–T034) needs US2's payload wiring (T027) and the lineup from US1; the CMS part (T029, T032) can run alongside US2's CMS part but edits the same files (`routes/games.ts`, `GameService.ts`), so do it after T025.
- **US4 (Phase 6)**: after US1 (same file `GameAddParticipant.vue`, T014).
- **Polish (Phase 7)**: after the stories you intend to ship.

### Within Each User Story

Tests first and failing; shared and CMS before the frontend that calls them; components before the pages that use them.

### Parallel Opportunities

- Phase 2: T002, T005, T007 and T009 start together (T003 and T006/T008 follow their tests).
- US1: T010, T011, T012, T013 together; T016 in parallel with T014/T015.
- US2: T019, T020, T021, T022, T023 together; T026 in parallel with the CMS tasks T024–T025.
- US3: T029, T030, T031 together; T033 in parallel with T032.
- US4: T036 and T037 together.
- Polish: T039 and T040 together.

---

## Parallel Example: User Story 1

```bash
# Launch the four failing tests together:
Task: "GameAddParticipant tests in .../__tests__/GameAddParticipant.test.ts"
Task: "GameParticipantsFields tests in .../__tests__/GameParticipantsFields.test.ts"
Task: "ParticipantPositionCell tests in .../__tests__/ParticipantPositionCell.test.ts"
Task: "GameForm count test in .../__tests__/GameForm.test.ts"
```

---

## Implementation Strategy

### MVP First (User Stories 1 and 2)

1. Phase 1 and Phase 2 (shared rule, schema, lineup state).
2. Phase 3 (US1): picks become rows on both screens.
3. Phase 4 (US2): one save, atomic on the server, button on the title line.
4. **STOP and VALIDATE** with quickstart steps 1–5 and 9–11: this fixes the reported bug.
5. Ship if ready (the score inputs and the position selector removal are separate increments).

### Incremental Delivery

1. Foundation → US1 + US2 (bug fixed and one-click save) → validate.
2. Add US3 (full score with the goals check) → validate.
3. Add US4 (selector removed) → validate.
4. Polish: e2e, changelogs, lint, full run, quickstart.

### Suggested commit groups (constitution: semantic grouping)

- `feat(shared)`: T002–T004
- `feat(cms)`: T005–T006, T019–T020, T024–T025, T029, T032, T037
- `feat(frontend)`: lineup, components, pages (T007–T018, T021–T023, T026–T028, T030–T031, T033–T036, T038)
- `docs`: T040 changelogs

---

## Notes

- [P] tasks touch different files and have no dependency on unfinished work.
- Verify each test fails before implementing it.
- Stop at any checkpoint to validate the story on its own.
- The per-participant API endpoints stay as they are; only the admin game form stops using them.
