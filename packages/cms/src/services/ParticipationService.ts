import { prisma } from "../config/database";
import { GameParticipantModel } from "../models/GameParticipant";
import { PlayerModel } from "../models/Player";
import { PlayerStatusService } from "./PlayerStatusService";
import { createError } from "../middleware/error-handler";
import { ErrorCode } from "../utils/error-codes";
import { type ConfirmationStatus, type Role, GameStatus } from "@prisma/client";
import {
  type SignupRequestDTO,
  type RosterEntry,
  type GameSignupPageDTO,
  type CurrentPlayerStatus,
  PlayerType,
  PlayerStatus,
} from "@ministrosfc/shared";

interface ConfirmDTO {
  friends?: { name: string }[];
}

/** Build a normalized RosterEntry from a raw GameParticipant include row. */
function toRosterEntry(p: any): RosterEntry {
  const invitedByName = p.player?.invitedBy
    ? `${p.player.invitedBy.firstName} ${p.player.invitedBy.lastName}`.trim()
    : null;
  const confirmedByName = p.confirmedBy
    ? `${p.confirmedBy.firstName} ${p.confirmedBy.lastName}`.trim()
    : null;

  return {
    participantId: p.id,
    confirmationStatus: p.confirmationStatus,
    confirmedById: p.confirmedById ?? null,
    confirmedByName,
    confirmedAt: p.confirmedAt ? (p.confirmedAt as Date).toISOString() : null,
    position: p.position ?? null,
    player: {
      id: p.player?.id ?? "",
      firstName: p.player?.firstName ?? "",
      lastName: p.player?.lastName ?? null,
      jerseyNumber: p.player?.jerseyNumber ?? null,
      position: p.player?.position ?? null,
      playerType: p.player?.playerType ?? PlayerType.REGISTERED,
      invitedById: p.player?.invitedById ?? null,
      invitedByName,
    },
  };
}

