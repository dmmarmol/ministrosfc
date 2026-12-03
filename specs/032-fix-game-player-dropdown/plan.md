# Implementation Plan: Game Player Dropdown Shows Every Player

**Branch**: `develop` (spec dir `032-fix-game-player-dropdown`) | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/032-fix-game-player-dropdown/spec.md`

## Summary

`GameAddParticipant.vue` requests only ACTIVE players, so inactive players cannot be added to a game. Fix: load all players (every page, status `ALL`) with their `currentPosition`, and render them in a reusable `UiPlayerSelect` (extending the existing generic `components/ui/Player/Select.vue`) that mirrors `Position/Select.vue`: `UiPositionLabel` in the `#item-leading` slot, full name in `#item-label`. The position dropdown on each participant row (`Position/Select.vue` as used by `ParticipantPositionCell.vue`) is also fixed so every option renders its `UiPositionLabel`. Frontend only; the CMS already supports `status=ALL` and returns `currentPosition`.

## Technical Context

**Language/Version**: TypeScript 5.x strict, Vue 3 `<script setup>`, Nuxt 4

**Primary Dependencies**: `@nuxt/ui` 4 (`USelectMenu`), `@nuxtjs/i18n`, Pinia, `@ministrosfc/shared`

**Storage**: N/A (reads `GET /api/v1/players`, unchanged)

**Testing**: Vitest + Vue Test Utils (frontend); no CMS change, so no Jest work

**Target Platform**: Web (admin area)

**Project Type**: Web application (frontend change only)

**Performance Goals**: Dropdown filters in under 1 s with the full roster (hundreds of players)

**Constraints**: Public players endpoint caps `limit` at 500; other consumers of the composable (statistics filters) keep current behavior

**Scale/Scope**: One admin component, one composable, one shared UI component, i18n keys, tests

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Status |
|------|--------|
| TDD: tests written before implementation (80%+) | Pass: tasks order tests first |
| Shared types / enums over string literals (`PlayerStatus`, `OPTION_FILTER_ALL`, `Position`) | Pass |
| Spanish strings via `t()` and `es.json` | Pass: new keys added |
| Page/component decomposition (reusable component, not inline markup) | Pass |
| Design tokens / existing `UiPositionLabel`, no hex/palette classes | Pass |
| No duplicated helpers (reuse `resolveSelectedValue`) | Pass |
| CHANGELOG + version bump on PR | Pass: tracked in tasks |

Post-design re-check: no violations; Complexity Tracking not needed.

## Project Structure

### Documentation (this feature)

```text
specs/032-fix-game-player-dropdown/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/ui-contract.md
└── tasks.md             # /speckit.tasks
```

### Source Code (repository root)

```text
packages/frontend/
├── i18n/locales/es.json                                   # new keys (playerSelect.*)
└── src/
    ├── composables/useStatisticsAvailablePlayers.ts       # ALL status, paging, position in items
    ├── components/ui/Player/Select.vue                    # name + position label, search, empty/loading/error states
    ├── components/ui/Position/Select.vue                  # fix option label rendering in participant rows
    ├── components/pages/admin/games/GameAddParticipant.vue# use UiPlayerSelect with all players
    └── (tests next to each: composable, Player/Select, GameAddParticipant)
CHANGELOG.md, packages/frontend/CHANGELOG.md, package.json versions
```

**Structure Decision**: Frontend-only change inside existing directories. No new component file: `ui/Player/Select.vue` is extended (its only other consumer, `PlayerForm.vue` "Invitado por", keeps working because new props are optional and items without a position render name only).

## Complexity Tracking

No violations.
