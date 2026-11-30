import { buildGoalkeeperRecord } from "../../src/utils/player-positions";

const game = (home: number | null, away: number | null) => ({
  homeTeamScore: home,
  awayTeamScore: away,
});

describe("buildGoalkeeperRecord", () => {
  it("goals conceded are the opponent's goals and a clean sheet is zero conceded", () => {
    expect(buildGoalkeeperRecord([game(3, 0), game(2, 2), game(1, 1)])).toEqual({
      games: 3,
      goalsConceded: 3,
      cleanSheets: 1,
    });
  });

  it("excludes games without a recorded final score", () => {
    expect(buildGoalkeeperRecord([game(2, 1), game(null, null), game(2, null), game(null, 1)])).toEqual({
      games: 1,
      goalsConceded: 1,
      cleanSheets: 0,
    });
  });

  it("returns null when there are no qualifying games", () => {
    expect(buildGoalkeeperRecord([])).toBeNull();
    expect(buildGoalkeeperRecord([game(null, null)])).toBeNull();
  });

  it("counts every row it is given (two keepers in one game are both credited by the caller)", () => {
    expect(buildGoalkeeperRecord([game(1, 0), game(1, 0)])).toEqual({
      games: 2,
      goalsConceded: 0,
      cleanSheets: 2,
    });
  });
});
