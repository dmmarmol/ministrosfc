/**
 * Pure builders for a player's position history and goalkeeper record
 * (spec 026). They only shape rows that the statistics model already filtered
 * to played appearances (COMPLETED game, CONFIRMED participation).
 */
import {
  POSITION_GROUP_ORDER,
  positionGroupOf,
  positionOrderMap,
  type GoalkeeperRecord,
  type Position,
  type PositionGroupCount,
} from "@ministrosfc/shared";
import type {
  GoalkeeperGameRow,
  PositionCountRow,
} from "../types/statistics";

/**
 * Groups appearances per specific position into position groups.
 * Groups never played are omitted; groups are ordered by appearances (most
 * first, ties goalkeeper → defender → midfielder → forward) and the positions
 * inside a group by appearances, then by the canonical position order.
 */
export function buildPositionGroups(
  rows: readonly PositionCountRow[],
): PositionGroupCount[] {
  const byGroup = new Map<string, PositionGroupCount>();

  for (const row of rows) {
    const group = positionGroupOf(row.position);
    if (!group || row.appearances <= 0) continue;
    const entry = byGroup.get(group) ?? { group, appearances: 0, positions: [] };
    entry.appearances += row.appearances;
    entry.positions.push({
      position: row.position as Position,
      appearances: row.appearances,
    });
    byGroup.set(group, entry);
  }

  const groups = [...byGroup.values()];
  for (const g of groups) {
    g.positions.sort(
      (a, b) =>
        b.appearances - a.appearances ||
        positionOrderMap[a.position] - positionOrderMap[b.position],
    );
  }
  return groups.sort(
    (a, b) =>
      b.appearances - a.appearances ||
      POSITION_GROUP_ORDER.indexOf(a.group) -
        POSITION_GROUP_ORDER.indexOf(b.group),
  );
}

/**
 * Goalkeeper record from the games a player kept goal in. The home score is
 * always Ministros FC, so the goals conceded are the away score. Games without
 * both scores are ignored; null when no game qualifies.
 */
export function buildGoalkeeperRecord(
  games: readonly GoalkeeperGameRow[],
): GoalkeeperRecord | null {
  let played = 0;
  let goalsConceded = 0;
  let cleanSheets = 0;

  for (const game of games) {
    if (game.homeTeamScore === null || game.awayTeamScore === null) continue;
    played++;
    goalsConceded += game.awayTeamScore;
    if (game.awayTeamScore === 0) cleanSheets++;
  }

  return played === 0 ? null : { games: played, goalsConceded, cleanSheets };
}
