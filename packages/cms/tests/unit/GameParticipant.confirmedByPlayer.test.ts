import { GameParticipantModel } from "../../src/models/GameParticipant";
import { prisma } from "../../src/config/database";
import { ConfirmationStatus, GamesSort, OPTION_FILTER_ALL } from "@ministrosfc/shared";

jest.mock("../../src/config/database", () => ({
  prisma: {
    gameParticipant: { findMany: jest.fn(), count: jest.fn() },
  },
}));

const findMany = prisma.gameParticipant.findMany as jest.Mock;
const count = prisma.gameParticipant.count as jest.Mock;

/** Newest first, as the database returns it for `date desc, id desc`. */
const NEWEST_FIRST = [
  { id: "p3", gameId: "g3", game: { date: new Date("2026-03-01") } },
  { id: "p2", gameId: "g2", game: { date: new Date("2026-02-01") } },
  { id: "p1", gameId: "g1", game: { date: new Date("2026-01-01") } },
];

describe("GameParticipantModel.findConfirmedByPlayer", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    findMany.mockResolvedValue(NEWEST_FIRST);
    count.mockResolvedValue(5);
  });

  it("only asks for CONFIRMED participations of the player", async () => {
    await GameParticipantModel.findConfirmedByPlayer("pl1", { limit: 50, sort: GamesSort.NEWEST });
    const args = findMany.mock.calls[0]![0];
    expect(args.where).toEqual({
      playerId: "pl1",
      confirmationStatus: ConfirmationStatus.CONFIRMED,
    });
    expect(count).toHaveBeenCalledWith({ where: args.where });
  });

  it("selects the most recent N games by date, ties broken by game id", async () => {
    await GameParticipantModel.findConfirmedByPlayer("pl1", { limit: 3, sort: GamesSort.NEWEST });
    const args = findMany.mock.calls[0]![0];
    expect(args.take).toBe(3);
    expect(args.orderBy).toEqual([{ game: { date: "desc" } }, { gameId: "desc" }]);
  });

  it("returns newest first for desc", async () => {
    const { rows } = await GameParticipantModel.findConfirmedByPlayer("pl1", {
      limit: 3,
      sort: GamesSort.NEWEST,
    });
    expect(rows.map((r) => r.gameId)).toEqual(["g3", "g2", "g1"]);
  });

  it("returns the same games reversed for asc", async () => {
    const { rows } = await GameParticipantModel.findConfirmedByPlayer("pl1", {
      limit: 3,
      sort: GamesSort.OLDEST,
    });
    expect(rows.map((r) => r.gameId)).toEqual(["g1", "g2", "g3"]);
  });

  it("does not cap the query for ALL", async () => {
    await GameParticipantModel.findConfirmedByPlayer("pl1", {
      limit: OPTION_FILTER_ALL,
      sort: GamesSort.NEWEST,
    });
    expect(findMany.mock.calls[0]![0]).not.toHaveProperty("take");
  });

  it("reports the total of confirmed games, not the returned ones", async () => {
    const result = await GameParticipantModel.findConfirmedByPlayer("pl1", {
      limit: 3,
      sort: GamesSort.NEWEST,
    });
    expect(result.total).toBe(5);
    expect(result.rows).toHaveLength(3);
  });

  it("joins the game fields the list needs", async () => {
    await GameParticipantModel.findConfirmedByPlayer("pl1", { limit: 3, sort: GamesSort.NEWEST });
    const { include, select } = findMany.mock.calls[0]![0];
    const game = (include ?? select).game;
    expect(game.select).toMatchObject({
      slug: true,
      date: true,
      status: true,
      homeTeamScore: true,
      awayTeamScore: true,
      opponentTeam: { select: { name: true } },
    });
  });
});
