import {
  isActiveByAppearances,
  selectWindowGames,
} from "../../src/services/PlayerStatusService";

const game = (id: string, date: string, status = "COMPLETED", createdAt = date) => ({
  id,
  status,
  date: new Date(date),
  createdAt: new Date(createdAt),
});

describe("isActiveByAppearances", () => {
  it.each([
    [0, 1, false],
    [1, 1, true],
    [1, 2, false],
    [2, 2, true],
    [3, 2, true],
    [4, 2, true],
    [2, 3, false],
    [3, 3, true],
    [3, 4, false],
    [4, 4, true],
  ])("%i appearances with minimum %i => active %s", (appearances, min, expected) => {
    expect(isActiveByAppearances(appearances, min)).toBe(expected);
  });
});

describe("selectWindowGames", () => {
  it("returns the four most recent completed games by date", () => {
    const games = [
      game("g1", "2026-01-01"),
      game("g2", "2026-01-08"),
      game("g3", "2026-01-15"),
      game("g4", "2026-01-22"),
      game("g5", "2026-01-29"),
    ];
    expect(selectWindowGames(games)).toEqual(["g5", "g4", "g3", "g2"]);
  });

  it("returns every completed game when fewer than four exist", () => {
    const games = [game("g1", "2026-01-01"), game("g2", "2026-01-08")];
    expect(selectWindowGames(games)).toEqual(["g2", "g1"]);
  });

  it("returns an empty list when there are no completed games", () => {
    expect(selectWindowGames([])).toEqual([]);
  });

  it.each(["SCHEDULED", "IN_PROGRESS", "CANCELLED"])(
    "excludes %s games even when they are the most recent",
    (status) => {
      const games = [
        game("done1", "2026-01-01"),
        game("done2", "2026-01-08"),
        game("other", "2026-02-01", status),
      ];
      expect(selectWindowGames(games)).toEqual(["done2", "done1"]);
    },
  );

  it("orders by game date even when games were completed out of order", () => {
    const games = [
      game("old-completed-late", "2026-01-01", "COMPLETED", "2026-03-01"),
      game("new", "2026-02-01", "COMPLETED", "2026-02-02"),
    ];
    expect(selectWindowGames(games)).toEqual(["new", "old-completed-late"]);
  });

  it("breaks ties on date by the latest createdAt", () => {
    const games = [
      game("first", "2026-01-01", "COMPLETED", "2026-01-01T10:00:00Z"),
      game("second", "2026-01-01", "COMPLETED", "2026-01-01T12:00:00Z"),
    ];
    expect(selectWindowGames(games)).toEqual(["second", "first"]);
  });

  it("honours a custom window size", () => {
    const games = [game("a", "2026-01-01"), game("b", "2026-01-08"), game("c", "2026-01-15")];
    expect(selectWindowGames(games, 2)).toEqual(["c", "b"]);
  });
});
