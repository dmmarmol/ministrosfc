/**
 * Player — represents a squad member of Ministros FC.
 *
 * A player can be:
 *  - REGISTERED: an official club member with a jersey number and contact info.
 *  - GUEST: an ad-hoc participant invited for a single match (no jersey, no account).
 *
 * Key fields:
 *  - `jerseyNumber` is unique among ACTIVE REGISTERED players.
 *  - `invitedById` links GUEST players to the REGISTERED player who brought them.
 *  - `status` INACTIVE means soft-deleted (hidden from public roster but retained for stats).
 */
import { prisma } from "../config/database";
import { PlayerStatus, PlayerType, Position, Prisma } from "@prisma/client";
import { POSITION_GROUP_ORDER, positionGroupOf } from "@ministrosfc/shared";

/** Rank used for sorting: GK → Defenders → Midfielders → Forwards → unset */
function posGroupRank(pos: string | null | undefined): number {
  const group = positionGroupOf(pos);
  return group === null ? POSITION_GROUP_ORDER.length : POSITION_GROUP_ORDER.indexOf(group);
}

type PlayerRow = Prisma.PlayerGetPayload<{
  include: {
    contactInfo: true;
    invitedBy: { select: { firstName: true; lastName: true } };
  };
}>;

/** Roster order: status (ACTIVE first) → position group → jerseyNumber → firstName. */
function sortRoster<T extends PlayerRow & { currentPosition: Position | null }>(
  players: T[],
): T[] {
  return players.slice().sort((a, b) => {
    const sA = a.status === PlayerStatus.ACTIVE ? 0 : 1;
    const sB = b.status === PlayerStatus.ACTIVE ? 0 : 1;
    if (sA !== sB) return sA - sB;
    const pA = posGroupRank(a.currentPosition);
    const pB = posGroupRank(b.currentPosition);
    if (pA !== pB) return pA - pB;
    const jA = a.jerseyNumber ?? 999;
    const jB = b.jerseyNumber ?? 999;
    if (jA !== jB) return jA - jB;
    return a.firstName.localeCompare(b.firstName);
  });
}

export interface PlayerFilters {
  status?: PlayerStatus | null;
  playerType?: PlayerType;
  position?: string;
  search?: string;
  page?: number;
  limit?: number;
  extend?: ("invitedById" | "invitedByName")[];
}

export interface OrphanPlayerFilters {
  search?: string;
  page?: number;
  limit?: number;
}

