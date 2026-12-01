---
description: "Task list for Game Player Dropdown Shows Every Player"
---

# Tasks: Game Player Dropdown Shows Every Player

**Input**: Design documents from `/specs/027-fix-game-player-dropdown/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ui-contract.md, quickstart.md

**Tests**: Included (constitution requires TDD, 80%+ coverage). Write each test first and confirm it fails.

**Format**: `- [ ] T### [P?] [US#] Description with file path` — `[P]` = different files, no dependency on unfinished tasks.

Paths are relative to the repo root; frontend is `packages/frontend`. US3 (reusable component) is delivered by T008–T009 and has no tasks of its own.

## Phase 1: Setup

- [x] T001 Add i18n keys `playerSelect.placeholder` ("Elegí un jugador"), `playerSelect.empty`, `playerSelect.loading` and `playerSelect.error` to `packages/frontend/i18n/locales/es.json` (keep `tests/unit/i18n-keys.test.ts` green)

## Phase 2: Foundational (blocks US1 and US2)

**Goal**: Composable returns every player with position, plus loading and error state.

- [x] T002 Write failing tests in `packages/frontend/src/composables/__tests__/useStatisticsAvailablePlayers.test.ts`: (a) `OPTION_FILTER_ALL` requests `status=ALL`, `limit=500`; (b) follows `totalPages` and merges pages deduplicated by id; (c) `null` status still requests ACTIVE; (d) items expose `position` from `currentPosition` (`Position | null`) and are sorted by label with `localeCompare`; (e) a failed request sets `error` and yields no partial list
- [x] T003 Update `packages/frontend/src/composables/useStatisticsAvailablePlayers.ts`: accept `PlayerStatus | typeof OPTION_FILTER_ALL | null`; for ALL send one `status: OPTION_FILTER_ALL` request with `limit: 500` and loop pages until `totalPages`; replace the ACTIVE+INACTIVE merge; map `position: p.currentPosition ?? null`; keep ACTIVE/INACTIVE/null behavior (statistics filters unchanged); return `pending` and `error` from `useAsyncData`. Before declaring the response type locally, check `@ministrosfc/shared` for an existing players-list response type and reuse it; if none exists, keep the local shape and note in a comment that it is intentionally local
- [x] T004 Confirm against a running CMS that `GET /api/v1/players?status=ALL&limit=500` returns `currentPosition` and `totalPages` (see quickstart); if absent, stop and revise plan research D3 — confirmed: 82 players, ACTIVE and INACTIVE, `meta.totalPages` = 1, `currentPosition` present

**Checkpoint**: T002 passes.

## Phase 3: User Story 1 - Admin can pick any player (P1) 🎯 MVP

**Goal**: Inactive players appear and can be added; participants excluded.

**Independent Test**: Active + inactive non-participants both listed on `/admin/games/{id}`; picking an inactive one adds them.

- [x] T005 [US1] Update `packages/frontend/src/components/pages/admin/games/__tests__/GameAddParticipant.test.ts` with failing cases: composable is called with `OPTION_FILTER_ALL`; inactive player is listed; existing participants excluded; full game keeps control disabled with the "cupo máximo" message; selecting adds via `addGameParticipant` with optional position
- [x] T006 [US1] In `packages/frontend/src/components/pages/admin/games/GameAddParticipant.vue` call `useStatisticsAvailablePlayers(OPTION_FILTER_ALL)` (import from `@ministrosfc/shared`, drop the `PlayerStatus` import); keep participant exclusion, disabled and add logic unchanged

**Checkpoint**: Bug fixed; deliverable on its own.

## Phase 4: User Story 2 (+ US3) - Name with position label, reusable (P2)

**Goal**: Each option shows `UiPositionLabel` + name, like `Position/Select.vue`, in a reusable component with search, loading, empty and error states.

**Independent Test**: Options with a position show the label before the name; options without show only the name aligned.

- [x] T007 [P] [US2] Write failing tests in `packages/frontend/src/components/ui/Player/__tests__/Select.test.ts`: label rendered in item-leading when `position` set; no label when missing; two players with the same name each show their own position label; typing filters options by name; selected name shown in the closed field; `update:modelValue` emits id (and `""` on clear); empty text from `playerSelect.empty`; loading state; error text from `playerSelect.error` when `error` is set (no options listed); `disabled` passes through; fallthrough attrs (`id`, `title`) reach the select
- [x] T008 [US2] Rewrite `packages/frontend/src/components/ui/Player/Select.vue` per `contracts/ui-contract.md`: `USelectMenu` with `value-key="value"`, `label-key="label"`, search enabled, `#item-leading` → `UiPositionLabel` (skip when no position), `#item-label` → truncated name, `#empty` slot (error text when `error`), `loading`, `v-bind="$attrs"`, reuse `resolveSelectedValue` from `~/utils/object`, placeholder default via `computed` + `t("playerSelect.placeholder")`; no hex or palette classes. Add a header comment listing props and that it mirrors `Position/Select.vue` (US3)
- [x] T009 [US2] Use `UiPlayerSelect` in `GameAddParticipant.vue` replacing the inline `USelectMenu`, keeping `id="player-select"`, `:disabled`, `:title` and `handleSelectPlayer`; pass `loading` (`pending`) and `error` from the composable; confirm no inline player-option markup remains
- [x] T010 [US2] Add a test for the "Invitado por" field in `packages/frontend/src/components/pages/admin/players/__tests__/PlayerForm.inviter.test.ts`: renders items without `position` and emits the chosen id

## Phase 5: User Story 4 - Position dropdown on participant rows (P2)

