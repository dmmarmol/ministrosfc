# Implementation Plan: Automatic Player Status Calculation

**Branch**: `feat/025-player-status-auto-calculation` (spec directory `specs/030-player-status-auto-calculation`) | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/030-player-status-auto-calculation/spec.md`

## Summary

`Player.status` (ACTIVE / INACTIVE) stays the displayed value everywhere. A new `Player.statusMode` (`AUTO | MANUAL`) decides who owns it:

- **AUTO**: a single `PlayerStatusService.recalculate()` sets `status` for every AUTO registered player. A player is ACTIVE when they are a CONFIRMED participant in at least `minActiveGames` (default 2) of the team's last 4 COMPLETED games (by `date`), else INACTIVE.
- **MANUAL**: the admin pinned ACTIVE or INACTIVE; recalculation never touches the row.
- **Triggers** (all call the same service, never throwing into the caller): a game transition into COMPLETED (admin `PATCH` and `GameStatusTransitionJob`), participant changes on a COMPLETED game (`GameService` add/remove and `ParticipationService` admin modify, signup, remove), saving the minimum-games setting, switching a player to Auto, and once at the end of the CSV import.
- **Admin dropdown**: Activo / Inactivo / Auto, a new admin-only component; the public `UiPlayerStatusSelect` filter is untouched.
- **`/admin/settings`** (Admin only): a list of settings backed by a generic `AppSetting` key/value table and a code-side registry (key, default, min, max). The first setting is the minimum number of games.

Existing players are migrated to AUTO (guests to MANUAL) and recalculated once by a backfill script run at release.

## Technical Context

**Language/Version**: TypeScript 5.x strict, Node.js >= 23, npm >= 10

**Primary Dependencies**: Express, Prisma, Zod, Pino, Redis cache (CMS); Nuxt 4, Vue 3 `<script setup>`, Pinia, `@nuxt/ui` 4, Tailwind 4, `@nuxtjs/i18n` (frontend); `@ministrosfc/shared`. No new dependencies.

**Storage**: PostgreSQL via Prisma: new enum `PlayerStatusMode`, new column `Player.statusMode`, new table `AppSetting`. Redis player-list and statistics caches are invalidated after any recalculation that changed a row.

**Testing**: Jest (CMS unit + integration, TDD), Vitest + Vue Test Utils (frontend), Playwright E2E for the dropdown and settings flow

**Target Platform**: Fly.io web service + Nuxt SSR app; admin panel used mostly on desktop, must still work at 320px

**Project Type**: web application, npm-workspaces monorepo (`shared`, `cms`, `frontend`)

**Performance Goals**: recalculation is 4 queries regardless of roster size (last-4 game ids, one `groupBy` on participants, two `updateMany`); it runs about once a week plus admin actions, so cost is negligible

**Constraints**: club scale (hundreds of players, low thousands of appearances); recalculation must be idempotent and must never block or fail a game transition; no secrets or real data in fixtures; Spanish only, all new strings via `t()`

**Scale/Scope**: 1 migration + 1 backfill script, 2 CMS services, 1 CMS route, 3 CMS hook-ins (game service, transition job, import handler), 1 shared type module, 1 admin page, ~4 admin components, 1 composable, i18n keys

## Constitution Check

*GATE: passes before research and after design.*

| Principle | Status | Notes |
| --- | --- | --- |
| I Feature-driven | Pass | One user-visible capability with its own spec |
| II Spec-first | Pass | `spec.md` clarified, checklist complete |
| III Plan-driven | Pass | This plan, research, data model, contracts, quickstart |
| IV TDD / 80% coverage | Pass | Tasks put failing tests before each step (see Test strategy); the pure rule function is unit-tested exhaustively |
| V Component isolation | Pass | `pages/admin/settings.vue` is a routing entry (meta + composable wiring); UI lives in `components/pages/admin/settings/`; `definePageMeta` declares `requiresRole: "admin"` |
| VI Data flow / URL params | Pass | Server is source of truth; the settings form saves, waits for the response and refetches before showing success. No filter state is added, so no URL params |
| VII Shared types | Pass | `PlayerStatusMode`, window constant, setting keys/definitions and DTOs in `@ministrosfc/shared`; CMS-only schemas/rows under `packages/cms/src/types/settings/` and `types/players/` (barrels re-exported from `types/index.ts`) |
| VIII Changelog | Pass | Root + `cms`, `frontend`, `shared` `[Unreleased]` entries; version bump is a release step |
| Secrets / public repo | Pass | No secrets; no data files committed |

No violations, so Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/030-player-status-auto-calculation/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── player-status.md
│   └── settings.md
├── checklists/requirements.md
└── tasks.md              # /speckit.tasks (not created here)
```

### Source Code (repository root)

