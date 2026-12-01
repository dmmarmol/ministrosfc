import {
  OPTION_FILTER_ALL,
  PlayerStatus,
  PlayerType,
  positionGroupOf,
  type PlayerPublic,
  type Position,
  type PositionGroup,
} from "@ministrosfc/shared";

export type RosterStatusFilter =
  | PlayerStatus
  | typeof OPTION_FILTER_ALL;

/** Position shown for a player: the current one (latest played), else the default. */
export function rosterPosition(player: {
  position?: Position | string | null;
  currentPosition?: Position | string | null;
}): Position | null {
  return ((player.currentPosition ?? player.position) || null) as Position | null;
}

/** Line of play (goalkeeper, defender, midfielder, forward) of a player's current position. */
export function rosterLineOf(player: {
  position?: Position | string | null;
  currentPosition?: Position | string | null;
}): PositionGroup | null {
  return positionGroupOf(rosterPosition(player));
}

export function resolveRosterStatus(
  search: string,
  currentStatus: RosterStatusFilter,
): RosterStatusFilter {
  return search.trim() ? OPTION_FILTER_ALL : currentStatus;
}

export function filterRegisteredPlayers(
  players: readonly PlayerPublic[],
  search: string,
  position: Position | string,
  status: RosterStatusFilter,
): PlayerPublic[] {
  const query = search.trim().toLocaleLowerCase();
  return players.filter((player) => {
    if (player.playerType === PlayerType.GUEST) return false;
    if (status !== OPTION_FILTER_ALL && player.status !== status) return false;
    if (position && rosterPosition(player) !== position) return false;
    if (!query) return true;

    return [player.firstName, player.lastName, player.nickname]
      .filter(Boolean)
      .some((value) => value?.toLocaleLowerCase().includes(query));
  });
}
