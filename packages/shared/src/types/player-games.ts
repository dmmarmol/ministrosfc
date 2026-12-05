/**
 * Contracts of the games a player has played (spec 039): the list on the admin
 * player edit page and the per-game changes saved together with the player.
 */
import type { OPTION_FILTER_ALL } from "../constants/players";
import type { GameStatus } from "./game";
import type { Position } from "./player";

/** Order of the games list: newest first (default) or oldest first. */
export enum GamesSort {
  NEWEST = "desc",
  OLDEST = "asc",
}

/** Highest value a per-game stat (goals, assists, cards) may take. */
export const PLAYER_GAME_STAT_MAX = 99;

/** One row of the player's games list. */
export interface PlayerGameRow {
  gameId: string;
  gameSlug: string;
  /** ISO date of the game. */
  date: string;
  status: GameStatus;
  opponentName: string;
  homeTeamScore: number | null;
  awayTeamScore: number | null;
  /** Position played in this game; null = the player's default. */
  position: Position | null;
  goalsScored: number;
  assists: number;
  yellowCards: number;
  redCards: number;
}

/** Query of GET /players/:id/games. `limit` absent or OPTION_FILTER_ALL = every game. */
export interface PlayerGamesQuery {
  limit?: 25 | 50 | 100 | typeof OPTION_FILTER_ALL;
  /** Default NEWEST. */
  sort?: GamesSort;
}

/** One changed row sent inside PATCH /players/:id. */
export interface PlayerGameUpdate {
  /** Unique within the array. */
  gameId: string;
  /** Absent = unchanged, null = reset to the player's default. */
  position?: Position | null;
  /** Whole number, 0 to PLAYER_GAME_STAT_MAX. */
  goalsScored?: number;
  assists?: number;
  yellowCards?: number;
  redCards?: number;
}

export interface PlayerGamesResponse {
  data: PlayerGameRow[];
  meta: {
    total: number;
    limit: number | typeof OPTION_FILTER_ALL;
    sort: GamesSort;
  };
}
