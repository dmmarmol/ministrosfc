import type { Position } from "@ministrosfc/shared";

/**
 * Position a participant plays in a game: the one recorded for that
 * appearance, else the player's default. Use it wherever a game's participants
 * are listed, so the per-game position wins over the profile default.
 */
export function appearancePosition(participant: {
  position?: Position | string | null;
  player?: { position?: Position | string | null } | null;
}): Position | null {
  return ((participant.position ?? participant.player?.position) ||
    null) as Position | null;
}
