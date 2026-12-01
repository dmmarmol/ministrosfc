/* eslint prettier/prettier: ["warn", { "printWidth": 240 }] */
import { PlayerModel, type PlayerFilters } from "../models/Player";
import {
  uploadPlayerPhoto,
  deletePlayerPhoto,
  type UploadedFile,
} from "../utils/object-storage";
import { createError } from "../middleware/error-handler";
import { ErrorCode } from "../utils/error-codes";
import { PlayerType, PlayerStatus, PlayerStatusMode } from "@prisma/client";
import { prisma } from "../config/database";
import { PlayerStatusService } from "./PlayerStatusService";
import type { PlayerStatusChange } from "../types/players";
import { getRedisClient, redisKeys } from "../config/redis";
import { logger } from "../utils/logger";
import { Player, PlayerCreateDTO } from "@ministrosfc/shared";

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
  ) {
    const existing = await PlayerModel.findById(id);
    if (!existing) {
      throw createError("No se encontró el jugador.", 404, ErrorCode.PLAYER_NOT_FOUND);
    }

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

    const updated = await PlayerModel.update(id, {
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
    });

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
