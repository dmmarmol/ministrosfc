# Contract: Player games

Types live in `@ministrosfc/shared` (`player-games.ts`, see [data-model.md](../data-model.md)). Responses follow the project envelope; errors use the existing `{ code, message, statusCode }` shape.

## GET `/api/v1/players/:id/games`

- **Auth**: Bearer token, role EDITOR or ADMIN.
- **Cache**: `private, no-store`.
- **Query**: `limit` (`25` | `50` | `100` | `ALL`, default `50`), `sort` (`desc` default | `asc`).
- **Selection**: participations with `confirmationStatus = CONFIRMED`; the most recent `limit` games by game date (tie-break: game id); then ordered by `sort`.

**200**

```json
{
  "data": [
    {
      "gameId": "uuid", "gameSlug": "2026-11-20-rival", "date": "2026-11-20T21:00:00.000Z",
      "status": "COMPLETED", "opponentName": "Rival FC",
      "homeTeamScore": 3, "awayTeamScore": 1,
      "position": "FORWARD", "goalsScored": 2, "assists": 0, "yellowCards": 1, "redCards": 0
    }
  ],
  "meta": { "total": 12, "limit": 50, "sort": "desc" }
}
```

`meta.total` is the number of confirmed games for the player (not the number returned).

| Status | When |
|--------|------|
| 400 | invalid `limit` or `sort` |
| 401 / 403 | no token / role below EDITOR |
| 404 | player not found (`PLAYER_NOT_FOUND`) |

## PATCH `/api/v1/players/:id`  (extended)

Existing multipart body (player fields, optional `photo`) plus one optional field:

- `games`: JSON string of `PlayerGameUpdate[]`, only the changed rows.

**Roles**: EDITOR or ADMIN may call it. A request that carries any player field or a photo needs ADMIN (403 otherwise, nothing written). A request with only `games` is allowed for EDITOR, who is held to the game page's status guard: 403 on an IN_PROGRESS or COMPLETED game (ADMIN bypasses it).

**Atomicity**: the player fields and every game row are written in one transaction; any failure rolls all of it back.

**Rules per game row** (see data-model validation): the player must have a confirmed participation in that game; stats are whole numbers >= 0; the game's player goals must still fit its team score.

**200**: the updated player (`{ data: Player }`), as today.

| Status | When |
|--------|------|
| 400 | invalid body, duplicate `gameId`, stat not a whole number >= 0, goals exceed the team score (message: "Los goles de los jugadores superan los goles de Ministros.") |
| 403 | EDITOR sending player fields or a photo, or changing a row of an IN_PROGRESS or COMPLETED game |
| 404 | player, or a game the player has no confirmed participation in |

**Side effects** (as on the game page): player and game caches invalidated; for a COMPLETED game, `PlayerStatusService.recalculateSafely("game-participants-changed")`.

## Admin players list query (bug fix)

`GET /api/v1/players` is unchanged. The admin list now always sends `status`: `ACTIVE`, `INACTIVE` or `ALL`. A missing `status` keeps meaning ACTIVE for every other consumer.
