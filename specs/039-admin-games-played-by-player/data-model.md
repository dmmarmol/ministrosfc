# Data Model: Admin Player Edit with Games Played

No database change and no migration. Everything reads and writes the existing `GameParticipant` row.

## Existing entities used

| Entity | Fields used |
|--------|-------------|
| `Player` | `id`, `position` (default position), player form fields (unchanged) |
| `Game` | `id`, `slug`, `date`, `status`, `homeTeamScore`, `awayTeamScore`, `opponentTeam.name` |
| `GameParticipant` | `id`, `gameId`, `playerId`, `confirmationStatus`, `position`, `goalsScored`, `assists`, `yellowCards`, `redCards` (unique on `gameId` + `playerId`) |

## New shared contracts (`packages/shared/src/types/player-games.ts`)

```ts
export enum GamesSort { NEWEST = "desc", OLDEST = "asc" }

/** One row of the player's games list. */
export interface PlayerGameRow {
  gameId: string;
  gameSlug: string;
  date: string;                 // ISO
  status: GameStatus;
  opponentName: string;
  homeTeamScore: number | null;
  awayTeamScore: number | null;
  position: Position | null;    // played in this game; null = player's default
  goalsScored: number;
  assists: number;
  yellowCards: number;
  redCards: number;
}

/** Query of GET /players/:id/games. `limit` absent or OPTION_FILTER_ALL = every game. */
export interface PlayerGamesQuery {
  limit?: 25 | 50 | 100 | typeof OPTION_FILTER_ALL;
  sort?: GamesSort;             // default NEWEST
}

/** One changed row sent inside PATCH /players/:id. */
export interface PlayerGameUpdate {
  gameId: string;               // unique within the array
  position?: Position | null;   // absent = unchanged, null = reset to default
  goalsScored?: number;         // integer >= 0
  assists?: number;
  yellowCards?: number;
  redCards?: number;
}

export interface PlayerGamesResponse {
  data: PlayerGameRow[];
  meta: { total: number; limit: number | typeof OPTION_FILTER_ALL; sort: GamesSort };
}
```

## Validation rules

- `limit` in {25, 50, 100, `ALL`}; `sort` in {`desc`, `asc`}.
- Stats: integers, `>= 0`, from 0 to 99 (`PLAYER_GAME_STAT_MAX` in `@ministrosfc/shared`); a decimal, negative, larger or empty value is rejected.
- `games[].gameId` unique; each must be a game where the player has a `CONFIRMED` participation, else 404/400 and nothing is written.
- Per game, after merging the change: the sum of all participants' `goalsScored` must not exceed `homeTeamScore` (existing lineup rule); if goals are above zero the team score must be set.
- Position must be a `Position` value or `null`.

## State and lifecycle

- Rows are read-only snapshots until saved. Draft state lives in the browser: `Map<gameId, Partial<PlayerGameUpdate>>`.
- Save: payload = drafts whose values differ from the fetched row; applied in one transaction with the player update; on success the page navigates back (as today); on failure drafts are kept.
- After a save that touches a COMPLETED game, player statuses (AUTO mode) are recalculated and the player and game caches are invalidated, exactly as for a game edit.
