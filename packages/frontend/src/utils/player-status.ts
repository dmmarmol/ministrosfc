import {
  PLAYER_STATUS_SELECTION_AUTO,
  PlayerStatus,
  PlayerStatusMode,
  type PlayerStatusChangePayload,
  type PlayerStatusSelection,
} from "@ministrosfc/shared";

/**
 * Admin status dropdown <-> API payload mapping (spec 025). The select shows one
 * of Activo / Inactivo / Auto; the API stores a status plus a statusMode. Every
 * caller (select component, form, composable) goes through these two helpers.
 */

/** Which dropdown option represents a player's current status and mode. */
export function toStatusSelection(player: {
  status?: PlayerStatus;
  statusMode?: PlayerStatusMode;
}): PlayerStatusSelection {
  if (player.statusMode === PlayerStatusMode.AUTO) {
    return PLAYER_STATUS_SELECTION_AUTO;
  }
  return player.status ?? PLAYER_STATUS_SELECTION_AUTO;
}

/** Body of `PATCH /players/:id/status` for a dropdown option. */
export function fromStatusSelection(
  selection: PlayerStatusSelection,
): PlayerStatusChangePayload {
  if (selection === PLAYER_STATUS_SELECTION_AUTO) {
    return { statusMode: PlayerStatusMode.AUTO };
  }
  return { statusMode: PlayerStatusMode.MANUAL, status: selection };
}
