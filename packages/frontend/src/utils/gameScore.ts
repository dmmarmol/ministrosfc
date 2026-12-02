import { GameStatus } from "@ministrosfc/shared";

interface GameScoreInput {
  status: string;
  homeTeamScore?: number | null;
  awayTeamScore?: number | null;
}

const side = (goals: number | null | undefined) =>
  typeof goals === "number" ? String(goals) : "–";

/**
 * The score of a game as "Ministros – rival", with "–" for a side that has no
 * score. Completed games always show one; any other game shows it only when a
 * side was recorded. Null means there is nothing to show.
 */
export function gameScoreText(game: GameScoreInput): string | null {
  const recorded =
    typeof game.homeTeamScore === "number" ||
    typeof game.awayTeamScore === "number";
  if (game.status !== GameStatus.COMPLETED && !recorded) return null;
  return `${side(game.homeTeamScore)} – ${side(game.awayTeamScore)}`;
}
