# Implementation Plan: Fix Game Creation Form

**Branch**: `release/1.1.0` (spec dir `034-fix-game-create-form`) | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/034-fix-game-create-form/spec.md`

## Summary

On `admin/games/create`, picking a player does nothing because there is no game id yet and every pick is saved immediately through a per-player endpoint. The fix stages the lineup in the form (a client-side list that the dropdown, table and count read), removes the position selector from "Anotar jugador", and saves the game, its participants and the two new goals values with the single "Guardá el partido" button, now placed on the title line. To keep that one click atomic, `POST /games` and `PATCH /games/:id` accept an optional `participants` array (and, for admins, the scores) and apply everything in one database transaction. A shared pure function validates the lineup rules (cap, goals vs team score) for both the form and the CMS. The same staged form serves the edit screen.

## Technical Context

**Language/Version**: TypeScript 5.x strict, Node.js >= 23, Vue 3 `<script setup>`, Nuxt 4

**Primary Dependencies**: Express, Prisma (PostgreSQL), Zod, Redis cache invalidation (CMS); `@nuxt/ui` 4, Pinia, `@nuxtjs/i18n` (frontend); `@ministrosfc/shared`

**Storage**: PostgreSQL via Prisma. No schema change or migration: `Game.homeTeamScore`/`awayTeamScore` and `GameParticipant` fields already exist.

**Testing**: Jest (CMS), Vitest + Vue Test Utils (frontend and shared where present), Playwright for the admin flow if the existing admin e2e covers games

**Target Platform**: Web admin area (desktop first, usable on phone)

**Project Type**: Web application, monorepo (shared + cms + frontend)

**Performance Goals**: pick-to-row under 1 s (one player read per pick, then local state); saving a 14-player lineup is one request and completes in under 2 s

**Constraints**: atomic save (no half-created game); who may create and edit games unchanged (the goals inputs are open to all of them; status stays admin-only); existing per-participant endpoints keep working for signup flows; game cap rules unchanged

**Scale/Scope**: about 14 participants per game; one shared function, 2 CMS service methods and schemas, 1 composable, 4 changed admin components, 2 new components, 2 admin pages, i18n keys

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Status |
|------|--------|
| I. Feature-driven: scoped unit with user impact | Pass: admin game creation/edit form |
| II. Spec before implementation | Pass: spec 034 clarified (5 answers) |
| III. Plan-driven | Pass: this plan, research, data model, contract, quickstart |
| IV. TDD (tests first, 80%+) | Pass: tasks put tests before implementation |
| V. Page decomposition (no >30-line blocks in `pages/`; named blocks extracted) | Pass: new `GameFormHeader` and `GameScoreFields` components; pages stay wiring |
| V. Page meta declaration | Pass: unchanged on both admin pages |
| VI. Data flow: no optimistic UI; UI state synced to server before acknowledging | Pass: staged state is submitted, the UI navigates only after the server confirms |
| VII. Shared types: cross-package shapes and rules in `@ministrosfc/shared` | Pass: `GameParticipantInput` and `validateGameLineup` live in shared; CMS domain schemas under `src/types/games/` |
| VIII. Changelog (root and per package) | Pass: tracked in tasks |
| i18n: user-visible strings through `t()` | Pass: new `adminGameForm.*` keys |
| Enums over raw strings (`Position`, `GameStatus`) | Pass |
| Git conventions: semantic commits by scope | Pass: planned commit groups (shared, cms, frontend, docs) |

Post-design re-check: no violations; Complexity Tracking not needed.

## Project Structure

### Documentation (this feature)

```text
specs/034-fix-game-create-form/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   └── games-api.md     # Phase 1
├── checklists/requirements.md
└── tasks.md             # /speckit.tasks (not created here)
```

### Source Code (repository root)

```text
packages/
├── shared/src/
│   ├── types/game.ts                       # + GameParticipantInput; GameCreate/UpdatePayload changes
│   └── utils/gameLineup.ts                 # + validateGameLineup (new, exported from index)
├── cms/
│   ├── src/types/games/                    # + participant input Zod schema (new domain folder)
│   ├── src/routes/games.ts                 # create/update schemas accept participants and scores
│   ├── src/services/GameService.ts         # createGame / updateGame apply lineup in one transaction
│   └── tests/unit/GameService.test.ts      # + lineup and score cases (and route-level tests)
└── frontend/
    ├── src/composables/useGameLineup.ts    # + staged lineup state (new)
    ├── src/utils/gameCreationDraft.ts      # draft keeps rows and goals
    ├── src/components/pages/admin/games/
    │   ├── GameFormHeader.vue              # + title row with the save button at the far right (new)
    │   ├── GameScoreFields.vue             # + Ministros / rival goals inputs (new)
    │   ├── GameForm.vue                    # form id, staged lineup, validation, no in-card submit
    │   ├── GameAddParticipant.vue          # player dropdown only; adds to the lineup
    │   ├── GameParticipantsFields.vue      # table reads staged rows; local edits
    │   ├── ParticipantPositionCell.vue     # local position change (no API)
    │   └── GameParticipantRemoveModal.vue  # deleted (removal is local and reversible)
    ├── src/pages/admin/games/create.vue    # header component, single createGame call
    ├── src/pages/admin/games/[id]/index.vue# header component, single updateGame call
    ├── src/stores/admin-games.ts           # drop participant-modal state and saved-game cap getter
    ├── i18n/locales/es.json                # + adminGameForm.* keys
    └── tests (colocated __tests__ and tests/unit)
```

**Structure Decision**: web-application monorepo changes across the three existing packages, following the constitution's file organization (shared rules in `shared`, CMS domain schemas under `src/types/games/`, page sub-components under `components/pages/admin/games/`). No new package or database table.

## Design Overview

1. **Shared rule first**: `validateGameLineup` (cap, duplicates, goals vs team score) is pure and fully unit-tested; both sides call it.
2. **CMS**: schemas accept `participants` (+ the two scores, for any role allowed to create or edit a game). `createGame` builds the nested participant creates; `updateGame` diffs the lineup (create/delete/update) in the existing transaction style; cache and status recalculation as before. Existing routes untouched.
3. **Frontend state**: `useGameLineup` owns rows; the dropdown excludes `rows`, the table renders rows, the count and cap come from rows, the header shows the live total. Stats and position edits mutate rows only.
4. **Form and pages**: the form validates before emitting; pages build one payload and call `createGame`/`updateGame` once, keep input on failure, and navigate only on success. The header component hosts the save button via the HTML `form` attribute.
5. **Detour draft**: `gameCreationDraft` carries rows and scores through the "create team" round trip.
6. **Cleanup**: remove the remove-modal, its store state and the now-unused immediate-save code paths from the form.

## Risks and Rollback

- **Risk**: diffing the lineup on update could drop stats if the client omits them. Mitigation: the form always sends the full row (stats included) and the CMS test covers keep/add/remove/update.
- **Risk**: editors can now record scores, so a wrong total could skew standings. Mitigation: the server mirrors the validation rule, and `status` (which decides when a game counts as played) stays admin-only.
- **Rollback**: the API change is additive (optional fields); reverting the frontend commits restores the old flow with no data migration. Per-participant endpoints remain in place throughout.

## Complexity Tracking

No constitution violations to justify.
