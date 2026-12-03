import { describe, expect, it } from "vitest";
import type { TeamStatMatchDTO } from "@ministrosfc/shared";
import { findMatchRecords } from "../matchRecords";

function match(
  date: string,
  homeScore: number,
  awayScore: number,
): TeamStatMatchDTO {
  const result = homeScore > awayScore ? "W" : homeScore < awayScore ? "L" : "D";
  return { date, homeScore, awayScore, tournament: null, result, slug: `g-${date}` as never };
}

describe("findMatchRecords", () => {
  it("returns nothing for no matches", () => {
    expect(findMatchRecords([])).toEqual({ bestWin: null, worstDefeat: null });
  });

  it("picks the win and the defeat with the widest margin", () => {
    const wins = match("2025-01-01", 5, 1);
    const defeat = match("2025-02-01", 0, 4);
    const { bestWin, worstDefeat } = findMatchRecords([
      match("2025-03-01", 2, 1),
      wins,
      match("2025-04-01", 1, 2),
      defeat,
      match("2025-05-01", 3, 3),
    ]);
    expect(bestWin).toBe(wins);
    expect(worstDefeat).toBe(defeat);
  });

  it("leaves a side empty when there is no win or no defeat", () => {
    const { bestWin, worstDefeat } = findMatchRecords([match("2025-01-01", 1, 1), match("2025-02-01", 0, 2)]);
    expect(bestWin).toBeNull();
    expect(worstDefeat).not.toBeNull();
  });

  it("breaks margin ties by goals scored for wins and conceded for defeats", () => {
    const small = match("2025-01-01", 2, 0);
    const big = match("2025-02-01", 5, 3);
    expect(findMatchRecords([small, big]).bestWin).toBe(big);
    const lost1 = match("2025-01-01", 0, 2);
    const lost2 = match("2025-02-01", 3, 5);
    expect(findMatchRecords([lost1, lost2]).worstDefeat).toBe(lost2);
  });
});
