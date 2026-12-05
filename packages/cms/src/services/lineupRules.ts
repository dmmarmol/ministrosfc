/**
 * Consistency rules for the participants of a game, shared by the game form
 * (GameService) and the per-player games edit (PlayerService, spec 039).
 */
import { GameLineupIssue, validateGameLineup } from "@ministrosfc/shared";
import { GameStatus } from "@prisma/client";
import { createError } from "../middleware/error-handler";
import { ErrorCode } from "../utils/error-codes";

export const LINEUP_ISSUE_MESSAGES: Record<GameLineupIssue, string> = {
  [GameLineupIssue.DUPLICATE_PLAYER]:
    "Hay un jugador repetido en la lista de participantes.",
  [GameLineupIssue.OVER_CAP]:
    "Hay más participantes que el cupo máximo del partido.",
  [GameLineupIssue.GOALS_REQUIRE_TEAM_SCORE]:
    "Si hay goles de jugadores, tenés que indicar los goles de Ministros.",
  [GameLineupIssue.PLAYER_GOALS_EXCEED_TEAM_SCORE]:
    "Los goles de los jugadores superan los goles de Ministros.",
};

/** Rejects (400) a lineup that breaks the shared consistency rules. */
export function assertValidLineup(
  participants: { playerId: string; goalsScored?: number }[],
  maxPlayers: number | null | undefined,
  homeTeamScore: number | null | undefined,
  options: { goals: boolean },
) {
  const issues = validateGameLineup(
    { participants, maxPlayers, homeTeamScore },
    options,
  );
  if (issues.length) {
    throw createError(
      issues.map((issue) => LINEUP_ISSUE_MESSAGES[issue]).join(" "),
      400,
      ErrorCode.VALIDATION_ERROR,
    );
  }
}

/**
 * Non-admins cannot change the participants of a game in progress, nor of a
 * finished one; ADMIN bypasses every status guard. Used by the game routes
 * and by the per-player games edit so both enforce the same rule.
 */
export function assertParticipantsEditable(status: GameStatus, role: string): void {
  if (role === "ADMIN") return;
  if (status === GameStatus.IN_PROGRESS) {
    throw createError(
      "Los usuarios que no son administradores no pueden modificar partidos en curso.",
      403,
      ErrorCode.FORBIDDEN,
    );
  }
  if (status === GameStatus.COMPLETED) {
    throw createError(
      "Los usuarios que no son administradores no pueden modificar la formación ni los participantes de partidos finalizados.",
      403,
      ErrorCode.FORBIDDEN,
    );
  }
}