**Goal**: Every option of the per-row position dropdown renders its `UiPositionLabel` and name.

**Independent Test**: On a game with participants, open a row's position dropdown: every option shows label + name; the closed field shows the current label + name.

- [x] T011 [US4] Reproduce the defect on `/admin/games/{id}` (Claude in Chrome per AGENTS.md Manual QA; user signs in) and record the root cause in `research.md` as D7. Candidates: `#item-leading` slot props, `:label` override and missing `#leading` for the closed field in `packages/frontend/src/components/ui/Position/Select.vue`, `size="sm"` or table-cell overflow from `ParticipantPositionCell.vue`, `min-w-fit` content clipping — root cause recorded as D7
- [x] T012 [US4] Write failing tests in `packages/frontend/src/components/ui/Position/__tests__/Select.test.ts` plus `packages/frontend/tests/unit/sheet-portal-scope.test.ts` for the stylesheet scope (create the folder if missing) mounting the real `Position/Select.vue` (not a native-select stub): every option renders `UiPositionLabel` plus the readable name; the closed field renders the current position label and name; behavior holds with `size="sm"`; emits cleared value as today
- [x] T013 [US4] Fix `packages/frontend/src/components/ui/Position/Select.vue`, `packages/frontend/src/components/ui/Player/Select.vue` and `packages/frontend/src/assets/sheet.css` (`.sheet-portal` token scope; cause was in the stylesheet scope, not `ParticipantPositionCell.vue`) so T012 passes; use `UiPositionLabel` and `PositionDisplayName` from `@ministrosfc/shared`, no hex or palette classes
- [x] T014 [US4] Check the other `UiPositionSelect` consumers still render correctly (`GameAddParticipant.vue`, `PlayerForm.vue`, `pages/admin/players/index.vue`) and that `ParticipantPositionCell.test.ts`, `GameAddParticipant.test.ts` and `pages/admin/players/__tests__/index-filters.test.ts` stay green

## Phase 6: Polish

- [x] T015 [P] Run `cd packages/frontend && npx vitest run` and `npm run lint:all`; fix failures and check coverage of touched files is at least 80%
- [x] T016 Run the manual checks in `specs/027-fix-game-player-dropdown/quickstart.md`: inactive player added, search returns a match within one second (SC-004), full game, statistics filters unchanged, and each participant row's position dropdown shows labels; clean up any `QA Temp ...` records — done read-only in the browser: all 82 players listed, labels on options and closed fields, search "ale" filters instantly, position filter on `/admin/players` renders; the full-game state is covered by the unit test, not exercised live (it would need writes)
- [x] T017 Add entries under `## [Unreleased]` in the root `CHANGELOG.md` and `packages/frontend/CHANGELOG.md` (Fixed: inactive players missing from the game dropdown; position labels in participant rows. Added: position label in the player dropdown). Do NOT bump the version here: the bump and promotion of `[Unreleased]` happen together in one commit through the `create-release` skill

## Phase 7: Follow-up - typography, centering and row width (FR-013, FR-014)

- [x] T018 [US4] Test first, then implement, the row width: `ParticipantPositionCell.vue` passes `class="w-full"` to `UiPositionSelect` so the select fills its column (`packages/frontend/src/components/pages/admin/games/__tests__/ParticipantPositionCell.test.ts`); measured in the browser: select 251px = column content width 251px
- [x] T019 [P] [US4] Give portaled menu content the site type and ink: `.sheet-portal` sets `font-family: var(--sheet-type)` and `color: var(--sheet-ink)`, without the page background (`packages/frontend/src/assets/sheet.css`, asserted in `packages/frontend/tests/unit/sheet-portal-scope.test.ts`); measured: menu text Courier Prime 14px like the fields
- [x] T020 [P] [US4] Center label and name vertically in `Position/Select.vue` and `Player/Select.vue` (user chose center over baseline): `ui.item: 'items-center'`, `items-center` on the leading wrapper and the closed-field row, no `py-1` on the name; asserted in both select tests; measured: label, name and row centers equal (543.9 each in the first option)

- [x] T021 [US2] Replace the position label in the player dropdown with the status badge (user request): `useStatisticsAvailablePlayers.ts` items carry `status` instead of `position`; `Player/Select.vue` renders name at the left and `UiPlayerStatusBadge` at the far right of each option (inside `#item-label`, keeping the selected check), name only in the closed field; tests updated in `Select.test.ts`, `useStatisticsAvailablePlayers.test.ts` and `GameAddParticipant.test.ts`; checked in the browser

- [x] T022 [US3] Enforce reusability (user request): `UiPlayerSelect` loads its own players when no `items` are given and accepts `excludeIds` and `status`; `GameAddParticipant.vue` drops its own loading and only passes `exclude-ids`; the "Invitado por" field of `PlayerForm.vue` (which passed no list and was empty) uses it, excludes the edited player and is clearable; tests in `Player/__tests__/Select.test.ts`, `GameAddParticipant.test.ts` and `PlayerForm.inviter.test.ts`; checked in the browser on `/admin/players/create`

## Dependencies & Order

- T001 → T002 → T003 → T004 → US1 → US2; T001 must precede T008.
- US4 is independent of Phases 2–4 (different files): T011–T014 can run in parallel with them. T014 runs after T013, and after T009/T010 so all consumers are checked.
- T015 → T016 → T017.

## Parallel Example

After T004: T005–T006 (US1), T007 (US2 test) and T011–T012 (US4 reproduction and test) can start together.

## Implementation Strategy

- **MVP**: Phases 1–3 (the bug fix). Ship-able alone.
- Then US2 (+US3) and US4, then Polish.
