# Implementation Plan: Admin Player Edit with Games Played

**Branch**: `039-admin-games-played-by-player` | **Date**: 2026-12-04 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/039-admin-games-played-by-player/spec.md`

## Summary

The admin player edit page gets a right-hand white box listing the games the player attended (confirmed), with the "Cantidad" limit dropdown and a sort dropdown in a filters-style heading. Each row links to its game and edits the position played and the four stats. Cancelar and Guardá los cambios move to the title row (as in the game form) and one save stores the player and every changed game row atomically. The admin players list stops asking the CMS for ACTIVE players when its filter reads "Todos los estados".

Approach (details in [research.md](./research.md)):

- **CMS**: new `GET /api/v1/players/:id/games` (the player's confirmed games, newest N, ordered by `sort`) and an optional `games` field on `PATCH /api/v1/players/:id`, applied in the same transaction as the player fields, with the game-level rules (player goals must fit the team score) re-checked.
- **Shared**: row, query and update contracts in `@ministrosfc/shared`.
- **Frontend**: a games panel (page-scoped components), a composable that keeps pending edits apart from the fetched page, the game form's header reused, and the "Cantidad" select shared with the schedule filters.
- **Bug**: the players list sends `status=ALL` (the CMS already understands it) instead of omitting the parameter.

## Technical Context

**Language/Version**: TypeScript 5.x strict, Node.js >= 23

**Primary Dependencies**: Express, Prisma, Zod (CMS); Nuxt 4, Vue 3, Pinia, `@nuxt/ui` 4, `@nuxtjs/i18n` (frontend); `@ministrosfc/shared`

**Storage**: PostgreSQL via Prisma. No schema change: `GameParticipant` already holds `position`, `goalsScored`, `assists`, `yellowCards`, `redCards`, `confirmationStatus`.

**Testing**: Jest (CMS unit + integration), Vitest + Vue Test Utils (frontend), shared Jest

**Target Platform**: Admin pages of the web app (desktop and mobile layouts)

**Project Type**: Web application, npm-workspaces monorepo (shared, cms, frontend)

**Performance Goals**: Games list answers in under 1 s for a player with 200 games; page edits never trigger a refetch that drops drafts.

**Constraints**: Atomic save (FR-008, FR-010); no partial writes; no schema migration; Spanish strings through `t()`; `page`/`limit` naming (the project rule), so the sort is a separate `sort` parameter.

**Scale/Scope**: Club-sized: tens to low hundreds of games per player; one new endpoint, one extended endpoint, about 6 new frontend files.

## Constitution Check

*GATE: passes before Phase 0 and after Phase 1.*

| Principle | Status | Note |
|-----------|--------|------|
| I Feature-Driven | Pass | One user-visible feature plus a small related bug fix in the same area. |
| II Spec-first | Pass | `spec.md` clarified (3 answers) before this plan. |
| III Plan-driven | Pass | This plan, then `/speckit.tasks`. |
| IV TDD, 80%+ | Pass | Tests are listed per unit below; tasks will order them first. |
| V Component isolation | Pass | The pages stay routing entry points; the panel, filters, row and header are components under `components/pages/admin/players/`. The "Cantidad" select is extracted once and reused. |
| VI Data flow, URL params | Pass | `limit` and `sort` live in the URL through `useUrlFilters`/`useQueryParams`; defaults are not written to the URL. Pending edits are UI state that only reaches the server on save, and the UI is not updated until the server answers. |
| VII Shared types | Pass | `PlayerGameRow`, `PlayerGamesQuery`, `PlayerGameUpdate` go to `packages/shared/src/types/`; Zod schemas in `cms/src/types/players/queries.ts`. |
| VIII Changelog | To do | Root, `packages/cms`, `packages/frontend`, `packages/shared` entries are in tasks. |
| Project rules | Pass | Enums over literals (`ConfirmationStatus`, `Position`, `OPTION_FILTER_ALL`); `limit` naming kept; `t()` for every new string; `UiPositionSelect` reused; admin pages are not yet i18n-converted, so new admin strings still go through `t()` as the spec requires (FR-019). |

No violations, so Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/039-admin-games-played-by-player/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── player-games.md
├── checklists/requirements.md
└── tasks.md            # created by /speckit.tasks
```

### Source Code (repository root)

```text
packages/shared/src/types/
└── player-games.ts                     # PlayerGameRow, PlayerGamesQuery, PlayerGameUpdate, GamesSort enum + tests

packages/cms/src/
├── types/players/queries.ts            # playerGamesQuerySchema, playerGamesUpdateSchema
├── models/GameParticipant.ts           # findConfirmedByPlayer(playerId, {limit, sort})
├── services/PlayerService.ts           # listPlayerGames(); updatePlayer(..., games?) in one transaction
├── services/GameService.ts             # reuse assertValidLineup per affected game (export helper)
└── routes/players.ts                   # GET /:id/games ; PATCH /:id accepts `games`, role split
packages/cms/tests/                     # unit (service, schemas) + integration (routes)

packages/frontend/
├── src/pages/admin/players/[id]/edit.vue            # wiring only: header, form, panel, one save
├── src/components/ui/LimitSelect.vue                # "Cantidad" select, shared with the schedule
├── src/components/pages/schedule/ScheduleFilters.vue# uses UiLimitSelect (no visual change)
├── src/components/pages/admin/players/
│   ├── PlayerForm.vue                               # `formId` + `hideSubmit` (create page unchanged)
│   ├── PlayerGamesPanel.vue                         # white box: heading + list + states
│   ├── PlayerGamesFilters.vue                       # Cantidad + Orden
│   └── PlayerGameRow.vue                            # link, position select, 4 stats
├── src/composables/usePlayerGames.ts                # fetch + drafts + save payload
├── src/pages/admin/players/index.vue                # status=ALL fix
└── i18n/locales/es.json                             # new keys
```

**Structure Decision**: Web-application layout of the existing monorepo. The CMS exposes the list and the combined write; the frontend keeps drafts in a composable so the panel, filters and save button share one source of truth.

## Test plan (TDD order)

1. **shared**: sort enum and schema-facing helpers.
2. **CMS unit**: query schema (limit `ALL`/25/50/100, sort), update schema (non-negative integers, unique `gameId`), `listPlayerGames` selects the most recent N confirmed games then orders them, `updatePlayer` rolls everything back when one game breaks the goals rule, unconfirmed or foreign participations are rejected.
3. **CMS integration**: role split (EDITOR may send only `games`; player fields still need ADMIN), 404 for an unknown player or a game the player did not attend, cache invalidation and status recalculation hooks fire.
4. **Frontend unit**: `PlayerGameRow` (stat validation, position select), `PlayerGamesFilters`, `PlayerGamesPanel` (empty, loading, error), `usePlayerGames` (drafts survive limit/sort changes; only changed rows in payload), edit page (header buttons, single submit, failure keeps edits, Cancelar discards), create page shows no panel, players list sends `status=ALL` and shows both statuses.
5. **Manual QA** per [quickstart.md](./quickstart.md).

## Risks

- **Role mismatch today**: the edit page needs EDITOR but `PATCH /players/:id` needs ADMIN, so an editor already cannot save player fields. The new split keeps that and lets an editor save game rows only.
- **Goals rule**: editing a player's goals can exceed the game's team score; the CMS rejects it with the existing message and nothing is stored.
- **Concurrent edits**: last write wins, as on the game page (spec left this low impact).
