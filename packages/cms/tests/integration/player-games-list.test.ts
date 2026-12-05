/**
 * Integration test (spec 039): GET /api/v1/players/:id/games
 * Requires: TEST_DATABASE_URL pointing at a test PostgreSQL database
 */
import request from "supertest";
import jwt from "jsonwebtoken";
import { createApp } from "../../src/config/server";
import { prisma } from "../../src/config/database";

jest.mock("../../src/middleware/rate-limiter", () => ({
  authLimiter: (_req: any, _res: any, next: any) => next(),
  registerLimiter: (_req: any, _res: any, next: any) => next(),
  apiLimiter: (_req: any, _res: any, next: any) => next(),
}));

const SECRET =
  "test-secret-key-at-least-64-chars-long-for-test-suite-only-do-not-use";
const sign = (role: string) =>
  jwt.sign({ userId: "00000000-0000-4000-8000-000000000001", role }, SECRET, {
    expiresIn: "1h",
  });
const UNKNOWN = "11111111-1111-4111-8111-111111111111";

const app = createApp();

describe("GET /players/:id/games (integration)", () => {
  let playerId: string;
  const gameIds: string[] = []; // oldest first, confirmed only

  const get = (id: string, query = "", token?: string) => {
    const req = request(app).get(`/api/v1/players/${id}/games${query}`);
    return token ? req.set("Authorization", `Bearer ${token}`) : req;
  };

  beforeAll(async () => {
    const opponent = await prisma.opponentTeam.create({
      data: { name: `Games List Opponent ${Date.now()}` },
    });
    const player = await prisma.player.create({
      data: { firstName: "Lista", lastName: "Partidos" },
    });
    playerId = player.id;

    const statuses = ["CONFIRMED", "CONFIRMED", "CONFIRMED", "NOT_RESPONDED", "DECLINED"] as const;
    for (let i = 0; i < statuses.length; i++) {
      const date = new Date(Date.UTC(2032, 0, i + 1, 15, 0, 0));
      const game = await prisma.game.create({
        data: {
          opponentTeamId: opponent.id,
          date,
          endDate: new Date(date.getTime() + 3_600_000),
          slug: `games-list-${i}-${Date.now()}`,
          status: "COMPLETED",
        },
      });
      await prisma.gameParticipant.create({
        data: { gameId: game.id, playerId, confirmationStatus: statuses[i]!, goalsScored: i },
      });
      if (statuses[i] === "CONFIRMED") gameIds.push(game.id);
    }
  });

  it("401 without a token", async () => {
    expect((await get(playerId)).status).toBe(401);
  });

  it("403 for a role below EDITOR", async () => {
    expect((await get(playerId, "", sign("PLAYER"))).status).toBe(403);
    expect((await get(playerId, "", sign("DT"))).status).toBe(403);
  });

  it.each(["EDITOR", "ADMIN"])("200 for %s, only confirmed games, newest first", async (role) => {
    const res = await get(playerId, "", sign(role));
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("private, no-store");
    expect(res.body.data.map((r: { gameId: string }) => r.gameId)).toEqual(
      [...gameIds].reverse(),
    );
    expect(res.body.meta).toEqual({ total: 3, limit: 50, sort: "desc" });
  });

  it("reverses the order with sort=asc", async () => {
    const res = await get(playerId, "?sort=asc", sign("EDITOR"));
    expect(res.body.data.map((r: { gameId: string }) => r.gameId)).toEqual(gameIds);
  });

  it("limit takes the most recent games", async () => {
    const res = await get(playerId, "?limit=25", sign("EDITOR"));
    expect(res.status).toBe(200);
    const all = await get(playerId, "?limit=ALL", sign("EDITOR"));
    expect(all.body.data).toHaveLength(3);
    expect(all.body.meta.limit).toBe("ALL");
  });

  it("400 for an invalid limit or sort", async () => {
    expect((await get(playerId, "?limit=10", sign("EDITOR"))).status).toBe(400);
    expect((await get(playerId, "?sort=up", sign("EDITOR"))).status).toBe(400);
  });

  it("404 for an unknown player", async () => {
    const res = await get(UNKNOWN, "", sign("EDITOR"));
    expect(res.status).toBe(404);
    expect(res.body.code).toBe("PLAYER_NOT_FOUND");
  });
});