```text
packages/
├── shared/src/types/
│   ├── player.ts                 # + PlayerStatusMode, Player.statusMode (admin only), PlayerStatusSelection
│   ├── settings.ts               # NEW: AppSettingKey, definitions registry, DTOs
│   └── index.ts                  # re-export
├── cms/
│   ├── prisma/
│   │   ├── schema.prisma         # + enum PlayerStatusMode, Player.statusMode, model AppSetting
│   │   └── migrations/20261201120000_player_status_mode_app_settings/
│   ├── src/
│   │   ├── types/
│   │   │   ├── players/{index,queries,internal}.ts   # NEW: status-change schema, recalculation row types
│   │   │   ├── settings/{index,queries,responses}.ts # NEW: value schema per key, DTOs
│   │   │   └── index.ts                              # re-export barrels
│   │   ├── models/AppSetting.ts                      # NEW: get/upsert/list
│   │   ├── models/Player.ts                          # statusMode in select/serializer; bulk status update
│   │   ├── services/
│   │   │   ├── PlayerStatusService.ts                # NEW: rule + recalculate + recalculateSafely
│   │   │   ├── SettingsService.ts                    # NEW: registry-backed get/set + triggers recalculation
│   │   │   ├── PlayerService.ts                      # set status/mode, guest = MANUAL
│   │   │   ├── ParticipationService.ts               # guest signup = MANUAL; participant-change trigger on COMPLETED games
│   │   │   ├── ProfileService.ts                     # only if it creates players (check in T015)
│   │   │   ├── GameService.ts                        # hook: transition into COMPLETED, participant edits
│   │   │   └── csv-import/{handler,import-jugadores}.ts  # AUTO on import + one recalculation
│   │   ├── jobs/GameStatusTransitionJob.ts           # hook after IN_PROGRESS -> COMPLETED
│   │   ├── routes/{players,settings}.ts              # PATCH /players/:id/status (extended), /api/v1/settings
│   │   ├── config/server.ts                          # mount settingsRouter
│   │   └── scripts/backfill-player-status.ts         # NEW: one-off recalculation for release
│   └── tests/{unit,integration}/...
└── frontend/
    ├── src/
    │   ├── pages/admin/settings.vue                  # routing entry only
    │   ├── components/pages/admin/settings/
    │   │   ├── SettingsList.vue
    │   │   └── SettingNumberField.vue
    │   ├── components/pages/admin/players/
    │   │   ├── PlayerStatusSelectionSelect.vue       # NEW Activo/Inactivo/Auto (admin only)
    │   │   └── PlayerForm.vue                        # swaps in the new select, sends statusMode
    │   ├── composables/usePlayers.ts                    # + updatePlayerStatusSelection
    │   ├── composables/admin/useAppSettings.ts
    │   ├── utils/player-status.ts                        # NEW: toStatusSelection / fromStatusSelection
    │   └── layouts/admin.vue                         # + "Configuración" link (Admin only)
    ├── i18n/locales/es.json                          # admin.settings.*, common.auto, admin.players.status*
    └── tests/...
```

**Structure Decision**: follows the existing monorepo layout. The recalculation rule lives in one CMS service called from every trigger so the rule exists in exactly one place. Settings are a generic registry plus table (not a one-column `Settings` row) so future settings are a registry entry plus a form field, with no migration.

## Design decisions

1. **`statusMode` over a boolean or an override column** (chosen with the user): `status` keeps its meaning, so public reads, filters and the shared `PlayerStatus` enum do not change.
2. **Rule is a pure function** `isActive(appearancesInWindow, minActiveGames)` plus one orchestrating `recalculate()`. The window is the constant `PLAYER_STATUS_WINDOW_GAMES = 4` in shared; only `minActiveGames` is a setting.
3. **"Last four"** = the 4 most recent games with `status = COMPLETED`, ordered by `date desc` then `createdAt desc` as a deterministic tiebreak. Cancelled/scheduled/in-progress never count.
4. **"Played"** = a `GameParticipant` with `confirmationStatus = CONFIRMED` and a non-null `playerId` in one of those games.
5. **Scope of the update**: only `statusMode = AUTO` and `playerType = REGISTERED`. Guests are never touched. Two `updateMany` calls (to ACTIVE, to INACTIVE), each filtered to rows whose value would actually change, so repeated runs write nothing (FR-016) and logs report real changes only (FR-014).
6. **Failure isolation (FR-017)**: `recalculateSafely(reason)` catches and logs errors and is what every game-side trigger calls. The settings save and the "switch to Auto" call the throwing `recalculate()` variant so the admin sees a failure and nothing is half-applied.
7. **Triggers**:
   - `GameService.updateGame`: when the previous status was not COMPLETED and the saved status is COMPLETED (independent of whether scores were sent).
   - `GameStatusTransitionJob`: when `toCompleted.count > 0`, once after the batch, not per game (edge case: several games complete in one run).
   - Participant changes on a COMPLETED game (corrected attendance): `GameService.addParticipantToGame` and `removeParticipantFromGame`, `ParticipationService.adminModifyParticipant`, `signupParticipant` and `removeParticipant`. `updateParticipantStats` is excluded (it does not change attendance).
   - **Cadence**: the club plays about one game per week, so in practice the recalculation runs about once a week (plus admin actions). The scheduled job is picked up on the next games read (at most one run per 5 minutes), which is fine at this cadence. No extra scheduler is added.
   - `SettingsService.set(minActiveGames)` and `PATCH /players/:id/status` with `AUTO`.
   - CSV import handler, once, after `importApariciones`, only on success. Imported players are written with `statusMode = AUTO`; the CSV status column is no longer authoritative (it only seeds a placeholder that the recalculation overwrites).
