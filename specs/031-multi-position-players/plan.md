# Implementation Plan: Multi-Position Players

**Branch**: `develop` (no dedicated branch) | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/031-multi-position-players/spec.md`

## Summary

A player's position moves from a single value on `Player` to a value recorded per game appearance (`GameParticipant.position`). `Player.position` stays as the *default* position used to seed new appearances. Everything the public sees is derived from the played appearances:

- **Current position** = position of the most recent COMPLETED appearance, falling back to the default. Exposed as `currentPosition` on player reads and used by the roster, the player page and the roster position filter.
- **Position history** = counts per group (goalkeeper, defender, midfielder, forward) and per specific position, from a new public endpoint, rendered on `player/{id}` as expandable groups.
- **Goalkeeper record** = games, goals conceded and clean sheets across GK appearances in COMPLETED games with a final score.
- **Editing**: a new editor-level endpoint changes one appearance's position in any game status. Signup, proxy signup, admin add and guest signup all seed the position from the player's default; the admin add endpoint and control also accept an optional position chosen at add time.
- **Import**: `apariciones.csv` "Posicion" is read into the appearance (today it is deliberately ignored).

A migration adds the column and backfills existing appearances from each player's default position, so history already has a value and later default changes do not rewrite it.

## Technical Context

**Language/Version**: TypeScript 5.x strict, Node.js >= 23, npm >= 10

**Primary Dependencies**: Express, Prisma, Zod, Pino, Redis cache (CMS); Nuxt 4, Vue 3 `<script setup>`, Pinia, `@nuxt/ui` 4, Tailwind 4, `@nuxtjs/i18n` (frontend); `@ministrosfc/shared`

**Storage**: PostgreSQL via Prisma (one new nullable column and index on `GameParticipant`); Redis statistics cache (invalidate on position change and import)

**Testing**: Jest (CMS unit + integration, TDD), Vitest + Vue Test Utils (frontend), Playwright E2E for the admin edit and player page flow

**Target Platform**: Fly.io web service + Nuxt SSR app; mobile-first down to 320px, light and dark

**Project Type**: web application, npm-workspaces monorepo (`shared`, `cms`, `frontend`)

**Performance Goals**: roster and player page stay as fast as today; position derivation is one extra query per request (no N+1)

**Constraints**: club scale (hundreds of players, low thousands of appearances), so derivation at read time is acceptable; no new dependencies; Spanish only, all strings via `t()`

**Scale/Scope**: 1 migration, ~4 CMS service/model changes, 2 new endpoints, 3 new frontend components, 1 shared type module, CSV import column

## Constitution Check

*GATE: passes before research and after design.*

| Principle | Status | Notes |
| --- | --- | --- |
| I Feature-driven | Pass | One user-visible capability with its own spec |
| II Spec-first | Pass | `spec.md` and checklist complete |
| III Plan-driven | Pass | This plan, research, data model, contracts, quickstart |
| IV TDD / 80% coverage | Pass | Tasks must put failing tests before each implementation step (see Test strategy) |
| V Component isolation | Pass | New UI lives in `components/pages/player/`; `pages/players/[id].vue` only wires composables and components; every page already declares `definePageMeta` |
| VI Data flow / URL params | Pass | Server is source of truth; expand/collapse is local UI state, not a filter, so it stays out of the URL. The roster position filter keeps using `useUrlFilter` |
| VII Shared types | Pass | `PositionGroup`, group mapping and the position-history DTOs go in `@ministrosfc/shared`; CMS-only aggregation row types go in `packages/cms/src/types/statistics/internal.ts`; the route schema goes in `queries.ts` |
| VIII Changelog | Pass | Root and `cms`, `frontend`, `shared` changelogs get `[Unreleased]` entries; version bump is a release step, not part of this feature |
| Secrets / public repo | Pass | No secrets; CSV fixtures use synthetic data only (pre-commit blocks CSV data files) |

No violations, so Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/031-multi-position-players/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── api.md
└── tasks.md             # created by /speckit.tasks
```

### Source Code (repository root)

