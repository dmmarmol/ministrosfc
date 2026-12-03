/**
 * Consistency rules for the lineup saved with a game (spec 029). One pure
 * function used by the admin form (instant messages) and by the CMS (never
 * trust the client), so both sides always agree.
 */

export enum GameLineupIssue {
  DUPLICATE_PLAYER = "DUPLICATE_PLAYER",
  OVER_CAP = "OVER_CAP",
  GOALS_REQUIRE_TEAM_SCORE = "GOALS_REQUIRE_TEAM_SCORE",
  PLAYER_GOALS_EXCEED_TEAM_SCORE = "PLAYER_GOALS_EXCEED_TEAM_SCORE",
}

export interface GameLineupInput {
  participants: { playerId: string; goalsScored?: number }[];
  /** null/undefined = no cap */
  maxPlayers?: number | null;
  /** Goals scored by Ministros FC. null/undefined = no team score. */
  homeTeamScore?: number | null;
}

export interface GameLineupOptions {
  /** Check the two goals rules. Default true. */
  goals?: boolean;
}

export function validateGameLineup(
  input: GameLineupInput,
  options: GameLineupOptions = {},
): GameLineupIssue[] {
  const { goals = true } = options;
  const issues: GameLineupIssue[] = [];
  const { participants, maxPlayers, homeTeamScore } = input;

  const ids = new Set(participants.map((p) => p.playerId));
  if (ids.size !== participants.length) {
    issues.push(GameLineupIssue.DUPLICATE_PLAYER);
  }

  if (typeof maxPlayers === "number" && participants.length > maxPlayers) {
    issues.push(GameLineupIssue.OVER_CAP);
  }

  if (goals) {
    const playerGoals = participants.reduce(
      (sum, p) => sum + (p.goalsScored ?? 0),
      0,
    );
    if (playerGoals > 0) {
      if (typeof homeTeamScore !== "number") {
        issues.push(GameLineupIssue.GOALS_REQUIRE_TEAM_SCORE);
      } else if (playerGoals > homeTeamScore) {
        issues.push(GameLineupIssue.PLAYER_GOALS_EXCEED_TEAM_SCORE);
      }
    }
  }

  return issues;
}
