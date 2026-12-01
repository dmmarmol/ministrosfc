/**
 * PlayerStatusService (spec 025): owns the rule that turns recent participation
 * into a player's displayed status.
 *
 * A registered player on `statusMode = AUTO` is ACTIVE when they are a CONFIRMED
 * participant in at least `players.minActiveGames` of the team's last four
 * COMPLETED games (by game date). MANUAL players and guests are never touched.
 *
 * Every trigger (game completed, participants changed, settings saved, switch to
 * Auto, CSV import) calls this one service so the rule exists in one place.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../config/database";
import { getRedisClient } from "../config/redis";
import { logger } from "../utils/logger";
import { AppSettingModel } from "../models/AppSetting";
import {
  AppSettingKey,
  GameStatus,
  PLAYER_STATUS_WINDOW_GAMES,
  PlayerStatus,
  PlayerStatusMode,
  PlayerType,
} from "@ministrosfc/shared";
import type {
  RecalculationResult,
  WindowGameRow,
} from "../types/players/internal";

/** Pure rule: enough appearances in the window to be considered active. */
export function isActiveByAppearances(
  appearances: number,
  minActiveGames: number,
): boolean {
  return appearances >= minActiveGames;
}

/**
 * Pure: ids of the most recent COMPLETED games, newest first. Ordered by game
 * date (not by when the game was completed), ties broken by latest createdAt.
 */
export function selectWindowGames(
  games: WindowGameRow[],
  windowSize: number = PLAYER_STATUS_WINDOW_GAMES,
): string[] {
  return games
    .filter((game) => game.status === GameStatus.COMPLETED)
    .sort(
      (a, b) =>
        b.date.getTime() - a.date.getTime() ||
        b.createdAt.getTime() - a.createdAt.getTime(),
    )
    .slice(0, windowSize)
    .map((game) => game.id);
}

type Db = Prisma.TransactionClient;

async function calculate(reason: string, db: Db): Promise<RecalculationResult> {
  const minActiveGames = await AppSettingModel.getValueOrDefault(
    AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES,
    db,
  );

  const candidates = await db.game.findMany({
    where: { status: GameStatus.COMPLETED },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: PLAYER_STATUS_WINDOW_GAMES,
    select: { id: true, status: true, date: true, createdAt: true },
  });
  const windowGameIds = selectWindowGames(candidates);

  const counts = windowGameIds.length
    ? await db.gameParticipant.groupBy({
        by: ["playerId"],
        where: {
          gameId: { in: windowGameIds },
          confirmationStatus: "CONFIRMED",
          playerId: { not: null },
        },
        _count: { _all: true },
      })
    : [];

  const activeIds = counts
    .filter(
      (row) =>
        row.playerId !== null &&
        isActiveByAppearances(row._count._all, minActiveGames),
    )
    .map((row) => row.playerId as string);

  const scope = {
    statusMode: PlayerStatusMode.AUTO,
    playerType: PlayerType.REGISTERED,
  };
  const activated = await db.player.updateMany({
    where: { ...scope, status: PlayerStatus.INACTIVE, id: { in: activeIds } },
    data: { status: PlayerStatus.ACTIVE },
  });
  const deactivated = await db.player.updateMany({
    where: { ...scope, status: PlayerStatus.ACTIVE, id: { notIn: activeIds } },
    data: { status: PlayerStatus.INACTIVE },
  });

  const result = { toActive: activated.count, toInactive: deactivated.count };
  logger.info(
    { reason, windowGameIds, minActiveGames, ...result },
    "Player statuses recalculated",
  );
  return result;
}

export const PlayerStatusService = {
  /**
   * Recalculates every AUTO registered player. Pass a transaction client to
   * commit or roll back together with another write; the caller then invalidates
   * caches after the commit with `invalidateCachesIfChanged`.
   */
  async recalculate(
    reason: string,
    tx?: Prisma.TransactionClient,
  ): Promise<RecalculationResult> {
    if (tx) return calculate(reason, tx);
    const result = await prisma.$transaction((inner) =>
      calculate(reason, inner),
    );
    await PlayerStatusService.invalidateCachesIfChanged(result);
    return result;
  },

  /**
   * For game-side triggers: never throws, so a failure cannot stop a game from
   * completing. Statuses heal on the next trigger.
   */
  async recalculateSafely(reason: string): Promise<RecalculationResult | null> {
    try {
      return await PlayerStatusService.recalculate(reason);
    } catch (err) {
      logger.error({ err, reason }, "Player status recalculation failed");
      return null;
    }
  },

  /** Clears player and statistics caches, only when some row changed. */
  async invalidateCachesIfChanged(result: RecalculationResult): Promise<void> {
    if (result.toActive === 0 && result.toInactive === 0) return;
    try {
      const redis = getRedisClient();
      const keys = await redis.keys("cache:stats:*");
      if (keys.length > 0) await redis.del(...keys);
    } catch (err) {
      logger.warn({ err }, "Cache invalidation after status recalculation failed");
    }
  },
};
