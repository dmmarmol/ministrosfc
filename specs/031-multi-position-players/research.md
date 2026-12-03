# Research: Multi-Position Players

All unknowns from the Technical Context are resolved below; no `NEEDS CLARIFICATION` remains.

## R1 — Where the per-game position lives

- **Decision**: nullable `GameParticipant.position` using the existing `Position` enum; `Player.position` remains the default.
- **Rationale**: the position belongs to one appearance, the spec wants the default kept for seeding, and reusing the enum keeps the CSV vocabulary, badges and filters working.
- **Alternatives**: a separate `AppearancePosition` table (needless join for a 1:1 attribute); replacing `Player.position` entirely (breaks onboarding, profile, admin form and the signup seed).

## R2 — Current position: stored or derived

- **Decision**: derive at read time from the latest COMPLETED + CONFIRMED appearance with a position (ordered by game `date`, then `startTime`, then appearance `createdAt`), falling back to `Player.position`. Expose as `currentPosition`.
- **Rationale**: a stored copy would need updating on every import, edit, status change and game completion, and could drift. Derivation is one `DISTINCT ON (playerId)` query and is always correct after an admin edit of a past game.
- **Alternatives**: write the latest position back into `Player.position` (mixes "default" and "current", so the spec's seeding rule and edge case "default changes later" become ambiguous); a materialised column (drift risk).
- **Roster filter and sort**: when `position` is requested, resolve the derived current position for all players matching the other filters, filter on it, then paginate in memory so `total`, `totalPages` and page contents refer to the derived set; without a position filter pagination stays in the database. Fine at club scale; revisit with a SQL view if it grows.
- **HTTP caching**: `GET /players` and the statistics routes send `Cache-Control: max-age=300`, so browsers and proxies may serve a previous `currentPosition` for up to 5 minutes after an edit. Accepted and documented (spec Assumptions); Redis caches are invalidated immediately. **Implemented later**: in local development (`NODE_ENV=development`) every route sets its header through `setCacheControl` (`src/utils/http-cache.ts`), which answers `no-cache` (browser revalidates through the ETag), because the five-minute browser cache hid edits during development and only a manual reload showed them. Production and tests keep the windows.

## R3 — Position groups

- **Decision**: add `PositionGroup { GOALKEEPER, DEFENDER, MIDFIELDER, FORWARD }` and `POSITION_GROUP: Record<Position, PositionGroup>` to `@ministrosfc/shared`, with a `positionGroupOf()` helper. GK; CB, RB, LB; RWB, LWB, DMF, CMF, AMF, RMF, LMF; SS, CF, RWF, LWF (wing-backs are midfielders).
- **Rationale**: three copies exist today and disagree: `roster.vue` puts RWB and LWB in defence, while `Label.vue` and `Player.ts` put them in midfield. The product decision is that RWB and LWB are midfielders and RB and LB are defenders, which matches `Label.vue` and `Player.ts`. `Record<Position, …>` makes the compiler enforce completeness.
- **Impact**: only `roster.vue` changes behaviour (carrileros move from the defence section to the midfield section); badges and sort rank stay as they are.
- **Alternatives**: keep each copy (drift continues); put carrileros in defence (rejected by the product decision).

## R4 — What counts as "played"

- **Decision**: appearance on a COMPLETED game with `confirmationStatus = CONFIRMED`.
- **Rationale**: existing statistics already restrict to COMPLETED games, and imported appearances are written as CONFIRMED. Declined or unanswered signups must not count.
- **Alternatives**: any appearance (counts upcoming and declined games).

## R5 — Goals conceded and clean sheets

- **Decision**: for GK appearances on COMPLETED games with both scores set, goals conceded = `awayTeamScore`; clean sheet = `awayTeamScore = 0`.
- **Rationale**: the home score is always Ministros FC (`ministros-record.ts`). Games without both scores are excluded (spec FR-011). Two keepers in one game both get the game's figures (spec edge case).
- **Alternatives**: minutes-weighted attribution (no per-position minutes recorded; out of scope).

## R6 — API shape for history

- **Decision**: new public `GET /api/v1/statistics/players/:id/positions`, cached in Redis under `cache:stats:player:<id>:positions` so the existing `invalidateCacheFor(playerId)` pattern (`cache:stats:player:<id>:*`) already covers it; an import (many players) clears everything: `ImportJobService.markJobCompleted` already calls `flushRedisCache()` (`flushall`), so no extra helper was written. Response lives in `@ministrosfc/shared`.
- **Rationale**: keeps `GET /statistics/players/:id` and its year filter unchanged; position history is career-wide and independent of the year filter.
- **Alternatives**: extend `PlayerStatsResponse` (couples to year/tournament filters and changes an existing contract); compute in the frontend from raw appearances (leaks per-game data and duplicates logic).

## R7 — Migration of existing appearances

- **Decision**: one migration adds the column and index, then `UPDATE "GameParticipant" SET position = player.position` for appearances whose player has a default.
- **Rationale**: honours "past appearances keep their recorded position when the default changes" and gives history immediately. FR-012 (show the default until set) is then satisfied by the data itself. Backfilled values are only a fallback: any position from the CSV overwrites them (R8).
- **Precedence**: CSV position > value stored from an earlier edit or import > backfilled default. Admin edits made after an import stay until the next import that carries a value for that game.
- **Alternatives**: leave null and fall back at read time (a later default change would rewrite history, which contradicts the edge case).

## R8 — CSV import

- **Decision**: add `Posicion` (accept `Posición` too) to `AparicionesColumn`, `APARICIONES_COLUMN_MAP` and `AparicionesCols`; reuse `mapPosition` from `csv-import/helpers.ts`; take the first comma-separated value as in `jugadores`; a valid value always wins and is written on both the create and the update path (so it overrides the backfilled default and re-runs are idempotent); an empty cell keeps the stored position, or seeds the player's default when none exists (never erases); an unknown value pushes a Spanish warning with row context and is then treated like an empty cell.
- **Rationale**: the column is currently documented as "used for cross-check only, not stored"; the spec makes it the source of historical positions.
- **Second import path (added after review)**: the `seed-import` script (`npm run seed:import`) also loads `Apariciones.csv` and first ignored the column, which left seeded appearances without a position. It now finds the `Posicion` / `Posición` header by name in `parsers/parseApariciones.ts`, resolves the position in `transformers/gameParticipants.ts` with the same `resolveAppearancePosition` helper (file value, else the player's default; unknown values warn on stderr) and `index.ts` passes each player's default. Both paths share one precedence rule.
- **Alternatives**: reject rows with unknown positions (loses appearances, against the importer's "never lose an appearance" rule).

## R9 — Editing endpoint and permissions

- **Decision**: `PATCH /api/v1/games/:gameId/participants/:participantId/position` with body `{ position: Position | null }`, no game-status restriction. The existing add endpoint `POST /games/:gameId/participants/:participantId` also accepts the same optional body so the admin can choose the position while adding the player (same Zod schema, defined once in `types/participants/queries.ts`). Security is applied through one reusable guard middleware, `requireEditorAccess` in a new `packages/cms/src/middleware/access-guards.ts`. It composes the existing `authenticate` (JWT in `Authorization: Bearer`, signature and expiry verified, so no token, a bad token or an expired one gets 401) and `requireRole("EDITOR")` (EDITOR and ADMIN pass, PLAYER gets 403) into a single middleware array, and the module also exports a sibling `requireAdminAccess` built the same way. The route only declares `router.patch(path, requireEditorAccess, validate(...), handler)`, with no inline auth logic. The acting identity comes only from the verified token, never from the body. Adopting the guard on other admin endpoints later is a one-line swap per route and is out of scope here (existing routes keep working unchanged). Validates that the participant belongs to the game. `null` clears the position.
- **Rationale**: mirrors the existing `/stats` PATCH; spec FR-003/FR-004 require any status and editor-or-above only. The guest signup `position` string is tightened to the `Position` enum.
- **Alternatives**: add `position` to the `/stats` payload (mixes numeric stats with an enum; different validation); repeat `authenticate, requireRole("EDITOR")` inline on the route (what the other admin routes do today; duplicated policy that is easy to get wrong when extended).

## R10 — Frontend interaction

- **Decision**: `PlayerPositions.vue` renders one row per played group (sheet band style, count as the headline number) as a `button` with `aria-expanded` controlling a region listing `UiPositionLabel` + count per specific position. Local `ref` state per group; no URL param. Hidden groups never rendered. New text goes through `t()` under a `playerPositions.*` scope.
- **Rationale**: matches the sheet design system and constitution VI (expand state is not a filter). A native button gives keyboard and touch support for free.
- **Alternatives**: `UAccordion` from `@nuxt/ui` (heavier styling to fit the sheet look); hover tooltips (not touch friendly).
