import { ParticipationService } from "../../src/services/ParticipationService";
import { prisma } from "../../src/config/database";
import { GameStatus } from "@ministrosfc/shared";
import { PlayerStatusService } from "../../src/services/PlayerStatusService";
import { GameParticipantModel } from "../../src/models/GameParticipant";

// ------------------------------------------------------------------
// shared mock factories
// ------------------------------------------------------------------

function makeGameRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "game-1",
    status: GameStatus.SCHEDULED,
    maxPlayers: 10,
    // minimal fields for the queries inside $transaction
    ...overrides,
  };
}

function makeParticipantRow() {
  return {
    id: "participant-1",
    gameId: "game-1",
    playerId: "player-1",
    confirmationStatus: "CONFIRMED" as const,
    confirmedById: "player-1",
    confirmedAt: new Date(),
    player: {
      id: "player-1",
      firstName: "Carlos",
      lastName: "Gomez",
      jerseyNumber: 10,
      position: "CF",
      playerType: "REGISTERED" as const,
      invitedById: null,
      invitedBy: null,
    },
    confirmedBy: null,
  };
}

// ------------------------------------------------------------------
// prisma mock — inline jest.fn() to avoid TDZ hoisting issues
// ------------------------------------------------------------------

jest.mock("../../src/config/database", () => ({
  prisma: {
    game: { findUnique: jest.fn() },
    gameParticipant: {
      findFirst: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    user: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  },
}));

jest.mock("../../src/services/PlayerStatusService", () => ({
  PlayerStatusService: { recalculateSafely: jest.fn().mockResolvedValue(null) },
}));
jest.mock("../../src/models/GameParticipant");
jest.mock("../../src/models/Player");

// Aliases resolved after jest.mock hoisting (prisma is already the mocked version here)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockDb = prisma as any;
const mockPrismaGameFindUnique: jest.Mock = mockDb.game.findUnique;
const mockPrismaGameParticipantFindFirst: jest.Mock =
  mockDb.gameParticipant.findFirst;
const mockPrismaGameParticipantDelete: jest.Mock =
  mockDb.gameParticipant.delete;
const mockPrismaGameParticipantDeleteMany: jest.Mock =
  mockDb.gameParticipant.deleteMany;
const mockPrismaUserFindUnique: jest.Mock = mockDb.user.findUnique;
const mockPrismaTransaction: jest.Mock = mockDb.$transaction;

// ------------------------------------------------------------------
// removeParticipant tests
// ------------------------------------------------------------------

describe("ParticipationService.removeParticipant", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPrismaGameParticipantFindFirst.mockResolvedValue({
      id: "participant-1",
      gameId: "game-1",
      playerId: "player-1",
    });
    mockPrismaGameFindUnique.mockResolvedValue(makeGameRow());
    mockPrismaGameParticipantDelete.mockResolvedValue({});
  });

  it("DT removes from SCHEDULED game → succeeds", async () => {
    await expect(
      ParticipationService.removeParticipant(
        "game-1",
        "participant-1",
        "user-1",
        "DT",
      ),
    ).resolves.toBeUndefined();
    expect(mockPrismaGameParticipantDelete).toHaveBeenCalledWith({
      where: { id: "participant-1" },
    });
  });

  it("DT removes from COMPLETED game → throws 403", async () => {
    mockPrismaGameFindUnique.mockResolvedValue(
      makeGameRow({ status: "COMPLETED" }),
    );
    await expect(
      ParticipationService.removeParticipant(
        "game-1",
        "participant-1",
        "user-1",
        "DT",
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("throws 404 when participant is not found", async () => {
    mockPrismaGameParticipantFindFirst.mockResolvedValue(null);
    await expect(
      ParticipationService.removeParticipant(
        "game-1",
        "missing-id",
        "user-1",
        "ADMIN",
      ),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws 404 when game is not found", async () => {
    mockPrismaGameFindUnique.mockResolvedValue(null);
    await expect(
      ParticipationService.removeParticipant(
        "game-1",
        "participant-1",
        "user-1",
        "ADMIN",
      ),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws 403 when EDITOR tries to remove from non-SCHEDULED game", async () => {
    mockPrismaGameFindUnique.mockResolvedValue(
      makeGameRow({ status: "COMPLETED" }),
    );
    await expect(
      ParticipationService.removeParticipant(
        "game-1",
        "participant-1",
        "user-1",
        "EDITOR",
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("successfully deletes participant as ADMIN from any status", async () => {
    mockPrismaGameFindUnique.mockResolvedValue(
      makeGameRow({ status: "COMPLETED" }),
    );
    await expect(
      ParticipationService.removeParticipant(
        "game-1",
        "participant-1",
        "user-1",
        "ADMIN",
      ),
    ).resolves.toBeUndefined();
    expect(mockPrismaGameParticipantDelete).toHaveBeenCalledWith({
      where: { id: "participant-1" },
    });
  });

  it("EDITOR can remove from SCHEDULED game", async () => {
    await expect(
      ParticipationService.removeParticipant(
        "game-1",
        "participant-1",
        "user-1",
        "EDITOR",
      ),
    ).resolves.toBeUndefined();
  });
});

// ------------------------------------------------------------------
// selfUnregister tests
// ------------------------------------------------------------------

describe("ParticipationService player status triggers (spec 025)", () => {
  const recalc = PlayerStatusService.recalculateSafely as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrismaGameParticipantFindFirst.mockResolvedValue({
      id: "participant-1",
      gameId: "game-1",
      playerId: "player-1",
    });
    mockPrismaGameParticipantDelete.mockResolvedValue({});
    (GameParticipantModel.findParticipant as jest.Mock).mockResolvedValue({
      id: "participant-1",
    });
    (GameParticipantModel.updateStatus as jest.Mock).mockResolvedValue({
      id: "participant-1",
    });
  });

  it("removeParticipant recalculates when an admin removes from a COMPLETED game", async () => {
    mockPrismaGameFindUnique.mockResolvedValue(makeGameRow({ status: "COMPLETED" }));
    await ParticipationService.removeParticipant("game-1", "participant-1", "user-1", "ADMIN");
    expect(recalc).toHaveBeenCalledWith("game-participants-changed");
  });

  it("removeParticipant does not recalculate for a SCHEDULED game", async () => {
    mockPrismaGameFindUnique.mockResolvedValue(makeGameRow());
    await ParticipationService.removeParticipant("game-1", "participant-1", "user-1", "ADMIN");
    expect(recalc).not.toHaveBeenCalled();
  });

  it("adminModifyParticipant recalculates when the game is COMPLETED", async () => {
    mockPrismaGameFindUnique.mockResolvedValue(makeGameRow({ status: "COMPLETED" }));
    await ParticipationService.adminModifyParticipant("game-1", "player-1", "DECLINED" as any);
    expect(recalc).toHaveBeenCalledWith("game-participants-changed");
  });

  it("adminModifyParticipant does not recalculate for a SCHEDULED game", async () => {
    mockPrismaGameFindUnique.mockResolvedValue(makeGameRow());
    await ParticipationService.adminModifyParticipant("game-1", "player-1", "DECLINED" as any);
    expect(recalc).not.toHaveBeenCalled();
  });
});

describe("ParticipationService.selfUnregister", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPrismaGameFindUnique.mockResolvedValue(makeGameRow());
    mockPrismaUserFindUnique.mockResolvedValue({ playerId: "player-1" });
    mockPrismaGameParticipantDeleteMany.mockResolvedValue({ count: 1 });
  });

  it("SCHEDULED game + linked playerId → deleteMany called", async () => {
    await expect(
      ParticipationService.selfUnregister("game-1", "user-1"),
    ).resolves.toBeUndefined();
    expect(mockPrismaGameParticipantDeleteMany).toHaveBeenCalledWith({
      where: { gameId: "game-1", playerId: "player-1" },
    });
  });

  it("game not SCHEDULED → throws 422", async () => {
    mockPrismaGameFindUnique.mockResolvedValue(
      makeGameRow({ status: "COMPLETED" }),
    );
    await expect(
      ParticipationService.selfUnregister("game-1", "user-1"),
    ).rejects.toMatchObject({ statusCode: 422 });
  });

  it("user has no linked playerId → throws 422", async () => {
    mockPrismaUserFindUnique.mockResolvedValue({ playerId: null });
    await expect(
      ParticipationService.selfUnregister("game-1", "user-1"),
    ).rejects.toMatchObject({ statusCode: 422 });
  });

  it("deleteMany finds no records → resolves (idempotent)", async () => {
    mockPrismaGameParticipantDeleteMany.mockResolvedValue({ count: 0 });
    await expect(
      ParticipationService.selfUnregister("game-1", "user-1"),
    ).resolves.toBeUndefined();
  });
});

// ------------------------------------------------------------------
// signupParticipant tests
// ------------------------------------------------------------------

describe("ParticipationService.signupParticipant", () => {
  const participantRow = makeParticipantRow();

  beforeEach(() => {
    jest.clearAllMocks();
    // $transaction executes its callback with a mock tx
    mockPrismaTransaction.mockImplementation(async (cb: any) => {
      const tx = {
        game: {
          findUnique: jest.fn().mockResolvedValue(makeGameRow()),
        },
        user: {
          findUnique: jest.fn().mockResolvedValue({ playerId: "player-1" }),
        },
        gameParticipant: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue(participantRow),
          findUnique: jest.fn().mockResolvedValue(participantRow),
          count: jest.fn().mockResolvedValue(1),
        },
        player: {
          findUnique: jest.fn().mockResolvedValue({
            id: "player-1",
            firstName: "Carlos",
            lastName: "Gomez",
          }),
        },
      };
      return cb(tx);
    });
    mockPrismaUserFindUnique.mockResolvedValue({ playerId: "player-1" });
  });

  it("throws 404 when requesting user has no linked player", async () => {
    mockPrismaUserFindUnique.mockResolvedValue({ playerId: null });
    await expect(
      ParticipationService.signupParticipant("game-1", "user-no-player", {
        mode: "self",
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws when game is not found inside transaction", async () => {
    mockPrismaTransaction.mockImplementation(async (cb: any) => {
      const tx = {
        game: { findUnique: jest.fn().mockResolvedValue(null) },
        user: {
          findUnique: jest.fn().mockResolvedValue({ playerId: "player-1" }),
        },
        gameParticipant: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn(),
          findUnique: jest.fn(),
          count: jest.fn().mockResolvedValue(0),
        },
        player: { findUnique: jest.fn() },
      };
      return cb(tx);
    });
    await expect(
      ParticipationService.signupParticipant("missing-game", "user-1", {
        mode: "self",
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws 409 when game is full on self signup", async () => {
    mockPrismaTransaction.mockImplementation(async (cb: any) => {
      const tx = {
        game: {
          findUnique: jest
            .fn()
            .mockResolvedValue(makeGameRow({ maxPlayers: 1 })),
        },
        user: {
          findUnique: jest.fn().mockResolvedValue({ playerId: "player-1" }),
        },
        gameParticipant: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn(),
          findUnique: jest.fn(),
          count: jest.fn().mockResolvedValue(1), // count equals maxPlayers
        },
        player: { findUnique: jest.fn() },
      };
      return cb(tx);
    });
    await expect(
      ParticipationService.signupParticipant("game-1", "user-1", {
        mode: "self",
      }),
    ).rejects.toMatchObject({ statusCode: 422 });
  });
});

// ------------------------------------------------------------------
// Feature 026: the appearance position is seeded at signup
// ------------------------------------------------------------------

describe("ParticipationService.signupParticipant position seeding", () => {
  function setup(opts: { playerPosition: string | null; selfMode?: boolean }) {
    const participantRow = {
      ...makeParticipantRow(),
      position: "GK",
    };
    const create = jest.fn().mockResolvedValue(participantRow);
    const update = jest.fn().mockResolvedValue(participantRow);
    mockPrismaTransaction.mockImplementation(async (cb: any) => {
      const tx = {
        game: { findUnique: jest.fn().mockResolvedValue(makeGameRow({ maxPlayers: null })) },
        gameParticipant: {
          // self mode first checks for an existing appearance (none), then reads the created one
          findUnique: opts.selfMode
            ? jest.fn().mockResolvedValueOnce(null).mockResolvedValue(participantRow)
            : jest.fn().mockResolvedValue(participantRow),
          create,
          update,
          count: jest.fn().mockResolvedValue(1),
        },
        player: {
          findUnique: jest.fn().mockResolvedValue({
            id: "target-1",
            position: opts.playerPosition,
            playerType: "REGISTERED",
            status: "ACTIVE",
          }),
          create: jest.fn().mockResolvedValue({ id: "guest-1" }),
        },
      };
      return cb(tx);
    });
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({ playerId: "player-1" });
    return { create, update };
  }

  beforeEach(() => jest.clearAllMocks());

  it("self signup creates the appearance with the player's default position", async () => {
    const { create } = setup({ playerPosition: "CF", selfMode: true });
    await ParticipationService.signupParticipant("game-1", "user-1", { mode: "self" });
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({ playerId: "player-1", position: "CF" }),
    });
  });

  it("self signup stores a null position when the player has no default", async () => {
    const { create } = setup({ playerPosition: null, selfMode: true });
    await ParticipationService.signupParticipant("game-1", "user-1", { mode: "self" });
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({ position: null }),
    });
  });

  it("proxy signup seeds the target player's default position", async () => {
    const { create } = setup({ playerPosition: "CB" });
    await ParticipationService.signupParticipant("game-1", "user-1", {
      mode: "proxy",
      targetPlayerId: "target-1",
    });
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({ playerId: "target-1", position: "CB" }),
    });
  });

  it("guest signup uses the position from the request", async () => {
    const { create } = setup({ playerPosition: null });
    await ParticipationService.signupParticipant("game-1", "user-1", {
      mode: "guest",
      firstName: "Invitado",
      lastName: "Uno",
      position: "GK" as never,
    });
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({ playerId: "guest-1", position: "GK" }),
    });
  });

  it("the roster entry exposes the appearance position next to the player default", async () => {
    setup({ playerPosition: "CF", selfMode: true });
    const { entry } = await ParticipationService.signupParticipant("game-1", "user-1", {
      mode: "self",
    });
    expect(entry.position).toBe("GK");
    expect(entry.player.position).toBe("CF");
  });
});
