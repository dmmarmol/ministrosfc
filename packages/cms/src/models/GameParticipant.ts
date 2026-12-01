/**
 * GameParticipant — links a Player to a Game, tracking participation and per-match stats.
 *
 * REGISTERED players confirm (or decline) before the game.
 * GUEST players are created on the fly and linked here at the time of confirmation.
 *
 * Per-match stats stored here: `goalsScored`, `assists`, `yellowCards`, `redCards`,
 * `minutesPlayed`. These are later aggregated by StatisticsModel.
 *
 * `confirmedById` records which user (ADMIN/EDITOR) registered the participation.
 */
import { prisma } from "../config/database";
import type { ConfirmationStatus, Position } from "@prisma/client";

/** The player's default position, or null when there is none. */
async function resolveDefaultPosition(
  playerId: string,
): Promise<Position | null> {
  const player = await prisma.player.findUnique({
    where: { id: playerId },
    select: { position: true },
  });
  return player?.position ?? null;
}

const GameParticipantModel = {
  async getParticipants(gameId: string) {
    return prisma.gameParticipant.findMany({
      where: { gameId },
      include: {
        player: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            nickname: true,
            jerseyNumber: true,
            position: true,
            photoUrl: true,
            playerType: true,
            invitedById: true,
            invitedBy: {
              select: { id: true, firstName: true, lastName: true },
            },
          },
        },
        confirmedBy: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "asc" },
    });
  },

  async findParticipant(gameId: string, playerId: string) {
    return prisma.gameParticipant.findUnique({
      where: { gameId_playerId: { gameId, playerId } },
    });
  },

  /**
   * Creates an appearance. The position is the explicit one when given,
   * otherwise the player's default position (null when the player has none).
   */
  async createParticipant(data: {
    gameId: string;
    playerId: string;
    confirmationStatus?: ConfirmationStatus;
    confirmedById?: string;
    confirmedAt?: Date;
    position?: Position | null;
  }) {
    const position =
      data.position ?? (await resolveDefaultPosition(data.playerId));
    return prisma.gameParticipant.create({ data: { ...data, position } });
  },

  /** Sets (or clears with null) the position played in one appearance. */
  async updatePosition(participantId: string, position: Position | null) {
    return prisma.gameParticipant.update({
      where: { id: participantId },
      data: { position },
    });
  },

  async updateStatus(
    gameId: string,
    playerId: string,
    status: ConfirmationStatus,
  ) {
    return prisma.gameParticipant.update({
      where: { gameId_playerId: { gameId, playerId } },
      data: {
        confirmationStatus: status,
        confirmedAt: status === "CONFIRMED" ? new Date() : null,
      },
    });
  },

  async delete(gameId: string, playerId: string) {
    return prisma.gameParticipant.delete({
      where: { gameId_playerId: { gameId, playerId } },
    });
  },

  async createGuestPlayer(name: string, invitedById: string) {
    // Split the display name — guest names are "Amigo de FirstName LastName"
    const firstName = name;
    const lastName = "";
    return prisma.player.create({
      data: {
        firstName,
        lastName,
        playerType: "GUEST",
        status: "ACTIVE",
        statusMode: "MANUAL",
        invitedById,
      },
    });
  },
};

export { GameParticipantModel, resolveDefaultPosition };
