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
import {
  ConfirmationStatus as ConfirmationStatusEnum,
  GamesSort,
  OPTION_FILTER_ALL,
} from "@ministrosfc/shared";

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

  /**
   * A player's CONFIRMED participations (spec 039): the most recent `limit`
   * games by game date (ties broken by game id), then ordered by `sort`.
   * `total` counts every confirmed game, not only the returned ones.
   */
  async findConfirmedByPlayer(
    playerId: string,
    query: { limit: number | typeof OPTION_FILTER_ALL; sort: GamesSort },
  ) {
    const where = {
      playerId,
      confirmationStatus: ConfirmationStatusEnum.CONFIRMED as ConfirmationStatus,
    };
    const [newestFirst, total] = await Promise.all([
      prisma.gameParticipant.findMany({
        where,
        include: {
          game: {
            select: {
              id: true,
              slug: true,
              date: true,
              status: true,
              homeTeamScore: true,
              awayTeamScore: true,
              opponentTeam: { select: { name: true } },
            },
          },
        },
        orderBy: [{ game: { date: "desc" } }, { gameId: "desc" }],
        ...(query.limit === OPTION_FILTER_ALL ? {} : { take: Number(query.limit) }),
      }),
      prisma.gameParticipant.count({ where }),
    ]);
    const rows =
      query.sort === GamesSort.OLDEST ? [...newestFirst].reverse() : newestFirst;
    return { rows, total };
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
