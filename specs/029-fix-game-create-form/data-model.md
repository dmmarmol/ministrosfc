# Data Model: Fix Game Creation Form (spec 029)

No database migration. `Game.homeTeamScore`, `Game.awayTeamScore` and `GameParticipant` (position, goalsScored, assists, yellowCards, redCards) already exist. This feature adds request shapes and a client-side staged model.

## Shared (`@ministrosfc/shared`, `packages/shared/src/types/game.ts`)

### GameParticipantInput (new)

One desired participant, sent when saving a game.

| Field | Type | Rules |
|-------|------|-------|
| `playerId` | string (uuid) | Required. Unique within the array. |
| `position` | `Position \| null` | Optional. For a **new** participant, `null` or absent = the player's default position (resolved by the server). For a participant **already on the game** (update only), an absent key leaves the stored position unchanged and an explicit `null` resets it to the player's default. |
| `goalsScored` | integer ≥ 0 | Optional, default 0. |
| `assists` | integer ≥ 0 | Optional, default 0. |
| `yellowCards` | integer ≥ 0 | Optional, default 0. |
| `redCards` | integer ≥ 0 | Optional, default 0. |

### GameCreatePayload (changed)

- `participants?: GameParticipantInput[]` (was `GameParticipant[]`, a read model that the server never accepted).
- `homeTeamScore?: number | null`, `awayTeamScore?: number | null` (new; `null`/absent = no score; allowed for any role that may create the game).

### GameUpdatePayload (changed)

- `participants?: GameParticipantInput[]`: the **full** desired lineup. Absent = leave participants untouched; `[]` = remove everyone.
- `homeTeamScore`/`awayTeamScore` accept `number | null` (clearing allowed); allowed for any role that may edit the game (`status` stays admin-only).

### Validation rule (new, shared pure function)

`validateGameLineup({ participants, maxPlayers, homeTeamScore })` → list of issue codes:

| Code | Condition |
|------|-----------|
| `DUPLICATE_PLAYER` | the same `playerId` appears twice |
| `OVER_CAP` | `maxPlayers` is a number and `participants.length > maxPlayers` |
| `GOALS_REQUIRE_TEAM_SCORE` | some participant has `goalsScored > 0` and `homeTeamScore` is null/absent |
| `PLAYER_GOALS_EXCEED_TEAM_SCORE` | sum of `goalsScored` > `homeTeamScore` (only when `homeTeamScore` is a number) |

An empty list means valid. A sum lower than `homeTeamScore` is valid. Score values themselves (integer ≥ 0) are validated by the input schema, not here.

## CMS

- `packages/cms/src/types/games/` (new domain folder, constitution VII): Zod schema for `participants` items (built from the shared type) reused by the create and update route schemas and by the service.
- `GameService.createGame`: creates the game and `participants` in one transaction; every participant is `confirmationStatus: CONFIRMED` (as when added by an admin today), `position` defaults to the player's default position when not given.
- `GameService.updateGame`: when `participants` is present, applies the diff in the same transaction as the game update.
- No change to `Game` visibility or to the per-participant routes.

## Frontend staged model (client only, not persisted except in the detour draft)

### LineupRow

| Field | Type | Notes |
|-------|------|-------|
| `playerId` | string | Key of the row. |
| `player` | snapshot: `firstName`, `lastName`, `nickname`, `jerseyNumber`, `playerType`, `invitedByName?`, `position` (default) | Display only; never sent. |
| `position` | `Position \| null` | The position chosen in the table; null = default. |
| `goalsScored`, `assists`, `yellowCards`, `redCards` | integers ≥ 0 | Edited in the table (stats cells). |
| `savedParticipantId?` | string | Present on the edit screen for rows that already exist; informational (the server diffs by `playerId`). |

### Lineup (composable state)

- `rows: LineupRow[]` (unique by `playerId`).
- Derived: `count`, `goalsTotal` (sum of `goalsScored`), `excludedIds` (for the dropdown), `isFull(maxPlayers)`.
- Operations: `add(player)`, `remove(playerId)`, `setPosition(playerId, position)`, `setStat(playerId, key, value)`, `reset(rows)`.
- Initialised from `game.participants` (edit), from the draft (create-team detour), or empty (create).

### GameCreationDraft (changed, sessionStorage)

Adds `participants: LineupRow[]`, `homeTeamScore`, `awayTeamScore`. `participantIds` stays for reading drafts saved before this change.

## State transitions

`Empty lineup` → (pick) → `rows` → (remove / edit) → `rows'` → (save) → request → success: navigate away / failure: rows kept, error shown. Nothing about the lineup exists server-side before the save succeeds.