```text
packages/
├── shared/src/types/
│   ├── player.ts                    # + PositionGroup enum, POSITION_GROUP map, positionGroupOf(); Player.currentPosition
│   ├── player-positions.ts          # NEW: PlayerPositionsResponse, PositionGroupCount, GoalkeeperRecord
│   └── game-participant.ts          # + position on GameParticipant/RosterEntry, ParticipantPositionUpdateDTO
├── cms/
│   ├── prisma/
│   │   ├── schema.prisma            # GameParticipant.position + @@index([playerId, position])
│   │   └── migrations/<ts>_participant_position/migration.sql   # column, index, backfill
│   └── src/
│       ├── types/statistics/        # queries.ts (params schema), internal.ts (aggregation rows)
│       ├── types/participants/      # NEW: queries.ts (position body schema), index.ts barrel
│       ├── models/
│       │   ├── GameParticipant.ts   # createParticipant seeds default; updatePosition()
│       │   ├── Player.ts            # currentPosition derivation (DISTINCT ON), filter + sort by it
│       │   └── Statistics.ts        # positionCounts(), goalkeeperGames(); statistics tables use current positions
│       ├── services/
│       │   ├── ParticipationService.ts   # seed position on self/proxy/guest signup; RosterEntry.position
│       │   ├── GameService.ts            # addParticipantToGame seeds; updateParticipantPosition()
│       │   ├── PlayerService.ts          # currentPosition on getPlayerById / searchPlayers
│       │   ├── StatisticsService.ts      # getPlayerPositions() with cache + invalidation
│       │   └── csv-import/               # column-maps.ts (Posicion), helpers.ts (resolveAppearancePosition), import-apariciones.ts
│       ├── scripts/seed-import/          # parseApariciones.ts, transformers/gameParticipants.ts, index.ts (Posicion in the seed script)
│       ├── utils/
│       │   ├── player-positions.ts       # NEW: buildPositionGroups, buildGoalkeeperRecord (pure)
│       │   └── http-cache.ts             # NEW: setCacheControl (no-cache in development)
│       ├── middleware/
│       │   └── access-guards.ts     # NEW: requireEditorAccess, requireAdminAccess (compose authenticate + requireRole)
│       └── routes/
│           ├── participants.ts      # PATCH /:participantId/position (uses requireEditorAccess)
│           └── statistics.ts        # GET /players/:id/positions
└── frontend/src/
    ├── pages/players/[id].vue                       # wire new components only
    ├── components/pages/player/
    │   ├── PlayerPositions.vue                      # NEW: grouped counts, expandable
    │   └── PlayerGoalkeeperStats.vue                # NEW
    ├── components/pages/admin/games/GameParticipantsFields.vue   # position cell uses ParticipantPositionCell
    ├── components/pages/admin/games/ParticipantPositionCell.vue  # NEW: editable position of one participant
    ├── components/pages/admin/games/GameAddParticipant.vue       # optional position select when adding a player
    ├── components/pages/roster / player/PlayerFicha.vue          # show currentPosition
    ├── components/ui/Position/Label.vue             # use shared group map
    ├── composables/useGetPlayerPositionsById.ts     # NEW
    ├── composables/useGames.ts                      # updateGameParticipantPosition, optional position on addGameParticipant
    ├── utils/participant-position.ts                # NEW: appearancePosition (per-game position, else default)
    ├── utils/roster.ts                              # rosterPosition / rosterLineOf (current position)
    └── i18n/locales/es.json                         # new keys
```

**Structure Decision**: existing three-package layout; domain types follow constitution VII (shared for cross-package DTOs, `cms/src/types/statistics` for CMS-internal rows and route schema). No new top-level directories.

## Design Decisions

1. **Appearance position is nullable and the player default is untouched.** `GameParticipant.position Position?`. See [research.md](./research.md) R1.
2. **Current position is derived, not stored.** Computed from the latest COMPLETED + CONFIRMED appearance that has a position, falling back to `Player.position`; exposed as `currentPosition`. `position` keeps meaning "default" so the admin player form and signup seeding do not change meaning. R2.
3. **One shared grouping.** `PositionGroup` and `POSITION_GROUP` in shared replace three divergent copies (roster page lists, `Player.ts` rank map, `Label.vue` line map). RWB and LWB are midfielders; RB and LB are defenders. Only the roster page changes behaviour (carrileros move to its midfield section). R3.
4. **"Played" = game COMPLETED and participation CONFIRMED.** Matches how existing statistics count appearances. R4.
5. **Goals conceded = `awayTeamScore`** (home score is always Ministros FC per `utils/ministros-record.ts`), only when both scores are set. R5.
6. **Separate read endpoint for history** rather than widening the cached player-stats response, so the year filter and existing stats stay untouched. R6.
7. **Backfill in the migration** copies each player's default into their existing appearances. R7.
8. **Import** accepts `Posicion` or `Posición` and uses the existing `mapPosition` helper. A CSV position always prevails over the backfilled default and earlier values; the default is only a fallback for games with no position information; an empty cell never erases a stored position; unknown values warn. R8.
9. **Editor endpoint is token secured through a reusable guard middleware**: `requireEditorAccess` (and `requireAdminAccess`) in `packages/cms/src/middleware/access-guards.ts` compose `authenticate` + `requireRole`; 401 without or with a bad token, 403 for players. The new route uses only the guard, and other admin routes can adopt it by swapping their inline pair for the guard. R9.