8. **Settings registry** in `@ministrosfc/shared`: `{ key: "players.minActiveGames", default: 2, min: 1, max: 4, type: "integer" }`. CMS validates values with a Zod schema derived from the registry; the frontend renders fields from the same registry and takes labels from `es.json`. The DB stores only overrides; a missing row means the default (spec edge case "Setting never saved").
9. **Authorization**: `/api/v1/settings` is Admin only (FR-021). The status endpoint keeps its current guard (Editor+, DT only for guests); DT can never send `AUTO` because guests are excluded (422).
10. **Admin-only exposure of the mode (FR-010)**: `statusMode` is selected and serialized only for Editor+ requests; the public player serializers (`PlayerPublic`) do not include it. An integration test asserts the public player and roster responses have no `statusMode` key.
11. **Dropdown**: a new `PlayerStatusSelectionSelect` maps form state `{ status, statusMode }` to three options and back, and shows the resulting status badge when Auto is selected. The existing `UiPlayerStatusSelect` (also the public/admin filter) is not modified, avoiding a regression on statistics pages.
12. **Caching**: after any recalculation that changed rows, call `PlayerService.invalidateCache()` and the statistics cache invalidation already used by `GameService.invalidateCache()`, always after the transaction commits.
13. **Release**: the migration adds columns/table with defaults (`AUTO`, then guests set to `MANUAL`); `npm run backfill:player-status -w @ministrosfc/cms` performs the one-time calculation and is added to `docs/guides/DEPLOYMENT.md` as a post-migration step for DEV and PROD. It is idempotent.
14. **Transactions and dependencies**: `recalculate(reason, tx?)` takes an optional Prisma transaction client so the settings save and the switch to Auto commit or roll back as one unit. `PlayerStatusService` reads the minimum through the `AppSetting` model, so the CMS dependency direction is `SettingsService → PlayerStatusService → AppSetting model` with no cycle.
15. **Guest statusMode at every creation site**: `PlayerService`, guest signup in `ParticipationService`, `ProfileService` and the `Player` model set `statusMode` from `playerType` (registered `AUTO`, guest `MANUAL`), so no guest ever shows "Auto".
16. **Frontend status change in one place**: pure mappers `toStatusSelection` / `fromStatusSelection` in `packages/frontend/src/utils/player-status.ts` are shared by `PlayerStatusSelectionSelect` and by `usePlayers().updatePlayerStatusSelection(id, selection)` (extends the existing composable and calls `PATCH /players/:id/status`). Components never build the status payload themselves.

## Test strategy (TDD)

- **Unit (CMS)**: rule boundaries (0, 1, 2, 3, 4 appearances; minimum 1..4); window selection (fewer than 4 games, ties on date, out-of-order completion, non-COMPLETED excluded); MANUAL and GUEST untouched; idempotence; safe wrapper swallows errors; settings registry validation (0, 5, 2.5, "a", null rejected; default when unset).
- **Integration (CMS)**: complete a game via `PATCH` and via the transition job and assert statuses; pin then Auto; settings save recalculates and rejects invalid values; Editor/DT/anonymous get 403/401 on settings; CSV import sets AUTO and recalculates once; public responses omit `statusMode`; player create (registered = AUTO, guest = MANUAL).
- **Frontend (Vitest)**: `PlayerStatusSelectionSelect` option set and mapping; `PlayerForm` payload; `SettingNumberField` validation and Spanish messages; `SettingsList` save flow and error state; admin nav shows the link only for Admin; `i18n-keys.test.ts` stays green.
- **E2E (Playwright)**: Admin changes the minimum, sees the roster update; pins a player and completes a game.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Moving a game out of COMPLETED or deleting one changes the "last four" but the spec only triggers on entering COMPLETED (FR-006) | Accepted per spec; statuses self-correct on the next completion, setting save or switch to Auto. Noted for a possible follow-up |
| Recalculation failure leaves stale statuses | Logged with reason; next trigger heals; backfill script can be rerun |
| Two admins save the setting concurrently | Last write wins; recalculation always reads the stored value |
| `statusMode` leaking to public responses | Dedicated serializer and a regression test on public endpoints |
| PlayerForm multipart payload now carries a mode | Server schema accepts `statusMode`; legacy `status`-only requests are treated as MANUAL |
| Rollback | Column and table are additive; reverting the code leaves `status` intact. Down path: drop `statusMode` and `AppSetting` in a follow-up migration |

## Complexity Tracking

No constitution violations.
