# Data Model: Multi-Position Players

## Persisted changes

### GameParticipant (modified)

| Field | Type | Notes |
| --- | --- | --- |
| `position` | `Position?` | Position played in this game. Seeded from `Player.position` on creation; editable by EDITOR/ADMIN in any game status; set by the CSV import. |

New index: `@@index([playerId, position])` (history grouping and latest-position lookups).

### Player (unchanged)

`position` stays as the **default** position (onboarding, profile, admin form). It seeds new appearances and is the fallback for `currentPosition`.

### Migration

1. `ALTER TABLE "GameParticipant" ADD COLUMN "position" "Position"`.
2. `CREATE INDEX` on `("playerId", "position")`.
3. Backfill: `UPDATE "GameParticipant" gp SET "position" = p."position" FROM "Player" p WHERE gp."playerId" = p."id" AND p."position" IS NOT NULL`.

Rollback: drop the index and column; nothing else depends on it.

### Precedence of a stored position

1. Position from `apariciones.csv` (prevails; overwrites on create and update).
2. Position set earlier by an admin edit or a previous import (an empty CSV cell never erases it).
3. Backfilled or seeded default (`Player.position`), used only when the game has no position information.

## Shared types (`@ministrosfc/shared`)

```text
PositionGroup            GOALKEEPER | DEFENDER | MIDFIELDER | FORWARD
POSITION_GROUP           Record<Position, PositionGroup>   (exhaustive)
positionGroupOf(p)       PositionGroup | null

Player                   + currentPosition?: Position | null    (derived, read-only; optional in the type, always sent by the API)
PlayerPublic             + currentPosition                      (the roster reads it)
GameParticipant          + position: Position | null
RosterEntry              + position: Position | null            (appearance position; player.position stays the default)
ParticipantPositionUpdateDTO   { position: Position | null }

PositionCount            { position: Position; appearances: number }
PositionGroupCount       { group: PositionGroup; appearances: number; positions: PositionCount[] }
GoalkeeperRecord         { games: number; goalsConceded: number; cleanSheets: number }
PlayerPositionsResponse  { playerId: string; currentPosition: Position | null;
                           groups: PositionGroupCount[]; goalkeeper: GoalkeeperRecord | null }
```

## Derived values

| Value | Definition |
| --- | --- |
| Played appearance | `GameParticipant` with `confirmationStatus = CONFIRMED` on a game with `status = COMPLETED` |
| Latest position | position of the played appearance with a non-null position, ordered by game `date` desc, `startTime` desc, appearance `createdAt` desc |
| `currentPosition` | latest position, else `Player.position`, else `null` (an appearance with no position is skipped, so an earlier one decides) |
| Group count | played appearances with a non-null position, bucketed by `positionGroupOf` (GK; CB, RB, LB defenders; RWB, LWB, DMF, CMF, AMF, RMF, LMF midfielders; SS, CF, RWF, LWF forwards) |
| Group detail | the same appearances bucketed by specific position; the detail counts sum to the group count |
| Groups list | groups with at least one appearance, ordered by appearances desc then canonical group order (GK, DEF, MID, FWD); positions inside a group ordered by appearances desc then enum order |
| Goalkeeper record | over played GK appearances on games with both scores set: `games` = count, `goalsConceded` = sum of `awayTeamScore`, `cleanSheets` = count where `awayTeamScore = 0`; `null` when `games = 0` |

## State and validation rules

- A position change on an appearance is allowed in `SCHEDULED`, `IN_PROGRESS`, `COMPLETED` and `CANCELLED` games; it requires a verified token for an EDITOR or ADMIN.
- `position` must be a `Position` enum value or `null`. A participant must belong to the game in the URL.
- Changing a played appearance's position changes the derived values immediately; caches for the player and statistics are invalidated.
- Changing `Player.position` never touches existing appearances.
- Deleting a player or an appearance removes it from every derived value (cascade/`SetNull` rules unchanged).