## Test strategy (TDD order)

1. Shared: `positionGroupOf` covers every `Position` value (exhaustiveness test fails if a position is added without a group) and pins RB, LB as defenders and RWB, LWB as midfielders.
2. CMS unit: current-position derivation (latest wins, ties, fallback, ignores upcoming/unconfirmed/null), position counts and group sums, goalkeeper record (conceded, clean sheets, missing score excluded, two keepers), signup seeding for self, proxy, guest and admin add.
3. CMS unit: `access-guards` (no header, malformed, expired and wrong-signature tokens give 401; PLAYER gives 403; EDITOR and ADMIN call `next`; `requireAdminAccess` rejects EDITOR; `req.user` is set from the token only).
4. CMS integration: `PATCH …/position` in SCHEDULED, IN_PROGRESS, COMPLETED and CANCELLED games; 401 with no token, a malformed token and an expired token; 403 for a PLAYER token; 200 for EDITOR and ADMIN; 404 for a participant outside the game; the position never changes on a rejected request; `GET …/positions`; players list `currentPosition` and filter; CSV import: valid value overrides a backfilled default and a differing player default, empty keeps a stored position and seeds the default otherwise, unknown warns, accented header works, re-run is idempotent.
5. Frontend unit: `PlayerPositions` (ordering, expand/collapse, `aria-expanded`, keyboard, sums), `PlayerGoalkeeperStats` (hidden without GK games), `PlayerFicha`/roster show `currentPosition`, admin position cell saves and refreshes. `i18n-keys.test.ts` must pass.
6. Playwright: admin changes a position after a game is played, player page shows updated group counts.

Coverage target 80%+ on new code.

## Risks and rollback

- **Backfill makes history look like "always the default position".** Accepted and documented; the CSV import overrides it for every game it covers, and admins can correct the rest per game.
- **Roster sections**: carrileros move from the defence to the midfield section of the roster page. Called out in the changelog.
- **Filter by current position loads positions for all candidate players** (small club). If the player count grows, move the derivation to a SQL view. Rollback: drop the column and index; `Player.position` is unchanged so the old UI keeps working with `position` as a fallback.
- **Cache staleness**: Redis caches are invalidated on position update (`cache:stats:player:<id>:*`, `cache:stats:players:list:*`) and flushed for all players on import completion. Public `GET` responses keep `Cache-Control: max-age=300` in production, so browsers may show the previous position for up to 5 minutes; accepted and documented. In development `setCacheControl` answers `no-cache` so edits show on the next navigation. An import clears all of Redis (`flushall`).

## Deviations from the first plan (as built)

| # | Planned | Built | Why |
| --- | --- | --- | --- |
| 1 | A new composable `useUpdateParticipantPosition.ts` | `updateGameParticipantPosition` and the optional `position` of `addGameParticipant` live in the existing `useGames.ts`; the editable cell is a component, `ParticipantPositionCell.vue` | Matches `updateGameParticipantStats`; one place for admin game requests; the cell is testable on its own |
| 2 | Statistics views unchanged | The statistics queries return the current position | A former keeper would otherwise show as GK in the stats tables while the roster showed a forward (SC-003 consistency) |
| 3 | Seed script left alone | `seed-import` reads `Posicion` too | Ignoring the column there was a bug; both import paths follow one rule |
| 4 | A helper to flush player caches after an import | Nothing new: `markJobCompleted` already runs `flushall` | Already covers it |
| 5 | Unit tests for current-position derivation | Integration tests against real SQL (`player-current-position.test.ts`) | The ordering lives in SQL, so a mocked unit test proved nothing |
| 6 | Extend `csv-import.test.ts` | New `csv-import-position.test.ts` next to it | Keeps the large file readable |
| 7 | Browser cache window accepted everywhere | Disabled in development through `setCacheControl` | The window hid edits during local work; production keeps it |
| 8 | Position list inside a group: badge and count | Badge, readable name and count | The badge alone was not self-explanatory |
| 9 | `UiSheetTotals` with 4 or 5 columns | Also 3 columns | The goalkeeper block has three figures |
| 10 | Route params schema for `:id` in `types/statistics/queries.ts` | Reused the existing `uuidSchema` | No new schema needed |

## Complexity Tracking

No constitution violations.
