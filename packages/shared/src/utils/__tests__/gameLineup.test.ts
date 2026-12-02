import { GameLineupIssue, validateGameLineup } from "../gameLineup";

const row = (playerId: string, goalsScored = 0) => ({ playerId, goalsScored });

describe("validateGameLineup", () => {
  it("accepts an empty lineup", () => {
    expect(validateGameLineup({ participants: [], maxPlayers: null })).toEqual([]);
  });

  it("flags a player that appears twice", () => {
    expect(
      validateGameLineup({ participants: [row("a"), row("a")], maxPlayers: null }),
    ).toEqual([GameLineupIssue.DUPLICATE_PLAYER]);
  });

  it("flags more players than the cap, and ignores a null cap", () => {
    const participants = [row("a"), row("b"), row("c")];
    expect(validateGameLineup({ participants, maxPlayers: 2 })).toEqual([
      GameLineupIssue.OVER_CAP,
    ]);
    expect(validateGameLineup({ participants, maxPlayers: 3 })).toEqual([]);
    expect(validateGameLineup({ participants, maxPlayers: null })).toEqual([]);
  });

  it("requires the team score when any player has goals", () => {
    const participants = [row("a", 1), row("b")];
    expect(validateGameLineup({ participants, maxPlayers: null })).toEqual([
      GameLineupIssue.GOALS_REQUIRE_TEAM_SCORE,
    ]);
    expect(
      validateGameLineup({ participants, maxPlayers: null, homeTeamScore: null }),
    ).toEqual([GameLineupIssue.GOALS_REQUIRE_TEAM_SCORE]);
  });

  it("flags player goals above the team score but accepts equal or fewer", () => {
    const participants = [row("a", 2), row("b", 1)];
    expect(
      validateGameLineup({ participants, maxPlayers: null, homeTeamScore: 2 }),
    ).toEqual([GameLineupIssue.PLAYER_GOALS_EXCEED_TEAM_SCORE]);
    expect(
      validateGameLineup({ participants, maxPlayers: null, homeTeamScore: 3 }),
    ).toEqual([]);
    expect(
      validateGameLineup({ participants, maxPlayers: null, homeTeamScore: 5 }),
    ).toEqual([]);
  });

  it("accepts a team score with no player goals", () => {
    expect(
      validateGameLineup({ participants: [row("a")], maxPlayers: null, homeTeamScore: 3 }),
    ).toEqual([]);
  });

  it("skips the two goals rules with { goals: false } but keeps cap and duplicates", () => {
    const participants = [row("a", 4), row("a", 1), row("b")];
    expect(
      validateGameLineup(
        { participants, maxPlayers: 2, homeTeamScore: 1 },
        { goals: false },
      ),
    ).toEqual([GameLineupIssue.DUPLICATE_PLAYER, GameLineupIssue.OVER_CAP]);
  });
});
