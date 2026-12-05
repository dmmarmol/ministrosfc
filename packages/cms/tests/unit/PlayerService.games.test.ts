import { PlayerService } from "../../src/services/PlayerService";
import { PlayerModel } from "../../src/models/Player";
import { GameParticipantModel } from "../../src/models/GameParticipant";
import { GamesSort, GameStatus, OPTION_FILTER_ALL } from "@ministrosfc/shared";

jest.mock("../../src/models/Player");
jest.mock("../../src/models/GameParticipant");
jest.mock("../../src/config/redis", () => ({
  getRedisClient: () => ({ keys: jest.fn().mockResolvedValue([]), del: jest.fn() }),
  redisKeys: { statsCache: (k: string) => `cache:stats:${k}` },
}));

const participation = (over: Record<string, unknown> = {}) => ({
  id: "gp1",
  gameId: "g1",
  position: "CF",
  goalsScored: 2,
  assists: null,
  yellowCards: 1,
  redCards: null,
  game: {
    id: "g1",
    slug: "2026-11-20-rival",
    date: new Date("2026-11-20T21:00:00.000Z"),
    status: GameStatus.COMPLETED,
    homeTeamScore: 3,
    awayTeamScore: 1,
    opponentTeam: { name: "Rival FC" },
  },
  ...over,
});

describe("PlayerService.listPlayerGames", () => {
  beforeEach(() => jest.clearAllMocks());

  it("throws 404 PLAYER_NOT_FOUND for an unknown player", async () => {
    (PlayerModel.findById as jest.Mock).mockResolvedValue(null);
    await expect(
      PlayerService.listPlayerGames("x", { limit: "50", sort: GamesSort.NEWEST }),
    ).rejects.toMatchObject({ statusCode: 404, code: "PLAYER_NOT_FOUND" });
  });

  it("maps rows to PlayerGameRow, defaulting null stats to 0", async () => {
    (PlayerModel.findById as jest.Mock).mockResolvedValue({ id: "p1" });
    (GameParticipantModel.findConfirmedByPlayer as jest.Mock).mockResolvedValue({
      rows: [participation()],
      total: 1,
    });
    const result = await PlayerService.listPlayerGames("p1", {
      limit: "50",
      sort: GamesSort.NEWEST,
    });
    expect(result.data).toEqual([
      {
        gameId: "g1",
        gameSlug: "2026-11-20-rival",
        date: "2026-11-20T21:00:00.000Z",
        status: GameStatus.COMPLETED,
        opponentName: "Rival FC",
        homeTeamScore: 3,
        awayTeamScore: 1,
        position: "CF",
        goalsScored: 2,
        assists: 0,
        yellowCards: 1,
        redCards: 0,
      },
    ]);
  });

  it("returns meta with total, limit and sort", async () => {
    (PlayerModel.findById as jest.Mock).mockResolvedValue({ id: "p1" });
    (GameParticipantModel.findConfirmedByPlayer as jest.Mock).mockResolvedValue({
      rows: [],
      total: 7,
    });
    const result = await PlayerService.listPlayerGames("p1", {
      limit: OPTION_FILTER_ALL,
      sort: GamesSort.OLDEST,
    });
    expect(result.meta).toEqual({ total: 7, limit: "ALL", sort: "asc" });
    expect(GameParticipantModel.findConfirmedByPlayer).toHaveBeenCalledWith("p1", {
      limit: "ALL",
      sort: "asc",
    });
  });

  it("passes a numeric limit to the model and meta", async () => {
    (PlayerModel.findById as jest.Mock).mockResolvedValue({ id: "p1" });
    (GameParticipantModel.findConfirmedByPlayer as jest.Mock).mockResolvedValue({
      rows: [],
      total: 0,
    });
    const result = await PlayerService.listPlayerGames("p1", {
      limit: "25",
      sort: GamesSort.NEWEST,
    });
    expect(result.meta.limit).toBe(25);
    expect(GameParticipantModel.findConfirmedByPlayer).toHaveBeenCalledWith("p1", {
      limit: 25,
      sort: "desc",
    });
  });
});
