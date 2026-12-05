import { PlayerModel, type PlayerFilters } from "../models/Player";
import {
  uploadPlayerPhoto,
  deletePlayerPhoto,
  type UploadedFile,
} from "../utils/object-storage";
import { createError } from "../middleware/error-handler";
import { ErrorCode } from "../utils/error-codes";
import {
  PlayerType,
  PlayerStatus,
  PlayerStatusMode,
  GameStatus,
  ConfirmationStatus,
  type Prisma,
  type Role,
} from "@prisma/client";
import { prisma } from "../config/database";
import { PlayerStatusService } from "./PlayerStatusService";
import { StatisticsService } from "./StatisticsService";
import type { PlayerStatusChange } from "../types/players";
import { getRedisClient, redisKeys } from "../config/redis";
import { logger } from "../utils/logger";
import {
  Player,
  PlayerCreateDTO,
  OPTION_FILTER_ALL,
  type PlayerGameRow,
  type PlayerGamesResponse,
  type PlayerGameUpdate,
} from "@ministrosfc/shared";
import { GameParticipantModel } from "../models/GameParticipant";
import type { PlayerGamesQueryInput } from "../types/players";
import { assertParticipantsEditable, assertValidLineup } from "./lineupRules";

const CACHE_TTL_SECONDS = 600; // 10 minutes
const PLAYER_LIST_CACHE_VERSION = "v5"; // v5: adds currentPosition

