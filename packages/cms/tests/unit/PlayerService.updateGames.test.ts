import { PlayerService } from "../../src/services/PlayerService";
import { PlayerModel } from "../../src/models/Player";
import { PlayerStatusService } from "../../src/services/PlayerStatusService";
import { StatisticsService } from "../../src/services/StatisticsService";
import * as objectStorage from "../../src/utils/object-storage";
import { prisma } from "../../src/config/database";

jest.mock("../../src/models/Player");
jest.mock("../../src/utils/object-storage");
jest.mock("../../src/services/PlayerStatusService", () => ({
  PlayerStatusService: { recalculateSafely: jest.fn().mockResolvedValue(null) },
}));
jest.mock("../../src/services/StatisticsService", () => ({
  StatisticsService: { invalidateCacheFor: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock("../../src/config/redis", () => ({
  getRedisClient: () => ({
    keys: jest.fn().mockResolvedValue([]),
    del: jest.fn(),
  }),
  redisKeys: { statsCache: (k: string) => `cache:stats:${k}` },
}));
jest.mock("../../src/config/database", () => {
  const tx = {
    player: { update: jest.fn() },
    gameParticipant: { update: jest.fn() },
  };
  return {
    prisma: {
      gameParticipant: { findMany: jest.fn() },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
      __tx: tx,
    },
  };
});

const db = prisma as unknown as {
  gameParticipant: { findMany: jest.Mock };
  $transaction: jest.Mock;
  __tx: { player: { update: jest.Mock }; gameParticipant: { update: jest.Mock } };
};
const tx = db.__tx;

const G1 = "11111111-1111-4111-8111-111111111111";
const G2 = "22222222-2222-4222-8222-222222222222";

/** The player's confirmed participation in a game, with the game's lineup. */
const attendance = (
  gameId: string,
  over: { status?: string; homeTeamScore?: number | null; others?: number; tournamentId?: string | null } = {},
) => ({
  id: `gp-${gameId}`,
  gameId,
  playerId: "p1",
  game: {
    id: gameId,
    status: over.status ?? "SCHEDULED",
    tournamentId: over.tournamentId ?? null,
    homeTeamScore: over.homeTeamScore === undefined ? 5 : over.homeTeamScore,
    participants: [
      { id: `gp-${gameId}`, playerId: "p1", goalsScored: 0 },
      { id: `other-${gameId}`, playerId: "p2", goalsScored: over.others ?? 0 },
    ],
  },
});

describe("PlayerService.updatePlayer with games", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (PlayerModel.findById as jest.Mock).mockResolvedValue({
      id: "p1",
      playerType: "REGISTERED",
      status: "ACTIVE",
      jerseyNumber: 9,
      position: "CF",
      photoUrl: null,
    });
    tx.player.update.mockResolvedValue({ id: "p1", firstName: "Nuevo" });
  });

  const run = (games: unknown[], dto: object = {}, role = "ADMIN", photo?: unknown) =>
    PlayerService.updatePlayer("p1", dto as never, photo as never, {
      games: games as never,
      role: role as never,
    });

  it("writes only the listed games and the player in one transaction", async () => {
    db.gameParticipant.findMany.mockResolvedValue([attendance(G1)]);
    await run([{ gameId: G1, goalsScored: 2, assists: 1 }], { firstName: "Nuevo" });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.player.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "p1" }, data: expect.objectContaining({ firstName: "Nuevo" }) }),
    );
    expect(tx.gameParticipant.update).toHaveBeenCalledTimes(1);
    expect(tx.gameParticipant.update).toHaveBeenCalledWith({
      where: { id: `gp-${G1}` },
      data: { goalsScored: 2, assists: 1 },
    });
  });

  it("looks up only CONFIRMED participations of this player in the sent games", async () => {
    db.gameParticipant.findMany.mockResolvedValue([attendance(G1)]);
    await run([{ gameId: G1, redCards: 1 }]);
    expect(db.gameParticipant.findMany.mock.calls[0]![0].where).toEqual({
      playerId: "p1",
      gameId: { in: [G1] },
      confirmationStatus: "CONFIRMED",
    });
  });

  it("404s and writes nothing when the player has no confirmed participation in a game", async () => {
    db.gameParticipant.findMany.mockResolvedValue([attendance(G1)]);
    await expect(run([{ gameId: G1 }, { gameId: G2 }])).rejects.toMatchObject({ statusCode: 404 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("400s with the goals message when player goals exceed the team score, writing nothing", async () => {
    db.gameParticipant.findMany.mockResolvedValue([attendance(G1, { homeTeamScore: 3, others: 2 })]);
    await expect(
      run([{ gameId: G1, goalsScored: 2 }], { firstName: "Nuevo" }),
    ).rejects.toMatchObject({
      statusCode: 400,
      message: expect.stringContaining("Los goles de los jugadores superan los goles de Ministros."),
    });
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(tx.player.update).not.toHaveBeenCalled();
  });

  it("400s for goals above zero on a game without a team score", async () => {
    db.gameParticipant.findMany.mockResolvedValue([attendance(G1, { homeTeamScore: null })]);
    await expect(run([{ gameId: G1, goalsScored: 1 }])).rejects.toMatchObject({ statusCode: 400 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("resets the position to the player's default with null", async () => {
    db.gameParticipant.findMany.mockResolvedValue([attendance(G1)]);
    await run([{ gameId: G1, position: null }]);
    expect(tx.gameParticipant.update).toHaveBeenCalledWith({
      where: { id: `gp-${G1}` },
      data: { position: "CF" },
    });
  });

  it("recalculates statuses once when a COMPLETED game changed", async () => {
    db.gameParticipant.findMany.mockResolvedValue([
      attendance(G1, { status: "COMPLETED" }),
      attendance(G2, { status: "COMPLETED" }),
    ]);
    await run([{ gameId: G1, assists: 1 }, { gameId: G2, assists: 1 }]);
    expect(PlayerStatusService.recalculateSafely).toHaveBeenCalledTimes(1);
    expect(PlayerStatusService.recalculateSafely).toHaveBeenCalledWith("game-participants-changed");
  });

  it("does not recalculate when no COMPLETED game changed", async () => {
    db.gameParticipant.findMany.mockResolvedValue([attendance(G1)]);
    await run([{ gameId: G1, assists: 1 }]);
    expect(PlayerStatusService.recalculateSafely).not.toHaveBeenCalled();
  });

  it("clears the player's cached statistics after saving games, whatever the game status", async () => {
    db.gameParticipant.findMany.mockResolvedValue([attendance(G1)]);
    await run([{ gameId: G1, yellowCards: 1 }]);
    expect(StatisticsService.invalidateCacheFor).toHaveBeenCalledWith("p1");
  });

  it("also clears the statistics of each tournament the changed games belong to, once", async () => {
    db.gameParticipant.findMany.mockResolvedValue([
      attendance(G1, { tournamentId: "t1" }),
      attendance(G2, { tournamentId: "t1" }),
    ]);
    await run([{ gameId: G1, assists: 1 }, { gameId: G2, assists: 1 }]);
    expect(StatisticsService.invalidateCacheFor).toHaveBeenCalledWith(undefined, "t1");
    const tournamentCalls = (StatisticsService.invalidateCacheFor as jest.Mock).mock.calls.filter(
      (call) => call[1] === "t1",
    );
    expect(tournamentCalls).toHaveLength(1);
  });

  it("does not touch the statistics cache when nothing was stored", async () => {
    db.gameParticipant.findMany.mockResolvedValue([attendance(G1)]);
    tx.gameParticipant.update.mockRejectedValueOnce(new Error("db down"));
    await expect(run([{ gameId: G1, assists: 1 }])).rejects.toThrow("db down");
    expect(StatisticsService.invalidateCacheFor).not.toHaveBeenCalled();
  });

  it("rolls back the first row when the second fails", async () => {
    db.gameParticipant.findMany.mockResolvedValue([attendance(G1), attendance(G2)]);
    tx.gameParticipant.update
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error("db down"));
    db.$transaction.mockImplementationOnce(async (fn: (t: typeof tx) => unknown) => {
      // The transaction propagates the error; Prisma discards its writes.
      return fn(tx);
    });
    await expect(
      run([{ gameId: G1, assists: 1 }, { gameId: G2, assists: 1 }]),
    ).rejects.toThrow("db down");
    expect(PlayerStatusService.recalculateSafely).not.toHaveBeenCalled();
  });

  describe("status guards for non-admins (same as the game page)", () => {
    it.each(["COMPLETED", "IN_PROGRESS"])("403s an EDITOR on a %s game, writing nothing", async (status) => {
      db.gameParticipant.findMany.mockResolvedValue([attendance(G1, { status })]);
      await expect(run([{ gameId: G1, assists: 1 }], {}, "EDITOR")).rejects.toMatchObject({
        statusCode: 403,
      });
      expect(db.$transaction).not.toHaveBeenCalled();
    });

    it("lets an EDITOR change a SCHEDULED game", async () => {
      db.gameParticipant.findMany.mockResolvedValue([attendance(G1)]);
      await run([{ gameId: G1, assists: 1 }], {}, "EDITOR");
      expect(tx.gameParticipant.update).toHaveBeenCalledTimes(1);
    });

    it.each(["COMPLETED", "IN_PROGRESS"])("lets an ADMIN change a %s game", async (status) => {
      db.gameParticipant.findMany.mockResolvedValue([attendance(G1, { status })]);
      await run([{ gameId: G1, assists: 1 }]);
      expect(tx.gameParticipant.update).toHaveBeenCalledTimes(1);
    });
  });

  it("deletes the uploaded photo when the transaction fails", async () => {
    db.gameParticipant.findMany.mockResolvedValue([attendance(G1)]);
    (objectStorage.uploadPlayerPhoto as jest.Mock).mockResolvedValue("https://img/new.jpg");
    (objectStorage.deletePlayerPhoto as jest.Mock).mockResolvedValue(undefined);
    tx.gameParticipant.update.mockRejectedValueOnce(new Error("db down"));
    await expect(
      run([{ gameId: G1, assists: 1 }], {}, "ADMIN", { buffer: Buffer.from("x"), mimetype: "image/png", originalname: "a.png", size: 1 }),
    ).rejects.toThrow("db down");
    expect(objectStorage.deletePlayerPhoto).toHaveBeenCalledWith("https://img/new.jpg");
  });
});
