import { GamesSort } from "../player-games";
import type {
  PlayerGameRow,
  PlayerGameUpdate,
  PlayerGamesQuery,
  PlayerGamesResponse,
} from "../player-games";
import { GameStatus } from "../game";
import { Position } from "../player";
import { OPTION_FILTER_ALL } from "../../constants/players";

describe("GamesSort", () => {
  it("has exactly newest-first (desc) and oldest-first (asc)", () => {
    expect(GamesSort.NEWEST).toBe("desc");
    expect(GamesSort.OLDEST).toBe("asc");
    expect(Object.values(GamesSort).sort()).toEqual(["asc", "desc"]);
  });
});

describe("player-games contracts", () => {
  it("accepts a row whose position is null (player's default)", () => {
    const row: PlayerGameRow = {
      gameId: "g1",
      gameSlug: "2026-11-20-rival",
      date: "2026-11-20T21:00:00.000Z",
      status: GameStatus.COMPLETED,
      opponentName: "Rival FC",
      homeTeamScore: 3,
      awayTeamScore: 1,
      position: null,
      goalsScored: 2,
      assists: 0,
      yellowCards: 1,
      redCards: 0,
    };
    expect(row.position).toBeNull();
  });

  it("accepts an update with only the game id", () => {
    const update: PlayerGameUpdate = { gameId: "g1" };
    expect(Object.keys(update)).toEqual(["gameId"]);
  });

  it("accepts a position reset (null) and a position value", () => {
    const reset: PlayerGameUpdate = { gameId: "g1", position: null };
    const set: PlayerGameUpdate = { gameId: "g2", position: Position.GK };
    expect(reset.position).toBeNull();
    expect(set.position).toBe(Position.GK);
  });

  it("accepts the Cantidad options and ALL as limit", () => {
    const queries: PlayerGamesQuery[] = [
      { limit: 25 },
      { limit: 50, sort: GamesSort.OLDEST },
      { limit: 100 },
      { limit: OPTION_FILTER_ALL },
      {},
    ];
    expect(queries).toHaveLength(5);
  });

  it("describes the list response with total, limit and sort", () => {
    const response: PlayerGamesResponse = {
      data: [],
      meta: { total: 0, limit: OPTION_FILTER_ALL, sort: GamesSort.NEWEST },
    };
    expect(response.meta.total).toBe(0);
  });
});