export const PlayerService = {
  async createPlayer(
    dto: {
      firstName: string;
      lastName: string;
      nickname?: string;
      playerType?: PlayerType;
      status?: PlayerStatus;
      statusMode?: PlayerStatusMode;
      position?: string;
      jerseyNumber?: number;
      dateOfBirth?: string;
      height?: number;
      dominantFoot?: string;
      nationalId?: string;
      invitedById?: string;
      contact?: {
        phone?: string;
        whatsapp?: string;
        emergencyContact?: string;
      };
      extend?: ("invitedById" | "invitedByName")[];
    },
    photoFile?: UploadedFile,
  ) {
    const playerType = dto.playerType ?? PlayerType.REGISTERED;
    // Guests are outside the automatic status rule: always pinned (spec 025)
    const statusMode =
      playerType === PlayerType.GUEST
        ? PlayerStatusMode.MANUAL
        : (dto.statusMode ?? PlayerStatusMode.AUTO);

    // Validate jersey uniqueness for REGISTERED players
    if (playerType === PlayerType.REGISTERED && dto.jerseyNumber != null) {
      const taken = await PlayerModel.isJerseyNumberTaken(dto.jerseyNumber);
      if (taken) {
        throw createError(
          `El número de camiseta ${dto.jerseyNumber} ya está asignado a un jugador registrado y activo.`,
          409,
          ErrorCode.DUPLICATE_JERSEY_NUMBER,
        );
      }
    }

    let photoUrl: string | undefined;
    const tempId = crypto.randomUUID();

    if (photoFile) {
      photoUrl = await uploadPlayerPhoto(photoFile, tempId);
    }

    const player = await PlayerModel.create({
      firstName: dto.firstName,
      lastName: dto.lastName,
      nickname: dto.nickname,
      playerType,
      // AUTO players start ACTIVE as a placeholder until the next recalculation
      status:
        statusMode === PlayerStatusMode.MANUAL
          ? (dto.status ?? PlayerStatus.ACTIVE)
          : PlayerStatus.ACTIVE,
      statusMode,
      position: dto.position as never,
      jerseyNumber: dto.jerseyNumber,
      dateOfBirth: dto.dateOfBirth,
      height: dto.height,
      dominantFoot: dto.dominantFoot as never,
      nationalId: dto.nationalId,
      photoUrl,
      ...(dto.invitedById
        ? { invitedBy: { connect: { id: dto.invitedById } } }
        : {}),
      ...(dto.contact
        ? {
            contactInfo: {
              create: {
                phone: dto.contact.phone,
                whatsapp: dto.contact.whatsapp,
                emergencyContact: dto.contact.emergencyContact,
              },
            },
          }
        : {}),
    });

    // If photo was uploaded with temp id, update with real player id
    if (photoFile && photoUrl) {
      const realPhotoUrl = await uploadPlayerPhoto(photoFile, player.id);
      await PlayerModel.update(player.id, { photoUrl: realPhotoUrl });
      // Best-effort delete old temp photo
      deletePlayerPhoto(photoUrl).catch(() => {});
      player.photoUrl = realPhotoUrl;
    }

    await PlayerService.invalidateCache();
    return player;
  },

  async updatePlayer(
    id: string,
    dto: Partial<PlayerCreateDTO> & {
      status?: PlayerStatus;
      statusMode?: PlayerStatusMode;
    },
    photoFile?: UploadedFile,
    options: { games?: PlayerGameUpdate[]; role?: Role } = {},
  ) {
    const existing = await PlayerModel.findById(id);
    if (!existing) {
      throw createError("No se encontró el jugador.", 404, ErrorCode.PLAYER_NOT_FOUND);
    }

    // Spec 039: validate every game change before the first write (photo included).
    const games = options.games?.length ? options.games : undefined;
    const plannedGames = games
      ? await PlayerService.planGameChanges(
          id,
          existing.position ?? null,
          games,
          options.role ?? "ADMIN",
        )
      : undefined;

    // Validate jersey uniqueness if changing jersey number
    if (
      dto.jerseyNumber != null &&
      dto.jerseyNumber !== existing.jerseyNumber
    ) {
      if (
        existing.playerType === PlayerType.REGISTERED &&
        existing.status === PlayerStatus.ACTIVE
      ) {
        const taken = await PlayerModel.isJerseyNumberTaken(
          dto.jerseyNumber,
          id,
        );
        if (taken) {
          throw createError(
            `El número de camiseta ${dto.jerseyNumber} ya está asignado a un jugador registrado y activo.`,
            409,
            ErrorCode.DUPLICATE_JERSEY_NUMBER,
          );
        }
      }
    }

    let photoUrl: string | undefined;
    if (photoFile) {
      photoUrl = await uploadPlayerPhoto(photoFile, id);
      // Delete old photo if exists
      if (existing.photoUrl) {
        deletePlayerPhoto(existing.photoUrl).catch(() => {});
      }
    }

    const playerData: Prisma.PlayerUpdateInput = {
      ...(dto.firstName ? { firstName: dto.firstName } : {}),
      ...(dto.lastName ? { lastName: dto.lastName } : {}),
      ...(dto.nickname !== undefined ? { nickname: dto.nickname } : {}),
      ...(dto.position ? { position: dto.position as never } : {}),
      ...(dto.jerseyNumber !== undefined
        ? { jerseyNumber: dto.jerseyNumber }
        : {}),
      ...(dto.dateOfBirth !== undefined
        ? { dateOfBirth: dto.dateOfBirth }
        : {}),
      ...(dto.invitedById ? { invitedById: dto.invitedById as never } : {}),
      ...(dto.height !== undefined ? { height: dto.height } : {}),
      ...(dto.dominantFoot ? { dominantFoot: dto.dominantFoot as never } : {}),
      ...(dto.nationalId !== undefined ? { nationalId: dto.nationalId } : {}),
      ...(photoUrl ? { photoUrl } : {}),
      ...(dto.contact
        ? {
            contactInfo: {
              upsert: {
                create: dto.contact,
                update: dto.contact,
              },
            },
          }
        : {}),
    };

    let updated;
    if (plannedGames) {
      try {
        updated = await prisma.$transaction(async (tx) => {
          const player = await tx.player.update({
            where: { id },
            data: playerData,
            include: { contactInfo: true },
          });
          for (const change of plannedGames.changes) {
            await tx.gameParticipant.update({
              where: { id: change.participantId },
              data: change.data,
            });
          }
          return player;
        });
      } catch (err) {
        // The new photo is orphaned when nothing was stored: remove it.
        if (photoUrl) deletePlayerPhoto(photoUrl).catch(() => {});
        throw err;
      }
      await PlayerService.afterGameChanges(
        id,
        plannedGames.completedChanged,
        plannedGames.tournamentIds,
      );
    } else {
      updated = await PlayerModel.update(id, playerData);
    }

    if (dto.statusMode) {
      // Prisma and shared enums share the same string values
      return PlayerService.setStatusSelection(id, {
        statusMode: dto.statusMode as PlayerStatusChange["statusMode"],
        status: dto.status as PlayerStatusChange["status"],
      });
    }

    await PlayerService.invalidateCache();
    return updated;
  },

  /**
   * Checks every game change against the stored games and returns the writes
   * to run. Nothing is written here: 404 when the player has no confirmed
   * participation, 403 when the role may not touch the game's status, 400 when
   * the game's lineup rules (goals vs team score) break.
   */
  async planGameChanges(
    playerId: string,
    defaultPosition: string | null,
    games: PlayerGameUpdate[],
    role: string,
  ) {
    const gameIds = games.map((g) => g.gameId);
    const attended = await prisma.gameParticipant.findMany({
      where: {
        playerId,
        gameId: { in: gameIds },
        confirmationStatus: ConfirmationStatus.CONFIRMED,
      },
      include: {
        game: {
          select: {
            id: true,
            status: true,
            tournamentId: true,
            homeTeamScore: true,
            participants: {
              select: { id: true, playerId: true, goalsScored: true },
            },
          },
        },
      },
    });
    const byGame = new Map(attended.map((row) => [row.gameId, row]));

    const changes: { participantId: string; data: Prisma.GameParticipantUpdateInput }[] = [];
    let completedChanged = false;
    const tournamentIds = new Set<string>();
    for (const change of games) {
      const row = byGame.get(change.gameId);
      if (!row) {
        throw createError(
          "El jugador no tiene una participación confirmada en uno de los partidos.",
          404,
          ErrorCode.GAME_NOT_FOUND,
        );
      }
      assertParticipantsEditable(row.game.status, role);

      // Only the goals matter here; the id keeps rows without a player distinct.
      const merged = row.game.participants.map((p) => ({
        playerId: p.playerId ?? p.id,
        goalsScored:
          p.id === row.id ? (change.goalsScored ?? p.goalsScored ?? 0) : (p.goalsScored ?? 0),
      }));
      assertValidLineup(merged, null, row.game.homeTeamScore, { goals: true });

      const data: Prisma.GameParticipantUpdateInput = {};
      if (change.position !== undefined) {
        data.position = (change.position ?? defaultPosition) as never;
      }
      if (change.goalsScored !== undefined) data.goalsScored = change.goalsScored;
      if (change.assists !== undefined) data.assists = change.assists;
      if (change.yellowCards !== undefined) data.yellowCards = change.yellowCards;
      if (change.redCards !== undefined) data.redCards = change.redCards;
      changes.push({ participantId: row.id, data });
      if (row.game.status === GameStatus.COMPLETED) completedChanged = true;
      if (row.game.tournamentId) tournamentIds.add(row.game.tournamentId);
    }
    return { changes, completedChanged, tournamentIds: [...tournamentIds] };
  },

  /**
   * Same side effects as a game edit: statuses (COMPLETED games) and caches,
   * including the cached statistics of the player and of the games' tournaments.
   */
  async afterGameChanges(
    playerId: string,
    completedChanged: boolean,
    tournamentIds: string[] = [],
  ) {
    if (completedChanged) {
      await PlayerStatusService.recalculateSafely("game-participants-changed");
    }
    await StatisticsService.invalidateCacheFor(playerId);
    for (const tournamentId of tournamentIds) {
      await StatisticsService.invalidateCacheFor(undefined, tournamentId);
    }
    const redis = getRedisClient();
    try {
      const keys = await redis.keys("cache:games:*");
      if (keys.length > 0) await redis.del(...keys);
    } catch (err) {
      logger.warn({ err }, "Game cache invalidation failed");
    }
    await PlayerService.invalidateCache();
  },

  /**
   * Admin status dropdown (spec 025). MANUAL pins `status`; AUTO hands it to the
   * calculation and recomputes right away. Mode, status and recalculation commit
   * together, so a failed recalculation leaves the mode unchanged.
   */
  async setStatusSelection(id: string, change: PlayerStatusChange) {
    const existing = await PlayerModel.findById(id);
    if (!existing) {
      throw createError("No se encontró el jugador.", 404, ErrorCode.PLAYER_NOT_FOUND);
    }
    if (
      change.statusMode === PlayerStatusMode.AUTO &&
      existing.playerType === PlayerType.GUEST
    ) {
      throw createError(
        "Los jugadores invitados no admiten estado automático.",
        422,
        ErrorCode.PLAYER_STATUS_AUTO_NOT_ALLOWED,
      );
    }

    const { player, result } = await prisma.$transaction(async (tx) => {
      await tx.player.update({
        where: { id },
        data: {
          statusMode: change.statusMode,
          ...(change.statusMode === PlayerStatusMode.MANUAL && change.status
            ? { status: change.status }
            : {}),
        },
      });
      const recalculated =
        change.statusMode === PlayerStatusMode.AUTO
          ? await PlayerStatusService.recalculate("player-set-auto", tx)
          : null;
      return {
        player: await tx.player.findUniqueOrThrow({ where: { id } }),
        result: recalculated,
      };
    });

    if (result) await PlayerStatusService.invalidateCachesIfChanged(result);
    await PlayerService.invalidateCache();
    return player;
  },

  async deactivatePlayer(id: string) {
    const existing = await PlayerModel.findById(id);
    if (!existing) {
      throw createError("No se encontró el jugador.", 404, ErrorCode.PLAYER_NOT_FOUND);
    }
    const updated = await PlayerModel.deactivate(id);
    await PlayerService.invalidateCache();
    return updated;
  },

  async reactivatePlayer(id: string) {
    const existing = await PlayerModel.findById(id);
    if (!existing) {
      throw createError("No se encontró el jugador.", 404, ErrorCode.PLAYER_NOT_FOUND);
    }
    const updated = await PlayerModel.reactivate(id);
    await PlayerService.invalidateCache();
    return updated;
  },

  async searchPlayers(filters: PlayerFilters) {
    const cacheKey = redisKeys.statsCache(
      `players:list:${PLAYER_LIST_CACHE_VERSION}:${JSON.stringify(filters)}`,
    );
    const redis = getRedisClient();

    try {
      const cached = await redis.get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (err) {
      logger.warn({ err }, "Redis cache read failed, falling through to DB");
    }

    const result = await PlayerModel.findMany(filters);

    try {
      await redis.setex(cacheKey, CACHE_TTL_SECONDS, JSON.stringify(result));
    } catch (err) {
      logger.warn({ err }, "Redis cache write failed");
    }

    return result;
  },

  /** The player's confirmed games for the admin edit page (spec 039). */
  async listPlayerGames(
    playerId: string,
    query: PlayerGamesQueryInput,
  ): Promise<PlayerGamesResponse> {
    const existing = await PlayerModel.findById(playerId);
    if (!existing) {
      throw createError("No se encontró el jugador.", 404, ErrorCode.PLAYER_NOT_FOUND);
    }
    const limit = query.limit === OPTION_FILTER_ALL ? OPTION_FILTER_ALL : Number(query.limit);
    const { rows, total } = await GameParticipantModel.findConfirmedByPlayer(playerId, {
      limit,
      sort: query.sort,
    });
    const data: PlayerGameRow[] = rows.map((row) => ({
      gameId: row.gameId,
      gameSlug: row.game.slug,
      date: row.game.date.toISOString(),
      status: row.game.status as PlayerGameRow["status"],
      opponentName: row.game.opponentTeam.name,
      homeTeamScore: row.game.homeTeamScore,
      awayTeamScore: row.game.awayTeamScore,
      position: row.position as PlayerGameRow["position"],
      goalsScored: row.goalsScored ?? 0,
      assists: row.assists ?? 0,
      yellowCards: row.yellowCards ?? 0,
      redCards: row.redCards ?? 0,
    }));
    return { data, meta: { total, limit, sort: query.sort } };
  },

  async getPlayerById(id: string) {
    const player = await PlayerModel.findById(id);
    if (!player) {
      throw createError("No se encontró el jugador.", 404, ErrorCode.PLAYER_NOT_FOUND);
    }
    return player;
  },

  async deletePlayer(id: string): Promise<void> {
    const player = await PlayerModel.findById(id);
    if (!player) {
      throw createError("No se encontró el jugador.", 404, ErrorCode.PLAYER_NOT_FOUND);
    }
    await PlayerModel.deleteById(id);
    if (player.photoUrl) {
      deletePlayerPhoto(player.photoUrl).catch(() => {});
    }
    await PlayerService.invalidateCache();
  },

  async invalidateCache() {
    const redis = getRedisClient();
    try {
      const keys = await redis.keys("cache:stats:players:list:*");
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch (err) {
      logger.warn({ err }, "Cache invalidation failed");
    }
  },
};
