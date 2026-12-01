import { GameParticipantModel } from "../../src/models/GameParticipant";
import { prisma } from "../../src/config/database";

jest.mock("../../src/config/database", () => ({
  prisma: {
    player: { findUnique: jest.fn() },
    gameParticipant: { create: jest.fn(), update: jest.fn(), findMany: jest.fn() },
  },
}));

const playerFindUnique = prisma.player.findUnique as jest.Mock;
const participantCreate = prisma.gameParticipant.create as jest.Mock;
const participantUpdate = prisma.gameParticipant.update as jest.Mock;

describe("GameParticipantModel.createParticipant position seeding", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    participantCreate.mockResolvedValue({ id: "gp-1" });
  });

  it("copies the player's default position when none is given", async () => {
    playerFindUnique.mockResolvedValue({ position: "CF" });
    await GameParticipantModel.createParticipant({ gameId: "g1", playerId: "p1" });
    expect(participantCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ gameId: "g1", playerId: "p1", position: "CF" }),
    });
  });

  it("uses an explicit position over the default", async () => {
    playerFindUnique.mockResolvedValue({ position: "CF" });
    await GameParticipantModel.createParticipant({
      gameId: "g1",
      playerId: "p1",
      position: "GK" as never,
    });
    expect(participantCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ position: "GK" }),
    });
  });

  it("falls back to the default when the explicit position is null", async () => {
    playerFindUnique.mockResolvedValue({ position: "CB" });
    await GameParticipantModel.createParticipant({
      gameId: "g1",
      playerId: "p1",
      position: null,
    });
    expect(participantCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ position: "CB" }),
    });
  });

  it("stores null when the player has no default position", async () => {
    playerFindUnique.mockResolvedValue({ position: null });
    await GameParticipantModel.createParticipant({ gameId: "g1", playerId: "p1" });
    expect(participantCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ position: null }),
    });
  });

  it("stores null when the player cannot be found", async () => {
    playerFindUnique.mockResolvedValue(null);
    await GameParticipantModel.createParticipant({ gameId: "g1", playerId: "p1" });
    expect(participantCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ position: null }),
    });
  });
});

describe("GameParticipantModel.updatePosition", () => {
  it("updates only the position of the appearance", async () => {
    participantUpdate.mockResolvedValue({ id: "gp-1", position: "GK" });
    await GameParticipantModel.updatePosition("gp-1", "GK" as never);
    expect(participantUpdate).toHaveBeenCalledWith({
      where: { id: "gp-1" },
      data: { position: "GK" },
    });
  });

  it("accepts null to clear the position", async () => {
    participantUpdate.mockResolvedValue({ id: "gp-1", position: null });
    await GameParticipantModel.updatePosition("gp-1", null);
    expect(participantUpdate).toHaveBeenCalledWith({
      where: { id: "gp-1" },
      data: { position: null },
    });
  });
});
