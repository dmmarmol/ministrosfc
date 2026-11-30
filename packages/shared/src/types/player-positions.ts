import type { Position, PositionGroup } from "./player";

/** Played appearances in one specific position. */
export interface PositionCount {
  position: Position;
  appearances: number;
}

/** Played appearances in one position group, with the per-position detail. */
export interface PositionGroupCount {
  group: PositionGroup;
  /** Sum of the `positions` counts. */
  appearances: number;
  positions: PositionCount[];
}

/** Goalkeeper figures across played games with a final score. */
export interface GoalkeeperRecord {
  games: number;
  goalsConceded: number;
  cleanSheets: number;
}

/** Response of GET /statistics/players/:id/positions. */
export interface PlayerPositionsResponse {
  playerId: string;
  currentPosition: Position | null;
  /** Groups played, most played first. Empty when nothing qualifies. */
  groups: PositionGroupCount[];
  /** Null when the player has no qualifying goalkeeper game. */
  goalkeeper: GoalkeeperRecord | null;
}
