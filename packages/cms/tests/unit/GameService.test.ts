import { GameService } from "../../src/services/GameService";
import { GameModel } from "../../src/models/Game";

jest.mock("../../src/models/Game");
jest.mock("../../src/config/database", () => ({
  prisma: {
    opponentTeam: {
      findUnique: jest.fn(),
    },
    gameParticipant: {
      update: jest.fn(),
    },
    player: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
  },
}));
jest.mock("../../src/services/StatisticsService", () => ({
  StatisticsService: { invalidateCacheFor: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock("../../src/services/PlayerService", () => ({
  PlayerService: { invalidateCache: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock("../../src/services/PlayerStatusService", () => ({
  PlayerStatusService: { recalculateSafely: jest.fn().mockResolvedValue(null) },
}));
jest.mock("../../src/utils/slug", () => ({
  generateGameSlug: jest.fn().mockResolvedValue("mock-game-slug"),
}));
jest.mock("../../src/config/redis", () => ({
  getRedisClient: () => ({
    del: jest.fn().mockResolvedValue(1),
    get: jest.fn().mockResolvedValue(null),
    setex: jest.fn().mockResolvedValue("OK"),
    keys: jest.fn().mockResolvedValue([]),
  }),
  redisKeys: {
    statsCache: jest
      .fn()
      .mockImplementation((key: string) => `cache:stats:${key}`),
    session: jest.fn().mockImplementation((id: string) => `session:${id}`),
    tournamentCache: jest
      .fn()
      .mockImplementation((id: string) => `cache:tournament:${id}`),
  },
}));

import { prisma } from "../../src/config/database";
import { StatisticsService } from "../../src/services/StatisticsService";
import { PlayerService } from "../../src/services/PlayerService";
import { PlayerStatusService } from "../../src/services/PlayerStatusService";

describe("GameService", () => {
  afterEach(() => jest.clearAllMocks());

  describe("getGameById", () => {
    it("adds invitedByName to each participant", async () => {
      (GameModel.findById as jest.Mock).mockResolvedValue({
        id: "g1",
        participants: [
          {
            id: "gp-1",
            player: {
              id: "guest-1",
              invitedById: "inv-1",
              invitedBy: {
                id: "inv-1",
                firstName: "Carlos",
                lastName: "Invitador",
              },
            },
          },
          {
            id: "gp-2",
            player: {
              id: "reg-1",
              invitedById: null,
              invitedBy: null,
            },
          },
        ],
      });

      const result = await GameService.getGameById("g1");

      expect(result.participants[0].invitedByName).toBe("Carlos Invitador");
      expect(result.participants[1].invitedByName).toBeNull();
    });
  });

  describe("createGame", () => {
    it("creates a game when opponentTeamId is valid", async () => {
      (prisma.opponentTeam.findUnique as jest.Mock).mockResolvedValue({
        name: "Rivals",
      });
      const mockGame = {
        id: "g1",
        opponentTeamId: "team-1",
        status: "SCHEDULED",
      };
      (GameModel.create as jest.Mock).mockResolvedValue(mockGame);
      (GameModel.findById as jest.Mock).mockResolvedValue({
        ...mockGame,
        participants: [],
      });

      const result = await GameService.createGame({
        opponentTeamId: "team-1",
        date: "2026-06-01",
        competitionType: "FRIENDLY",
      } as any);
      expect(result.id).toBe("g1");
      expect(GameModel.findById).toHaveBeenCalledWith("g1");
    });

    it("serializes invitedByName on participants in create response", async () => {
      (prisma.opponentTeam.findUnique as jest.Mock).mockResolvedValue({
        name: "Rivals",
      });

      (GameModel.create as jest.Mock).mockResolvedValue({
        id: "g2",
        opponentTeamId: "team-1",
      });

      (GameModel.findById as jest.Mock).mockResolvedValue({
        id: "g2",
        participants: [
          {
            id: "gp-1",
            player: {
              id: "guest-1",
              invitedById: "inv-1",
              invitedBy: {
                id: "inv-1",
                firstName: "Carlos",
                lastName: "Invitador",
              },
            },
          },
        ],
      });

      const result = await GameService.createGame({
        opponentTeamId: "team-1",
        date: "2026-06-01",
        competitionType: "FRIENDLY",
      } as any);

      expect(result.participants[0].invitedByName).toBe("Carlos Invitador");
      expect(result.participants[0].player.invitedByName).toBe(
        "Carlos Invitador",
      );
    });

    it("does not pre-validate opponentTeamId (FK constraint is enforced by DB)", async () => {
      // GameService.createGame passes opponentTeamId directly to Prisma via connect;
      // validation happens at the DB level, not service level.
      (GameModel.create as jest.Mock).mockRejectedValue(
        new Error("Foreign key constraint"),
      );

      await expect(
        GameService.createGame({
          opponentTeamId: "bad",
          date: "2026-06-01",
          competitionType: "FRIENDLY",
        } as any),
      ).rejects.toThrow();
    });
  });

  describe("updateGame RBAC", () => {
    it("allows editor to update metadata fields", async () => {
      (GameModel.findById as jest.Mock)
        .mockResolvedValueOnce({
          id: "g1",
          status: "SCHEDULED",
          participants: [],
        })
        .mockResolvedValueOnce({
          id: "g1",
          status: "SCHEDULED",
          playgroundId: "pg-1",
          participants: [],
        });
      (GameModel.update as jest.Mock).mockResolvedValue({
        id: "g1",
        playgroundId: "pg-1",
      });

      const result = await GameService.updateGame(
        "g1",
        { playgroundId: "pg-1" },
        "EDITOR",
      );
      expect(result.playgroundId).toBe("pg-1");
      expect(GameModel.findById).toHaveBeenCalledTimes(2);
    });

    it("allows an editor to update the score (spec 029) but not the status", async () => {
      (GameModel.findById as jest.Mock).mockResolvedValue({
        id: "g1",
        status: "SCHEDULED",
        participants: [],
      });
      (GameModel.update as jest.Mock).mockResolvedValue({ id: "g1", status: "SCHEDULED" });

      await expect(
        GameService.updateGame("g1", { homeTeamScore: 3, awayTeamScore: 1 } as any, "EDITOR"),
      ).resolves.toBeDefined();
      expect((GameModel.update as jest.Mock).mock.calls[0][1]).toMatchObject({
        homeTeamScore: 3,
        awayTeamScore: 1,
      });
      await expect(
        GameService.updateGame("g1", { status: "COMPLETED" } as any, "EDITOR"),
      ).rejects.toMatchObject({ statusCode: 403 });
    });

    it("lets an editor clear the score with null", async () => {
      (GameModel.findById as jest.Mock).mockResolvedValue({ id: "g1", status: "SCHEDULED", participants: [] });
      (GameModel.update as jest.Mock).mockResolvedValue({ id: "g1" });
      await GameService.updateGame("g1", { homeTeamScore: null, awayTeamScore: null } as any, "EDITOR");
      expect((GameModel.update as jest.Mock).mock.calls[0][1]).toMatchObject({
        homeTeamScore: null,
        awayTeamScore: null,
      });
    });

    it("allows admin to update scores", async () => {
      (GameModel.findById as jest.Mock)
        .mockResolvedValueOnce({
          id: "g1",
          status: "SCHEDULED",
          participants: [],
        })
        .mockResolvedValueOnce({
          id: "g1",
          status: "COMPLETED",
          homeTeamScore: 3,
          awayTeamScore: 1,
          participants: [],
        });
      (GameModel.update as jest.Mock).mockResolvedValue({
        id: "g1",
        homeTeamScore: 3,
        awayTeamScore: 1,
        status: "COMPLETED",
      });

      const result = await GameService.updateGame(
        "g1",
        { homeTeamScore: 3, awayTeamScore: 1, status: "COMPLETED" } as any,
        "ADMIN",
      );
      expect(result.homeTeamScore).toBe(3);
    });
  });

  describe("player status recalculation triggers (spec 025)", () => {
    const recalc = PlayerStatusService.recalculateSafely as jest.Mock;

    const mockUpdate = (before: string, after: string) => {
      (GameModel.findById as jest.Mock)
        .mockResolvedValueOnce({ id: "g1", status: before, participants: [] })
        .mockResolvedValueOnce({ id: "g1", status: after, participants: [] });
      (GameModel.update as jest.Mock).mockResolvedValue({ id: "g1", status: after });
    };

    it.each(["SCHEDULED", "IN_PROGRESS"])(
      "recalculates after a %s game becomes COMPLETED, even without scores",
      async (before) => {
        mockUpdate(before, "COMPLETED");
        await GameService.updateGame("g1", { status: "COMPLETED" } as any, "ADMIN");
        expect(recalc).toHaveBeenCalledTimes(1);
        expect(recalc).toHaveBeenCalledWith("game-completed");
      },
    );

    it("does not recalculate when an already COMPLETED game is saved again", async () => {
      mockUpdate("COMPLETED", "COMPLETED");
      await GameService.updateGame("g1", { status: "COMPLETED" } as any, "ADMIN");
      expect(recalc).not.toHaveBeenCalled();
    });

    it.each(["SCHEDULED", "IN_PROGRESS", "CANCELLED"])(
      "does not recalculate when a game moves to %s",
      async (after) => {
        mockUpdate("SCHEDULED", after);
        await GameService.updateGame("g1", { status: after } as any, "ADMIN");
        expect(recalc).not.toHaveBeenCalled();
      },
    );

    it("still completes the update when the recalculation reports a failure (FR-017)", async () => {
      recalc.mockResolvedValueOnce(null);
      mockUpdate("IN_PROGRESS", "COMPLETED");
      await expect(
        GameService.updateGame("g1", { status: "COMPLETED" } as any, "ADMIN"),
      ).resolves.toMatchObject({ status: "COMPLETED" });
    });

    describe("participant changes", () => {
      const game = (status: string, participants: unknown[] = []) => ({
        id: "g1",
        status,
        participants,
      });

      it("addParticipantToGame recalculates when the game is COMPLETED", async () => {
        (GameModel.findById as jest.Mock)
          .mockResolvedValueOnce(game("COMPLETED"))
          .mockResolvedValueOnce(game("COMPLETED", [{ id: "gp", playerId: "p-1" }]));
        (GameModel.update as jest.Mock).mockResolvedValue({ id: "g1" });
        await GameService.addParticipantToGame("g1", "p-1");
        expect(recalc).toHaveBeenCalledWith("game-participants-changed");
      });

      it.each(["SCHEDULED", "IN_PROGRESS", "CANCELLED"])(
        "addParticipantToGame does not recalculate for a %s game",
        async (status) => {
          (GameModel.findById as jest.Mock)
            .mockResolvedValueOnce(game(status))
            .mockResolvedValueOnce(game(status, [{ id: "gp", playerId: "p-1" }]));
          (GameModel.update as jest.Mock).mockResolvedValue({ id: "g1" });
          await GameService.addParticipantToGame("g1", "p-1");
          expect(recalc).not.toHaveBeenCalled();
        },
      );

      it("removeParticipantFromGame recalculates when the game is COMPLETED", async () => {
        (GameModel.findById as jest.Mock)
          .mockResolvedValueOnce(game("COMPLETED", [{ id: "gp-1", playerId: "p-1" }]))
          .mockResolvedValueOnce(game("COMPLETED"));
        (GameModel.update as jest.Mock).mockResolvedValue({ id: "g1" });
        await GameService.removeParticipantFromGame("g1", "gp-1");
        expect(recalc).toHaveBeenCalledWith("game-participants-changed");
      });

      it("removeParticipantFromGame does not recalculate for a SCHEDULED game", async () => {
        (GameModel.findById as jest.Mock)
          .mockResolvedValueOnce(game("SCHEDULED", [{ id: "gp-1", playerId: "p-1" }]))
          .mockResolvedValueOnce(game("SCHEDULED"));
        (GameModel.update as jest.Mock).mockResolvedValue({ id: "g1" });
        await GameService.removeParticipantFromGame("g1", "gp-1");
        expect(recalc).not.toHaveBeenCalled();
      });

      it("removeParticipantFromGame does nothing when the participant is not in the game", async () => {
        (GameModel.findById as jest.Mock).mockResolvedValue(game("COMPLETED", []));
        await GameService.removeParticipantFromGame("g1", "ghost");
        expect(recalc).not.toHaveBeenCalled();
      });

      it("updateParticipantStats never recalculates (attendance does not change)", async () => {
        (GameModel.findById as jest.Mock).mockResolvedValue(
          game("COMPLETED", [{ id: "gp-1", playerId: "p-1" }]),
        );
        (prisma.gameParticipant.update as jest.Mock).mockResolvedValue({});
        await GameService.updateParticipantStats("g1", "gp-1", { goalsScored: 2 } as any).catch(() => undefined);
        expect(recalc).not.toHaveBeenCalled();
      });
    });
  });

  describe("addParticipantToGame", () => {
    it("creates a participant relation for a player and returns the refreshed game", async () => {
      (GameModel.findById as jest.Mock).mockResolvedValue({
        id: "g1",
        participants: [],
      });
      (GameModel.update as jest.Mock).mockResolvedValue({
        id: "g1",
      });
      (GameModel.findById as jest.Mock).mockResolvedValueOnce({
        id: "g1",
        participants: [],
      });
      (GameModel.findById as jest.Mock).mockResolvedValueOnce({
        id: "g1",
        participants: [{ id: "gp-1", playerId: "p-1" }],
      });

      const result = await GameService.addParticipantToGame("g1", "p-1");

      expect(GameModel.update).toHaveBeenCalledWith(
        "g1",
        expect.objectContaining({
          participants: {
            create: expect.objectContaining({
              playerId: "p-1",
              confirmationStatus: "CONFIRMED",
            }),
          },
        }),
      );
      expect(result.participants).toHaveLength(1);
    });
  });

  describe("addParticipantToGame position (spec 026)", () => {
    function arrange(defaultPosition: string | null) {
      (prisma.player.findUnique as jest.Mock).mockResolvedValue({
        position: defaultPosition,
      });
      (GameModel.findById as jest.Mock).mockResolvedValue({ id: "g1", participants: [] });
      (GameModel.update as jest.Mock).mockResolvedValue({ id: "g1" });
    }
    const createdData = () =>
      (GameModel.update as jest.Mock).mock.calls[0][1].participants.create;

    it("seeds the player's default position when none is given", async () => {
      arrange("CF");
      await GameService.addParticipantToGame("g1", "p-1");
      expect(createdData().position).toBe("CF");
    });

    it("uses the given position over the default", async () => {
      arrange("CF");
      await GameService.addParticipantToGame("g1", "p-1", "GK" as never);
      expect(createdData().position).toBe("GK");
    });

    it("uses the default when the given position is null", async () => {
      arrange("CB");
      await GameService.addParticipantToGame("g1", "p-1", null);
      expect(createdData().position).toBe("CB");
    });

    it("stores null when the player has no default and none is given", async () => {
      arrange(null);
      await GameService.addParticipantToGame("g1", "p-1");
      expect(createdData().position).toBeNull();
    });
  });

  describe("updateParticipantPosition (spec 026)", () => {
    const statuses = ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"];

    it.each(statuses)("updates the position in a %s game", async (status) => {
      (GameModel.findById as jest.Mock).mockResolvedValue({
        id: "g1",
        status,
        participants: [{ id: "gp-1", playerId: "p-1" }],
      });
      (prisma.gameParticipant.update as jest.Mock).mockResolvedValue({ id: "gp-1" });

      await GameService.updateParticipantPosition("g1", "gp-1", "GK" as never);

      expect(prisma.gameParticipant.update).toHaveBeenCalledWith({
        where: { id: "gp-1" },
        data: { position: "GK" },
      });
    });

    it("accepts a player id like the stats update does", async () => {
      (GameModel.findById as jest.Mock).mockResolvedValue({
        id: "g1",
        participants: [{ id: "gp-1", playerId: "p-1" }],
      });
      await GameService.updateParticipantPosition("g1", "p-1", "CB" as never);
      expect(prisma.gameParticipant.update).toHaveBeenCalledWith({
        where: { id: "gp-1" },
        data: { position: "CB" },
      });
    });

    it("clears the position with null", async () => {
      (GameModel.findById as jest.Mock).mockResolvedValue({
        id: "g1",
        participants: [{ id: "gp-1", playerId: "p-1" }],
      });
      await GameService.updateParticipantPosition("g1", "gp-1", null);
      expect(prisma.gameParticipant.update).toHaveBeenCalledWith({
        where: { id: "gp-1" },
        data: { position: null },
      });
    });

    it("throws 404 when the participant is not in the game", async () => {
      (GameModel.findById as jest.Mock).mockResolvedValue({
        id: "g1",
        participants: [{ id: "gp-1", playerId: "p-1" }],
      });
      await expect(
        GameService.updateParticipantPosition("g1", "other", "GK" as never),
      ).rejects.toMatchObject({ statusCode: 404 });
      expect(prisma.gameParticipant.update).not.toHaveBeenCalled();
    });

    it("invalidates the player and statistics caches", async () => {
      (GameModel.findById as jest.Mock).mockResolvedValue({
        id: "g1",
        participants: [{ id: "gp-1", playerId: "p-1" }],
      });
      await GameService.updateParticipantPosition("g1", "gp-1", "GK" as never);
      expect(StatisticsService.invalidateCacheFor).toHaveBeenCalledWith("p-1");
      expect(PlayerService.invalidateCache).toHaveBeenCalled();
    });
  });

  describe("removeParticipantFromGame", () => {
    it("deletes the participant relation when the row id is provided", async () => {
      (GameModel.findById as jest.Mock).mockResolvedValue({
        id: "g1",
        participants: [{ id: "gp-1", playerId: "p-1" }],
      });
      (GameModel.update as jest.Mock).mockResolvedValue({ id: "g1" });
      (GameModel.findById as jest.Mock).mockResolvedValueOnce({
        id: "g1",
        participants: [{ id: "gp-1", playerId: "p-1" }],
      });
      (GameModel.findById as jest.Mock).mockResolvedValueOnce({
        id: "g1",
        participants: [],
      });

      const result = await GameService.removeParticipantFromGame("g1", "gp-1");

      expect(GameModel.update).toHaveBeenCalledWith(
        "g1",
        expect.objectContaining({
          participants: {
            deleteMany: {
              OR: [{ id: "gp-1" }, { playerId: "p-1" }],
            },
          },
        }),
      );
      expect(result.participants).toEqual([]);
    });

    it("deletes the participant relation for the selected player", async () => {
      (GameModel.findById as jest.Mock).mockResolvedValue({
        id: "g1",
        participants: [{ id: "gp-1", playerId: "p-1" }],
      });
      (GameModel.update as jest.Mock).mockResolvedValue({ id: "g1" });
      (GameModel.findById as jest.Mock).mockResolvedValueOnce({
        id: "g1",
        participants: [{ id: "gp-1", playerId: "p-1" }],
      });
      (GameModel.findById as jest.Mock).mockResolvedValueOnce({
        id: "g1",
        participants: [],
      });

      const result = await GameService.removeParticipantFromGame("g1", "p-1");

      expect(GameModel.update).toHaveBeenCalledWith(
        "g1",
        expect.objectContaining({
          participants: {
            deleteMany: {
              OR: [{ id: "p-1" }, { playerId: "p-1" }],
            },
          },
        }),
      );
      expect(result.participants).toEqual([]);
    });
  });

  describe("updateParticipantStats", () => {
    it("updates the participant stat fields and accepts alias names", async () => {
      (GameModel.findById as jest.Mock)
        .mockResolvedValueOnce({
          id: "g1",
          participants: [{ id: "gp-1", playerId: "p-1" }],
        })
        .mockResolvedValueOnce({
          id: "g1",
          participants: [
            {
              id: "gp-1",
              playerId: "p-1",
              goalsScored: 2,
              assists: 1,
              yellowCards: 0,
              redCards: 0,
            },
          ],
        });
      (prisma.gameParticipant.update as jest.Mock).mockResolvedValue({
        id: "gp-1",
        goalsScored: 2,
        assists: 1,
      });

      const result = await GameService.updateParticipantStats("g1", "gp-1", {
        goalsScored: 2,
        assists: 1,
      });

      expect(prisma.gameParticipant.update).toHaveBeenCalledWith({
        where: { id: "gp-1" },
        data: {
          goalsScored: 2,
          assists: 1,
        },
      });
      expect(result.participants[0].goalsScored).toBe(2);
      expect(result.participants[0].assists).toBe(1);
    });

    it("rejects invalid stat payloads", async () => {
      (GameModel.findById as jest.Mock).mockResolvedValue({
        id: "g1",
        participants: [{ id: "gp-1", playerId: "p-1" }],
      });

      await expect(
        GameService.updateParticipantStats("g1", "gp-1", {
          goalsScored: -1,
        }),
      ).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  describe("searchGames", () => {
    it("returns games with pagination", async () => {
      const expected = {
        results: [{ id: "g1", status: "SCHEDULED" }],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      };
      (GameModel.findMany as jest.Mock).mockResolvedValue(expected);

      const result = await GameService.searchGames({
        status: "SCHEDULED",
      } as any);
      expect(result.results).toHaveLength(1);
      expect(GameModel.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ status: "SCHEDULED" }),
      );
    });
  });

  describe("searchGames limit/year (spec 030)", () => {
    const page = { results: [], total: 0, page: 1, limit: null, totalPages: 1 };

    it("passes year and an absent limit through to the model untouched", async () => {
      (GameModel.findMany as jest.Mock).mockResolvedValue(page);

      await GameService.searchGames({ year: 2025 } as any);

      const options = (GameModel.findMany as jest.Mock).mock.calls.at(-1)[0];
      expect(options.year).toBe(2025);
      expect(options).not.toHaveProperty("limit");
    });

    it("returns a result with a null limit (no cap)", async () => {
      (GameModel.findMany as jest.Mock).mockResolvedValue(page);

      const result = await GameService.searchGames({ year: 2031 } as any);

      expect(result.limit).toBeNull();
    });

    it("lists the years of every game through the model", async () => {
      (GameModel as any).findYears = jest.fn().mockResolvedValue([2027, 2025]);

      await expect(GameService.getGameYears()).resolves.toEqual([2027, 2025]);
    });
  });

  describe("game with its lineup in one save (spec 029)", () => {
    const recalc = PlayerStatusService.recalculateSafely as jest.Mock;
    const A = "3f1c7a52-8f1e-4b8e-9d3a-0a1b2c3d4e51";
    const B = "3f1c7a52-8f1e-4b8e-9d3a-0a1b2c3d4e52";
    const C = "3f1c7a52-8f1e-4b8e-9d3a-0a1b2c3d4e53";
    const stats = { goalsScored: 0, assists: 0, yellowCards: 0, redCards: 0 };

    describe("createGame with participants", () => {
      beforeEach(() => {
        (prisma.opponentTeam.findUnique as jest.Mock).mockResolvedValue({ name: "Rivals" });
        (GameModel.create as jest.Mock).mockResolvedValue({ id: "g1" });
        (GameModel.findById as jest.Mock).mockResolvedValue({ id: "g1", participants: [] });
      });

      const base = { opponentTeamId: "team-1", date: "2026-06-01T10:00:00-03:00" };

      it("creates the game and every participant in one write, confirmed, with the default position when omitted", async () => {
        (prisma.player.findMany as jest.Mock).mockResolvedValue([
          { id: A, position: "LB" },
          { id: B, position: null },
        ]);
        await GameService.createGame({
          ...base,
          participants: [
            { playerId: A, ...stats },
            { playerId: B, position: "CB", ...stats, goalsScored: 1 },
          ],
          homeTeamScore: 2,
        } as any);

        expect(GameModel.create).toHaveBeenCalledTimes(1);
        const data = (GameModel.create as jest.Mock).mock.calls[0][0];
        expect(data.participants.create).toEqual([
          expect.objectContaining({ playerId: A, position: "LB", confirmationStatus: "CONFIRMED", goalsScored: 0 }),
          expect.objectContaining({ playerId: B, position: "CB", confirmationStatus: "CONFIRMED", goalsScored: 1 }),
        ]);
      });

      it("creates no game when a picked player does not exist", async () => {
        (prisma.player.findMany as jest.Mock).mockResolvedValue([{ id: A, position: null }]);
        await expect(
          GameService.createGame({ ...base, participants: [{ playerId: A, ...stats }, { playerId: C, ...stats }] } as any),
        ).rejects.toMatchObject({ statusCode: 400 });
        expect(GameModel.create).not.toHaveBeenCalled();
      });

      it("rejects duplicates and more players than the cap before writing anything", async () => {
        await expect(
          GameService.createGame({ ...base, participants: [{ playerId: A, ...stats }, { playerId: A, ...stats }] } as any),
        ).rejects.toMatchObject({ statusCode: 400 });
        await expect(
          GameService.createGame({ ...base, maxPlayers: 1, participants: [{ playerId: A, ...stats }, { playerId: B, ...stats }] } as any),
        ).rejects.toMatchObject({ statusCode: 400 });
        expect(GameModel.create).not.toHaveBeenCalled();
      });

      it("creates a game without participants exactly as before", async () => {
        await GameService.createGame(base as any);
        expect((GameModel.create as jest.Mock).mock.calls[0][0].participants).toBeUndefined();
      });
    });

    describe("scores and the goals rules", () => {
      beforeEach(() => {
        (prisma.opponentTeam.findUnique as jest.Mock).mockResolvedValue({ name: "Rivals" });
        (GameModel.create as jest.Mock).mockResolvedValue({ id: "g1" });
        (GameModel.findById as jest.Mock).mockResolvedValue({ id: "g1", participants: [] });
        (prisma.player.findMany as jest.Mock).mockResolvedValue([
          { id: A, position: null },
          { id: B, position: null },
        ]);
      });
      const base = { opponentTeamId: "team-1", date: "2026-06-01T10:00:00-03:00" };

      it("stores both scores on create, and null when they are not sent", async () => {
        await GameService.createGame({ ...base, homeTeamScore: 3, awayTeamScore: 1 } as any);
        expect((GameModel.create as jest.Mock).mock.calls[0][0]).toMatchObject({ homeTeamScore: 3, awayTeamScore: 1 });
        await GameService.createGame({ ...base } as any);
        const data = (GameModel.create as jest.Mock).mock.calls[1][0];
        expect(data.homeTeamScore).toBeUndefined();
      });

      it("accepts player goals below the team score and equal to it", async () => {
        await expect(
          GameService.createGame({ ...base, homeTeamScore: 3, participants: [{ playerId: A, ...stats, goalsScored: 2 }] } as any),
        ).resolves.toBeDefined();
        await expect(
          GameService.createGame({ ...base, homeTeamScore: 2, participants: [{ playerId: A, ...stats, goalsScored: 2 }] } as any),
        ).resolves.toBeDefined();
      });

      it("rejects player goals above the team score and goals without a team score", async () => {
        await expect(
          GameService.createGame({ ...base, homeTeamScore: 1, participants: [{ playerId: A, ...stats, goalsScored: 2 }] } as any),
        ).rejects.toMatchObject({ statusCode: 400 });
        await expect(
          GameService.createGame({ ...base, participants: [{ playerId: A, ...stats, goalsScored: 1 }] } as any),
        ).rejects.toMatchObject({ statusCode: 400 });
        expect(GameModel.create).not.toHaveBeenCalled();
      });

      it("checks a lineup-only update against the stored team score", async () => {
        const stored = (homeTeamScore: number | null) => ({
          id: "g1",
          status: "SCHEDULED",
          homeTeamScore,
          participants: [{ id: "p1", playerId: A, ...stats }],
        });
        (GameModel.update as jest.Mock).mockResolvedValue({ id: "g1", status: "SCHEDULED" });

        (GameModel.findById as jest.Mock).mockResolvedValue(stored(1));
        await expect(
          GameService.updateGame("g1", { participants: [{ playerId: A, ...stats, goalsScored: 2 }] } as any, "EDITOR"),
        ).rejects.toMatchObject({ statusCode: 400 });

        (GameModel.findById as jest.Mock).mockResolvedValue(stored(3));
        await expect(
          GameService.updateGame("g1", { participants: [{ playerId: A, ...stats, goalsScored: 2 }] } as any, "EDITOR"),
        ).resolves.toBeDefined();
      });

      it("uses the score in the same request over the stored one", async () => {
        (GameModel.findById as jest.Mock).mockResolvedValue({
          id: "g1", status: "SCHEDULED", homeTeamScore: 0, participants: [{ id: "p1", playerId: A, ...stats }],
        });
        (GameModel.update as jest.Mock).mockResolvedValue({ id: "g1", status: "SCHEDULED" });
        await expect(
          GameService.updateGame("g1", { homeTeamScore: 3, participants: [{ playerId: A, ...stats, goalsScored: 3 }] } as any, "EDITOR"),
        ).resolves.toBeDefined();
      });
    });

    describe("updateGame with participants", () => {
      const existing = (status = "SCHEDULED") => ({
        id: "g1",
        status,
        homeTeamScore: 5,
        participants: [
          { id: "p1", playerId: A, position: "CB", ...stats },
          { id: "p2", playerId: B, position: null, ...stats },
        ],
      });
      const arrange = (status = "SCHEDULED") => {
        (GameModel.findById as jest.Mock)
          .mockResolvedValueOnce(existing(status))
          .mockResolvedValue({ ...existing(status), status });
        (GameModel.update as jest.Mock).mockResolvedValue({ id: "g1", status });
        (prisma.player.findMany as jest.Mock).mockResolvedValue([{ id: C, position: "AMF" }]);
      };
      const written = () => (GameModel.update as jest.Mock).mock.calls[0][1].participants;

      it("creates the new players, deletes the missing ones and updates the kept ones in the same write", async () => {
        arrange();
        await GameService.updateGame(
          "g1",
          { participants: [{ playerId: A, position: "CF", ...stats, goalsScored: 2 }, { playerId: C, ...stats }] } as any,
          "EDITOR",
        );
        expect(GameModel.update).toHaveBeenCalledTimes(1);
        expect(written().deleteMany).toEqual({ id: { in: ["p2"] } });
        expect(written().create).toEqual([
          expect.objectContaining({ playerId: C, position: "AMF", confirmationStatus: "CONFIRMED" }),
        ]);
        expect(written().update).toEqual([
          { where: { id: "p1" }, data: { position: "CF", goalsScored: 2, assists: 0, yellowCards: 0, redCards: 0 } },
        ]);
      });

      it("leaves the stored position alone when the key is omitted and clears it on an explicit null", async () => {
        arrange();
        await GameService.updateGame(
          "g1",
          { participants: [{ playerId: A, ...stats }, { playerId: B, position: null, ...stats }] } as any,
          "EDITOR",
        );
        const updates = written().update;
        expect(updates[0].data).not.toHaveProperty("position");
        expect(updates[1].data.position).toBeNull();
      });

      it("leaves participants untouched when the field is absent and removes everyone for []", async () => {
        arrange();
        await GameService.updateGame("g1", { notes: "x" } as any, "EDITOR");
        expect((GameModel.update as jest.Mock).mock.calls[0][1].participants).toBeUndefined();

        jest.clearAllMocks();
        arrange();
        await GameService.updateGame("g1", { participants: [] } as any, "EDITOR");
        expect(written().deleteMany).toEqual({ id: { in: ["p1", "p2"] } });
        expect(written().create).toBeUndefined();
      });

      it("recalculates player statuses once for a COMPLETED game and invalidates the cache", async () => {
        arrange("COMPLETED");
        await GameService.updateGame("g1", { participants: [{ playerId: A, ...stats }] } as any, "EDITOR");
        expect(recalc).toHaveBeenCalledTimes(1);
        expect(recalc).toHaveBeenCalledWith("game-participants-changed");
      });

      it("does not recalculate for a SCHEDULED game", async () => {
        arrange();
        await GameService.updateGame("g1", { participants: [{ playerId: A, ...stats }] } as any, "EDITOR");
        expect(recalc).not.toHaveBeenCalled();
      });

      it("rejects a lineup above the game's cap before writing", async () => {
        (GameModel.findById as jest.Mock).mockResolvedValue({ ...existing(), maxPlayers: 1 });
        await expect(
          GameService.updateGame("g1", { participants: [{ playerId: A, ...stats }, { playerId: B, ...stats }] } as any, "EDITOR"),
        ).rejects.toMatchObject({ statusCode: 400 });
        expect(GameModel.update).not.toHaveBeenCalled();
      });
    });
  });
});
