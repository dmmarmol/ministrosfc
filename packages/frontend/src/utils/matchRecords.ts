import type { TeamStatMatchDTO } from "@ministrosfc/shared";

export interface MatchRecords {
  bestWin: TeamStatMatchDTO | null;
  worstDefeat: TeamStatMatchDTO | null;
}

/**
 * The best win and the worst defeat of a set of matches (scores are ours vs theirs).
 * Widest goal margin wins; ties go to the match with more goals for a win and
 * more goals against for a defeat. Draws never qualify.
 */
export function findMatchRecords(matches: readonly TeamStatMatchDTO[]): MatchRecords {
  let bestWin: TeamStatMatchDTO | null = null;
  let worstDefeat: TeamStatMatchDTO | null = null;
  for (const m of matches) {
    const margin = m.homeScore - m.awayScore;
    if (margin > 0) {
      if (
        !bestWin ||
        margin > bestWin.homeScore - bestWin.awayScore ||
        (margin === bestWin.homeScore - bestWin.awayScore && m.homeScore > bestWin.homeScore)
      ) {
        bestWin = m;
      }
    } else if (margin < 0) {
      if (
        !worstDefeat ||
        margin < worstDefeat.homeScore - worstDefeat.awayScore ||
        (margin === worstDefeat.homeScore - worstDefeat.awayScore && m.awayScore > worstDefeat.awayScore)
      ) {
        worstDefeat = m;
      }
    }
  }
  return { bestWin, worstDefeat };
}