export const PlayerModel = {
  async create(data: Prisma.PlayerCreateInput) {
    return prisma.player.create({ data, include: { contactInfo: true } });
  },

  async findById(id: string) {
    const player = await prisma.player.findUnique({
      where: { id },
      include: {
        contactInfo: true,
        user: { select: { id: true, email: true, role: true } },
      },
    });
    if (!player) return null;
    const current = await PlayerModel.currentPositions([id]);
    return { ...player, currentPosition: current.get(id) ?? player.position };
  },

  /**
   * Current position per player: the position of the latest played appearance
   * (COMPLETED game, CONFIRMED participation, position set; latest by game
   * date, then start time, then appearance creation), else the player's
   * default position, else null. One query for any number of players.
   */
  async currentPositions(
    playerIds?: string[],
  ): Promise<Map<string, Position | null>> {
    if (playerIds && playerIds.length === 0) return new Map();
    const rows = await prisma.$queryRaw<
      { playerId: string; position: Position | null }[]
    >(Prisma.sql`
      SELECT p."id" AS "playerId",
             COALESCE(latest."position", p."position") AS "position"
      FROM "Player" p
      LEFT JOIN LATERAL (
        SELECT gp."position"
        FROM "GameParticipant" gp
        JOIN "Game" g ON g."id" = gp."gameId"
        WHERE gp."playerId" = p."id"
          AND gp."position" IS NOT NULL
          AND gp."confirmationStatus" = 'CONFIRMED'
          AND g."status" = 'COMPLETED'
        ORDER BY g."date" DESC, g."startTime" DESC NULLS LAST, gp."createdAt" DESC
        LIMIT 1
      ) latest ON TRUE
      ${playerIds ? Prisma.sql`WHERE p."id" IN (${Prisma.join(playerIds)})` : Prisma.empty}
    `);
    return new Map(rows.map((r) => [r.playerId, r.position]));
  },

  async findMany(filters: PlayerFilters = {}) {
    const {
      status,
      playerType,
      position,
      search,
      page = 1,
      limit = 20,
      extend = [],
    } = filters;
    const includeInvitedByName = extend.includes("invitedByName");
    // `position` filters on the CURRENT position (latest played, else the
    // default), which is derived, so it cannot be a database WHERE clause.
    const where: Prisma.PlayerWhereInput = {
      ...(status ? { status } : {}),
      ...(playerType ? { playerType } : {}),
      ...(search
        ? {
            OR: [
              { firstName: { contains: search, mode: "insensitive" } },
              { lastName: { contains: search, mode: "insensitive" } },
              { nickname: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.PlayerOrderByWithRelationInput[] = [
      { jerseyNumber: "asc" },
      { firstName: "asc" },
    ];
    const include = {
      contactInfo: true,
      invitedBy: { select: { firstName: true, lastName: true } },
    } satisfies Prisma.PlayerInclude;

    const withCurrent = (
      rows: PlayerRow[],
      current: Map<string, Position | null>,
    ) =>
      rows.map((row) => ({
        ...row,
        currentPosition: current.get(row.id) ?? row.position,
      }));

    const shape = (
      rows: (PlayerRow & { currentPosition: Position | null })[],
    ) =>
      sortRoster(rows).map(({ invitedBy, ...player }) => ({
        ...player,
        ...(includeInvitedByName
          ? {
              invitedByName: invitedBy
                ? `${invitedBy.firstName} ${invitedBy.lastName}`.trim()
                : null,
            }
          : {}),
      }));

    if (position) {
      // Filtered by the derived position: resolve it for every candidate,
      // filter, then paginate so total/totalPages describe the filtered set.
      const candidates = await prisma.player.findMany({ where, include, orderBy });
      const current = await PlayerModel.currentPositions(
        candidates.map((c) => c.id),
      );
      const matching = sortRoster(withCurrent(candidates, current)).filter(
        (row) => row.currentPosition === position,
      );
      const total = matching.length;
      const pageRows = matching.slice((page - 1) * limit, page * limit);
      return {
        players: shape(pageRows),
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    }

    const [rawPlayers, total] = await Promise.all([
      prisma.player.findMany({
        where,
        include,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.player.count({ where }),
    ]);
    const current = await PlayerModel.currentPositions(
      rawPlayers.map((r) => r.id),
    );

    return {
      players: shape(withCurrent(rawPlayers, current)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  },

  async update(id: string, data: Prisma.PlayerUpdateInput) {
    return prisma.player.update({
      where: { id },
      data,
      include: { contactInfo: true },
    });
  },

  async deactivate(id: string) {
    return prisma.player.update({
      where: { id },
      data: { status: PlayerStatus.INACTIVE },
    });
  },

  async reactivate(id: string) {
    return prisma.player.update({
      where: { id },
      data: { status: PlayerStatus.ACTIVE },
    });
  },

  async isJerseyNumberTaken(
    jerseyNumber: number,
    excludeId?: string,
  ): Promise<boolean> {
    const existing = await prisma.player.findFirst({
      where: {
        jerseyNumber,
        status: PlayerStatus.ACTIVE,
        playerType: PlayerType.REGISTERED,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
    });
    return existing !== null;
  },

  async deleteById(id: string): Promise<void> {
    await prisma.player.delete({ where: { id } });
  },

  async findOrphans(filters: OrphanPlayerFilters = {}) {
    const page = Math.max(filters.page ?? 1, 1);
    const limit = Math.min(Math.max(filters.limit ?? 20, 1), 100);
    const skip = (page - 1) * limit;
    const search = filters.search?.trim();

    const where: Prisma.PlayerWhereInput = {
      user: null,
      ...(search
        ? {
            OR: [
              { firstName: { contains: search, mode: "insensitive" } },
              { lastName: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [players, total] = await Promise.all([
      prisma.player.findMany({
        where,
        include: {
          user: {
            select: { email: true },
          },
        },
        skip,
        take: limit,
        orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      }),
      prisma.player.count({ where }),
    ]);

    return {
      players,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  },
};
