import { StatisticsModel } from "../../src/models/Statistics";
import { prisma } from "../../src/config/database";

jest.mock("../../src/config/database", () => ({
  prisma: {
    game: { findMany: jest.fn() },
    player: { findMany: jest.fn() },
    gameParticipant: { groupBy: jest.fn() },
  },
}));

jest.mock("../../src/models/Player", () => ({
  PlayerModel: { currentPositions: jest.fn().mockResolvedValue(new Map()) },
}));

const groupBy = prisma.gameParticipant.groupBy as jest.Mock;

describe("StatisticsModel.getTopScorers", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.game.findMany as jest.Mock).mockResolvedValue([{ id: "g1" }]);
    (prisma.player.findMany as jest.Mock).mockResolvedValue([]);
    groupBy.mockResolvedValue([]);
  });

  it("only aggregates players with at least one goal, before applying the limit", async () => {
    await StatisticsModel.getTopScorers(undefined, 5);

    expect(groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        having: { goalsScored: { _sum: { gt: 0 } } },
        take: 5,
      }),
    );
  });
});
