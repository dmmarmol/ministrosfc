/**
 * Game — represents a single match played (or scheduled) by Ministros FC.
 *
 * Ministros FC always plays as the "home" team in the system:
 *  - `homeTeamScore` = goals scored by Ministros FC.
 *  - `awayTeamScore` = goals scored by the opponent.
 *
 * A game can be standalone (friendly, one-off league match) or belong to a
 * Tournament via `tournamentId`. Multiple games can share a tournament OR be
 * completely independent — the system supports both.
 *
 * Lifecycle: SCHEDULED → IN_PROGRESS → COMPLETED (or CANCELLED at any point).
 * Only COMPLETED games count towards player stats and the Ministros record.
 */
import { prisma } from "../config/database";
import type { Game, GameStatus, Prisma } from "@prisma/client";
import { GameResult, OPTION_FILTER_ALL } from "@ministrosfc/shared";

export interface PaginatedResult<T> {
  results: T[];
  total: number;
  page: number;
  /** `null` when the request had no `limit` (every game returned). */
  limit: number | null;
  totalPages: number;
}

interface FindManyOptions {
  status?: GameStatus;
  result?: string; // GameResult or OPTION_FILTER_ALL
  tournamentId?: string;
  opponentTeamId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  /** Absent = no cap: every matching game, `page` ignored. */
  limit?: number;
  /** UTC calendar year of the game date. */
  year?: number;
}

const GameModel = {
  async create(data: Prisma.GameCreateInput): Promise<Game> {
    return prisma.game.create({ data });
  },

  async findById(id: string): Promise<Game | null> {
    return prisma.game.findUnique({
      where: { id },
      include: {
        opponentTeam: true,
        tournament: true,
        playground: true,
        participants: {
          include: {
            player: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                nickname: true,
                jerseyNumber: true,
                position: true,
                playerType: true,
                invitedById: true,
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
  },

  async findBySlug(slug: string): Promise<{ id: string; slug: string } | null> {
    const result = await prisma.game.findUnique({
      where: { slug },
      select: { id: true, slug: true },
    });
    if (!result) return null;
    return { id: result.id, slug: result.slug! };
  },

  /**
   * Returns a paginated list of games. The result shape is generic so callers
   * can type-narrow the `results` array to whatever include/select payload they
   * requested (e.g. `PaginatedResult<GameWithOpponent>`).
   */
  async findMany<T = Game>(
    options: FindManyOptions = {},
  ): Promise<PaginatedResult<T>> {
    const page = options.page ?? 1;
    const limit = options.limit;
    const skip = limit === undefined ? 0 : (page - 1) * limit;

    const where: Prisma.GameWhereInput = {};
    if (options.status) where.status = options.status;
    if (options.tournamentId) where.tournamentId = options.tournamentId;
    if (options.opponentTeamId) where.opponentTeamId = options.opponentTeamId;
    // Every date bound is its own clause so dateFrom/dateTo and year intersect.
    const dateBounds: Prisma.GameWhereInput[] = [];
    if (options.dateFrom)
      dateBounds.push({ date: { gte: new Date(options.dateFrom) } });
    if (options.dateTo)
      dateBounds.push({ date: { lte: new Date(options.dateTo) } });
    if (options.year !== undefined) {
      dateBounds.push({
        date: {
          gte: new Date(Date.UTC(options.year, 0, 1)),
          lt: new Date(Date.UTC(options.year + 1, 0, 1)),
        },
      });
    }
    if (dateBounds.length) where.AND = dateBounds;

    // Result filtering: when result is specified (not ALL/empty), only query completed games with scores
    const hasResultFilter =
      options.result && options.result !== OPTION_FILTER_ALL;
    if (hasResultFilter) {
      where.status = "COMPLETED";
      where.homeTeamScore = { not: null };
      where.awayTeamScore = { not: null };
    }

    // Helper function to compute game result from scores
    const computeResult = (
      homeScore: number | null,
      awayScore: number | null,
    ): string | null => {
      if (homeScore === null || awayScore === null) return null;
      if (homeScore > awayScore) return GameResult.WIN;
      if (homeScore < awayScore) return GameResult.LOSS;
      return GameResult.DRAW;
    };

    const [games, total] = await Promise.all([
      prisma.game.findMany({
        where,
        skip: hasResultFilter ? 0 : skip,
        // With a result filter the rows are narrowed in memory below, so fetch
        // more than `limit`; with no limit nothing is capped.
        take: limit === undefined ? undefined : hasResultFilter ? 1000 : limit,
        orderBy: { date: "desc" },
        include: {
          opponentTeam: { select: { id: true, name: true, logoUrl: true } },
          tournament: { select: { id: true, name: true } },
          playground: {
            select: {
              id: true,
              name: true,
              address: true,
              latitude: true,
              longitude: true,
            },
          },
          _count: {
            select: {
              participants: { where: { confirmationStatus: "CONFIRMED" } },
            },
          },
        },
      }),
      prisma.game.count({ where }),
    ]);

    // Filter by result in memory if needed
    let filtered = games;
    if (hasResultFilter) {
      filtered = games.filter((game) => {
        const result = computeResult(game.homeTeamScore, game.awayTeamScore);
        return result === options.result;
      });
    }

    // Apply pagination after filtering
    // Prisma already applied skip/take unless the result filter forced an
    // in-memory pass, so only that case slices here.
    const paginatedGames =
      hasResultFilter && limit !== undefined
        ? filtered.slice(skip, skip + limit)
        : filtered;
    const filteredTotal = filtered.length;
    const effectiveTotal = hasResultFilter ? filteredTotal : total;

    return {
      results: paginatedGames as T[],
      total: effectiveTotal,
      page: limit === undefined ? 1 : page,
      limit: limit ?? null,
      totalPages: limit === undefined ? 1 : Math.ceil(effectiveTotal / limit),
    };
  },

  /** Distinct UTC years of every game (any status), newest first. */
  async findYears(): Promise<number[]> {
    const games = await prisma.game.findMany({ select: { date: true } });
    const years = new Set(games.map((g) => g.date.getUTCFullYear()));
    return [...years].sort((a, b) => b - a);
  },

  async update(id: string, data: Prisma.GameUpdateInput): Promise<Game> {
    return prisma.game.update({ where: { id }, data });
  },

  async delete(id: string): Promise<Game> {
    return prisma.game.delete({ where: { id } });
  },
};

export { GameModel };