const ParticipationService = {
  async getParticipants(gameId: string) {
    const game = await prisma.game.findUnique({
      where: { id: gameId },
      select: { id: true },
    });
    if (!game)
      throw createError("No se encontró el partido.", 404, ErrorCode.GAME_NOT_FOUND);
    return GameParticipantModel.getParticipants(gameId);
  },

  async confirmParticipation(gameId: string, userId: string, dto: ConfirmDTO) {
    const game = await prisma.game.findUnique({
      where: { id: gameId },
      select: { id: true, status: true, date: true },
    });
    if (!game)
      throw createError("No se encontró el partido.", 404, ErrorCode.GAME_NOT_FOUND);

    // Cannot confirm for past or completed games
    if (
      game.status === GameStatus.COMPLETED ||
      game.status === GameStatus.CANCELLED
    ) {
      throw createError(
        "No se pueden agregar participantes a partidos finalizados o cancelados.",
        400,
        ErrorCode.VALIDATION_ERROR,
      );
    }
    if (new Date(game.date) < new Date()) {
      throw createError(
        "No se pueden agregar participantes a partidos que ya se jugaron.",
        400,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    // Resolve the player linked to this user
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { playerId: true },
    });
    const playerId = user?.playerId;
    if (!playerId)
      throw createError("No se encontró el jugador.", 404, ErrorCode.PLAYER_NOT_FOUND);

    const player = await PlayerModel.findById(playerId);
    if (!player)
      throw createError("No se encontró el jugador.", 404, ErrorCode.PLAYER_NOT_FOUND);

    // Upsert player's own participation
    const existing = await GameParticipantModel.findParticipant(
      gameId,
      playerId,
    );
    if (!existing) {
      await GameParticipantModel.createParticipant({
        gameId,
        playerId,
        confirmationStatus: "CONFIRMED",
        confirmedById: playerId,
        confirmedAt: new Date(),
      });
    } else {
      await GameParticipantModel.updateStatus(gameId, playerId, "CONFIRMED");
    }

    // Create guest players for each friend
    const guestParticipants: {
      firstName: string;
      lastName: string;
      id: string;
    }[] = [];
    if (dto.friends && dto.friends.length > 0) {
      for (const _friend of dto.friends) {
        const guestName = `Amigo de ${player.firstName} ${player.lastName}`;
        const guestPlayer = await GameParticipantModel.createGuestPlayer(
          guestName,
          playerId,
        );
        await GameParticipantModel.createParticipant({
          gameId,
          playerId: guestPlayer.id,
          confirmationStatus: "CONFIRMED",
          confirmedById: playerId,
          confirmedAt: new Date(),
        });
        guestParticipants.push({
          firstName: guestPlayer.firstName,
          lastName: guestPlayer.lastName,
          id: guestPlayer.id,
        });
      }
    }

    return { confirmed: true, guestPlayers: guestParticipants };
  },

  async updateParticipationStatus(
    gameId: string,
    playerId: string,
    status: ConfirmationStatus,
    _requestingPlayerId: string,
  ) {
    const game = await prisma.game.findUnique({
      where: { id: gameId },
      select: { status: true },
    });
    if (!game)
      throw createError("No se encontró el partido.", 404, ErrorCode.GAME_NOT_FOUND);
    if (game.status === GameStatus.COMPLETED) {
      throw createError(
        "No se pueden modificar los participantes de partidos finalizados.",
        400,
        ErrorCode.VALIDATION_ERROR,
      );
    }

    const existing = await GameParticipantModel.findParticipant(
      gameId,
      playerId,
    );
    if (!existing)
      throw createError("No se encontró el participante.", 404, ErrorCode.NOT_FOUND);

    return GameParticipantModel.updateStatus(gameId, playerId, status);
  },

  async adminModifyParticipant(
    gameId: string,
    playerId: string,
    status: ConfirmationStatus,
  ) {
    const existing = await GameParticipantModel.findParticipant(
      gameId,
      playerId,
    );
    if (!existing)
      throw createError("No se encontró el participante.", 404, ErrorCode.NOT_FOUND);
    const updated = await GameParticipantModel.updateStatus(
      gameId,
      playerId,
      status,
    );

    // Spec 025: attendance of a COMPLETED game changed
    const game = await prisma.game.findUnique({
      where: { id: gameId },
      select: { status: true },
    });
    if (game?.status === GameStatus.COMPLETED) {
      await PlayerStatusService.recalculateSafely("game-participants-changed");
    }
    return updated;
  },

  /** T018: Return signup page DTO (authenticated view, full guest lastName) */
  async getSignupPage(
    gameId: string,
    userId: string,
    role: Role,
  ): Promise<GameSignupPageDTO> {
    const game = await prisma.game.findUnique({
      where: { id: gameId },
      include: {
        opponentTeam: { select: { id: true, name: true } },
        playground: { select: { id: true, name: true, address: true } },
        participants: {
          where: { confirmationStatus: "CONFIRMED" },
          include: {
            player: {
              include: {
                invitedBy: {
                  select: { id: true, firstName: true, lastName: true },
                },
              },
            },
            confirmedBy: {
              select: { id: true, firstName: true, lastName: true },
            },
          },
          orderBy: { confirmedAt: "asc" },
        },
      },
    });

    if (!game)
      throw createError("No se encontró el partido.", 404, ErrorCode.GAME_NOT_FOUND);

    const confirmedCount = game.participants.length;
    const isFull = game.maxPlayers != null && confirmedCount >= game.maxPlayers;

    let currentPlayerId: string | null = null;
    let currentPlayerStatus: CurrentPlayerStatus;

    if (role !== "PLAYER") {
      currentPlayerStatus = "not_player_role";
    } else {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { playerId: true },
      });
      currentPlayerId = user?.playerId ?? null;

      if (!currentPlayerId) {
        currentPlayerStatus = "no_player_linked";
      } else {
        const isSignedUp = game.participants.some(
          (p) => p.playerId === currentPlayerId,
        );
        currentPlayerStatus = isSignedUp ? "signed_up" : "not_signed_up";
      }
    }

    const roster: RosterEntry[] = game.participants.map(toRosterEntry);

    return {
      game: {
        id: game.id,
        slug: game.slug,
        date: game.date.toISOString(),
        location: game.location,
        status: game.status,
        maxPlayers: game.maxPlayers,
        lineup: game.lineup,
        opponentTeam: game.opponentTeam,
        playground: game.playground ?? null,
      },
      roster,
      confirmedCount,
      isFull,
      currentPlayerStatus,
      currentPlayerId,
    };
  },

  /** T019: Trimodal signup (self / guest / proxy) */
  async signupParticipant(
    gameId: string,
    requestingUserId: string,
    dto: SignupRequestDTO,
  ): Promise<{ entry: RosterEntry; confirmedCount: number; isFull: boolean }> {
    const user = await prisma.user.findUnique({
      where: { id: requestingUserId },
      select: { playerId: true },
    });
    const requestingPlayerId = user?.playerId;
    if (!requestingPlayerId)
      throw createError(
        "Esta cuenta no tiene un jugador asociado.",
        404,
        ErrorCode.PLAYER_NOT_FOUND,
      );

    const result = await prisma.$transaction(async (tx) => {
      // (1) Verify game status
      const game = await tx.game.findUnique({
        where: { id: gameId },
        select: { id: true, status: true, maxPlayers: true },
      });
      if (!game)
        throw createError(        "No se encontró el partido.", 404, ErrorCode.GAME_NOT_FOUND);
      if (game.status !== GameStatus.SCHEDULED)
        throw createError(
          "El partido no está abierto para inscripciones.",
          422,
          ErrorCode.GAME_NOT_SCHEDULED,
        );

      // (2) Capacity check
      if (game.maxPlayers != null) {
        const confirmedCount = await tx.gameParticipant.count({
          where: { gameId, confirmationStatus: "CONFIRMED" },
        });
        if (confirmedCount >= game.maxPlayers)
          throw createError(
            "El partido alcanzó su capacidad máxima.",
            422,
            ErrorCode.GAME_CAPACITY_EXCEEDED,
          );
      }

      let newParticipantId: string;

      if (dto.mode === "self") {
        const existing = await tx.gameParticipant.findUnique({
          where: { gameId_playerId: { gameId, playerId: requestingPlayerId } },
        });
        if (existing) {
          await tx.gameParticipant.update({
            where: { id: existing.id },
            data: {
              confirmationStatus: "CONFIRMED",
              confirmedById: requestingPlayerId,
              confirmedAt: new Date(),
            },
          });
          newParticipantId = existing.id;
        } else {
          const ownPlayer = await tx.player.findUnique({
            where: { id: requestingPlayerId },
            select: { position: true },
          });
          const created = await tx.gameParticipant.create({
            data: {
              gameId,
              playerId: requestingPlayerId,
              position: ownPlayer?.position ?? null,
              confirmationStatus: "CONFIRMED",
              confirmedById: requestingPlayerId,
              confirmedAt: new Date(),
            },
          });
          newParticipantId = created.id;
        }
      } else if (dto.mode === "guest") {
        const guestPlayer = await tx.player.create({
          data: {
            firstName: dto.firstName,
            lastName: dto.lastName,
            playerType: "GUEST",
            status: "ACTIVE",
            statusMode: "MANUAL",
            invitedById: requestingPlayerId,
            position: (dto.position as any) ?? null,
          },
        });
        const created = await tx.gameParticipant.create({
          data: {
            gameId,
            playerId: guestPlayer.id,
            position: (dto.position as any) ?? null,
            confirmationStatus: "CONFIRMED",
            confirmedById: requestingPlayerId,
            confirmedAt: new Date(),
          },
        });
        newParticipantId = created.id;
      } else {
        // proxy mode
        const targetPlayer = await tx.player.findUnique({
          where: { id: dto.targetPlayerId },
          select: { id: true, playerType: true, status: true, position: true },
        });
        if (
          !targetPlayer ||
          targetPlayer.playerType !== PlayerType.REGISTERED ||
          targetPlayer.status !== PlayerStatus.ACTIVE
        )
          throw createError(
            "No se encontró al jugador indicado o no cumple los requisitos.",
            404,
            ErrorCode.PLAYER_NOT_FOUND,
          );

        const created = await tx.gameParticipant.create({
          data: {
            gameId,
            playerId: dto.targetPlayerId,
            position: targetPlayer.position ?? null,
            confirmationStatus: "CONFIRMED",
            confirmedById: requestingPlayerId,
            confirmedAt: new Date(),
          },
        });
        newParticipantId = created.id;
      }

      const newParticipant = await tx.gameParticipant.findUnique({
        where: { id: newParticipantId },
        include: {
          player: {
            include: {
              invitedBy: {
                select: { id: true, firstName: true, lastName: true },
              },
            },
          },
          confirmedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      });

      const newConfirmedCount = await tx.gameParticipant.count({
        where: { gameId, confirmationStatus: "CONFIRMED" },
      });

      return { newParticipant, newConfirmedCount, game };
    });

    const entry = toRosterEntry(result.newParticipant);
    const isFull =
      result.game.maxPlayers != null &&
      result.newConfirmedCount >= result.game.maxPlayers;

    return { entry, confirmedCount: result.newConfirmedCount, isFull };
  },

  /** T021: Remove a participant with access guards (FR-013b) */
  async removeParticipant(
    gameId: string,
    participantId: string,
    _requestingUserId: string,
    role: Role,
  ): Promise<void> {
    const participant = await prisma.gameParticipant.findFirst({
      where: { id: participantId, gameId },
    });
    if (!participant)
      throw createError("No se encontró el participante.", 404, ErrorCode.NOT_FOUND);

    const game = await prisma.game.findUnique({
      where: { id: gameId },
      select: { status: true },
    });
    if (!game)
      throw createError("No se encontró el partido.", 404, ErrorCode.GAME_NOT_FOUND);

    // T066: DT has same permission as EDITOR — SCHEDULED games only
    if (
      (role === "EDITOR" || role === "DT") &&
      game.status !== GameStatus.SCHEDULED
    ) {
      throw createError(
        "Los editores y DT solo pueden quitar participantes de partidos programados.",
        403,
        ErrorCode.FORBIDDEN,
      );
    }

    await prisma.gameParticipant.delete({ where: { id: participantId } });

    // Spec 025: attendance of a COMPLETED game changed
    if (game.status === GameStatus.COMPLETED) {
      await PlayerStatusService.recalculateSafely("game-participants-changed");
    }
  },

  /** T065: Player self-unregisters from a SCHEDULED game (idempotent) */
  async selfUnregister(
    gameId: string,
    requestingUserId: string,
  ): Promise<void> {
    const game = await prisma.game.findUnique({
      where: { id: gameId },
      select: { status: true },
    });
    if (!game)
      throw createError("No se encontró el partido.", 404, ErrorCode.GAME_NOT_FOUND);
    if (game.status !== GameStatus.SCHEDULED)
      throw createError(
        "El partido no está abierto para cancelar la inscripción.",
        422,
        ErrorCode.GAME_NOT_SCHEDULED,
      );

    const user = await prisma.user.findUnique({
      where: { id: requestingUserId },
      select: { playerId: true },
    });
    if (!user?.playerId)
      throw createError(
        "Esta cuenta no tiene un jugador asociado.",
        422,
        ErrorCode.PLAYER_NOT_FOUND,
      );

    await prisma.gameParticipant.deleteMany({
      where: { gameId, playerId: user.playerId },
    });
  },
};

export { ParticipationService };
