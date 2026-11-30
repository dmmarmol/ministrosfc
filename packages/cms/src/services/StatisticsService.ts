import { StatisticsModel } from "../models/Statistics";
import { TournamentModel } from "../models/Tournament";
import { PlayerModel } from "../models/Player";
import { createError } from "../middleware/error-handler";
import { ErrorCode } from "../utils/error-codes";
import { getRedisClient } from "../config/redis";
import { PlayerStatus } from "@prisma/client";
import type {
  PlayerPositionsResponse,
  Position,
  TopScorerDTO,
} from "@ministrosfc/shared";
import {
  buildGoalkeeperRecord,
  buildPositionGroups,
} from "../utils/player-positions";
import type {
  TeamStatsFiltersByYear,
  TeamStatsFiltersByTournament,
  TeamStatsFiltersByRival,
  RivalBreakdownFilters,
  AggregatePlayersAllFilters,
} from "../types/statistics";

const CACHE_TTL = 300; // 5 min

async function withCache<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const redis = getRedisClient();
  try {
    const cached = await redis.get(key);
    if (cached) return JSON.parse(cached) as T;
  } catch {
    /* cache miss */
  }
  const result = await fn();
  try {
    await redis.setex(key, CACHE_TTL, JSON.stringify(result));
  } catch {
    /* non-fatal */
  }
  return result;
}

const StatisticsService = {
  async getPlayerStats(playerId: string, tournamentId?: string, year?: number) {
    const player = await PlayerModel.findById(playerId);
    if (!player)
      throw createError("No se encontró el jugador.", 404, ErrorCode.PLAYER_NOT_FOUND);

    const cacheKey = `cache:stats:player:${playerId}:${tournamentId ?? "all"}:${year ?? "all"}`;
    const [stats, availableYears] = await Promise.all([
      withCache(cacheKey, () =>
        StatisticsModel.aggregateForPlayer(playerId, tournamentId, year),
      ),
      withCache(`cache:stats:player-years:${playerId}`, () =>
        StatisticsModel.getGameYearsForPlayer(playerId),
      ),
    ]);
    return { player, stats, availableYears };
  },

  /**
   * Position history (counts per group, expandable per position) and goalkeeper
   * record of a player. Cached under `cache:stats:player:<id>:positions`, which
   * the per-player pattern in `invalidateCacheFor` already clears.
   */
  async getPlayerPositions(playerId: string): Promise<PlayerPositionsResponse> {
    const player = await PlayerModel.findById(playerId);
    if (!player)
      throw createError("No se encontró el jugador.", 404, ErrorCode.PLAYER_NOT_FOUND);

    return withCache(`cache:stats:player:${playerId}:positions`, async () => {
      const [counts, keeperGames] = await Promise.all([
        StatisticsModel.positionCounts(playerId),
        StatisticsModel.goalkeeperGames(playerId),
      ]);
      return {
        playerId,
        currentPosition: (player.currentPosition ?? null) as Position | null,
        groups: buildPositionGroups(counts),
        goalkeeper: buildGoalkeeperRecord(keeperGames),
      };
    });
  },

  async getAllPlayerStats(filters?: AggregatePlayersAllFilters) {
    const key = `cache:stats:players:all:v2:${filters?.year ?? "all"}:${filters?.rivalId ?? "all"}:${filters?.tournamentName ?? "all"}:${filters?.playerId ?? "all"}:${filters?.status ?? "all"}`;
    return withCache(key, () => StatisticsModel.aggregatePlayersAll(filters));
  },

  async getTopScorers(
    tournamentId?: string,
    limit = 10,
    status?: PlayerStatus,
    year?: number,
  ): Promise<TopScorerDTO[]> {
    const cacheKey = `cache:stats:topscorers:${tournamentId ?? "all"}:${limit}:${status ?? "all"}:${year ?? "all"}`;
    return withCache(cacheKey, () =>
      StatisticsModel.getTopScorers(tournamentId, limit, status, year),
    );
  },

  async getTournamentStats(tournamentId: string) {
    const tournament = await TournamentModel.findById(tournamentId);
    if (!tournament)
      throw createError(
        "No se encontró el torneo.",
        404,
        ErrorCode.TOURNAMENT_NOT_FOUND,
      );

    const cacheKey = `cache:stats:tournament:${tournamentId}`;
    const [record, playerStats] = await Promise.all([
      withCache(`${cacheKey}:record`, () =>
        TournamentModel.calculateMinistrosRecord(tournamentId),
      ),
      withCache(`${cacheKey}:players`, () =>
        StatisticsModel.aggregateForTournament(tournamentId),
      ),
    ]);

    return { tournament, ministrosRecord: record, playerStats };
  },

  async invalidateCacheFor(playerId?: string, tournamentId?: string) {
    const redis = getRedisClient();
    try {
      // Shared tables: both show a player's (current) position, so any change that can
      // move a position has to clear them as well as the player's own entries.
      const patterns: string[] = [
        "cache:stats:topscorers:*",
        "cache:stats:players:all:*",
      ];
      if (playerId) patterns.push(`cache:stats:player:${playerId}:*`);
      if (tournamentId)
        patterns.push(`cache:stats:tournament:${tournamentId}*`);

      for (const pattern of patterns) {
        const keys = await redis.keys(pattern);
        if (keys.length > 0) await redis.del(...keys);
      }
    } catch {
      /* non-fatal */
    }
  },

  // ── Team stats (Feature 017) ──────────────────────────────────────────────

  async getTeamSummary() {
    return withCache("cache:stats:team:summary", () =>
      StatisticsModel.getTeamSummaryHeader(),
    );
  },

  async getGameYears() {
    return withCache("cache:stats:years", () => StatisticsModel.getGameYears());
  },

  async getTeamStatsByYear(filters?: TeamStatsFiltersByYear) {
    const key = `cache:stats:team:year:${filters?.tournamentId ?? "all"}:${filters?.rivalId ?? "all"}`;
    return withCache(key, () => StatisticsModel.aggregateTeamByYear(filters));
  },

  async getTeamStatsByTournament(filters?: TeamStatsFiltersByTournament) {
    const key = `cache:stats:team:tournament:${filters?.year ?? "all"}:${filters?.rivalId ?? "all"}:${filters?.tournamentName ?? "all"}:${filters?.playgroundId ?? "all"}`;
    return withCache(key, () =>
      StatisticsModel.aggregateTeamByTournament(filters),
    );
  },

  async getTeamStatsByRival(filters?: TeamStatsFiltersByRival) {
    const key = `cache:stats:team:rival:${filters?.year ?? "all"}:${filters?.tournamentId ?? "all"}:${filters?.tournamentName ?? "all"}:${filters?.rivalId ?? "all"}`;
    return withCache(key, () => StatisticsModel.aggregateTeamByRival(filters));
  },

  async getRivalStats(rivalId: string, filters?: RivalBreakdownFilters) {
    const key = `cache:stats:team:rival:${rivalId}:${filters?.year ?? "all"}:${filters?.playgroundId ?? "all"}`;
    return withCache(key, () =>
      StatisticsModel.getRivalBreakdown(rivalId, filters),
    );
  },

  async getPlayerRivalStats(playerId: string) {
    const key = `cache:stats:player:rivals:${playerId}`;
    return withCache(key, () =>
      StatisticsModel.getPlayerRivalBreakdown(playerId),
    );
  },
};

export { StatisticsService };
