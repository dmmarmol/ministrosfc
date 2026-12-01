# API Contracts: Multi-Position Players

All responses use the project envelope. Base path `/api/v1`. Position values are the shared `Position` enum.

## PATCH /games/:gameId/participants/:participantId/position

Change the position of one appearance. Any game status.

- **Auth**: required, enforced by the reusable `requireEditorAccess` guard middleware (`middleware/access-guards.ts`), which composes `authenticate` (verifies the `Authorization: Bearer` token signature and expiry) and `requireRole("EDITOR")` (EDITOR and ADMIN pass). The route has no inline auth code. The acting user comes from the token only.
- **Params**: `gameId` UUID, `participantId` UUID (the `GameParticipant.id`; a `playerId` is also accepted, as in the `/stats` route)
- **Body**: `{ "position": "GK" | "CB" | … | "LWF" | null }` (`null` clears it)

| Status | When |
| --- | --- |
| 200 | `{ data: <the refreshed game> }` (same shape as `GET /games/:id`, so the admin page can replace its selected game) |
| 400 | invalid body or UUID |
| 401 | no `Authorization` header, malformed, invalid or expired token |
| 403 | valid token with a role below EDITOR (PLAYER) |
| 404 | participant not found in this game (`NOT_FOUND`) |

Side effects: invalidates the Redis player and statistics caches (`cache:stats:player:<id>:*`, `cache:stats:players:list:*`). Public GET responses keep `Cache-Control: max-age=300`, so browsers may show the previous value for up to 5 minutes (accepted in production, see spec Assumptions). In development the header is `no-cache`, so browsers revalidate through the ETag.

## GET /statistics/players/:id/positions

Position history and goalkeeper record. Public (same visibility as `GET /statistics/players/:id`). Cached in Redis under `cache:stats:player:<id>:positions` (covered by the existing per-player invalidation pattern) and invalidated on position change; an import clears all of Redis (`flushall`).

**200** `PlayerPositionsResponse`:

```json
{
  "success": true,
  "data": {
    "playerId": "uuid",
    "currentPosition": "CF",
    "groups": [
      { "group": "FORWARD", "appearances": 14,
        "positions": [{ "position": "CF", "appearances": 11 }, { "position": "SS", "appearances": 3 }] },
      { "group": "GOALKEEPER", "appearances": 12,
        "positions": [{ "position": "GK", "appearances": 12 }] }
    ],
    "goalkeeper": { "games": 12, "goalsConceded": 17, "cleanSheets": 3 }
  }
}
```

- `groups` is `[]` and `goalkeeper` is `null` when nothing qualifies.
- 404 when the player does not exist (`PLAYER_NOT_FOUND`); 400 for a malformed id.

## Changed responses (additive)

| Endpoint | Change |
| --- | --- |
| `GET /players`, `GET /players/:id` | each player gains `currentPosition`; `position` still means the default |
| `GET /players?position=X` | filters on `currentPosition` |
| `GET /statistics/players`, `GET /statistics/players/top-scorers` and the tournament statistics | each row's `position` is the current position (the default only when the player has never played with a position) |
| every public `GET` that sets `Cache-Control` | in development (`NODE_ENV=development`) the header is `no-cache` instead of the production window; `private, no-store` is never changed |
| `GET /games/:gameId/participants`, game detail participants | each participant gains `position` |
| `POST /games/:gameId/participants/signup` | the created appearance's `position` is seeded from the player's default (guest: from `position` in the body); guest `position` is validated against the `Position` enum instead of a free 10-char string |
| `POST /games/:gameId/participants/:participantId` | accepts an optional body `{ "position": Position \| null }` (same schema as the PATCH body); when absent or `null` the appearance position is seeded from the player's default; same `requireEditorAccess` guard as before is kept, and an invalid `position` value is a 400 |
| Signup page DTO (`RosterEntry`) | gains `position` (appearance) next to `player.position` (default) |

## CSV import: apariciones.csv

New column **`Posicion`** (the accented `Posición` header is accepted too).

| Cell | Result |
| --- | --- |
| valid position (code or Spanish name; first value if comma separated) | stored on the appearance |
| empty | keeps the appearance's stored position; if it has none, uses the player's default (or none); never erases; no warning |
| unrecognised | warning `apariciones: la posición "X" no es válida …` with the row's game and player; then handled like an empty cell |

A position in the file always prevails over the player's default and over any stored value for that game (create and update paths). The default is only a fallback for games with no position information. Re-running the same file is idempotent.
