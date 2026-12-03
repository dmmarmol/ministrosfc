/**
 * Integration test: games list `limit` / `year` filters and GET /games/years (spec 030).
 * Requires: TEST_DATABASE_URL env pointing at a test PostgreSQL database.
 *
 * Every assertion is scoped by this suite's own opponent team so rows that
 * other suites leave in the shared test database do not interfere.
 */
import request from "supertest";
import { createApp } from "../../src/config/server";
import { prisma } from "../../src/config/database";

jest.mock("../../src/middleware/rate-limiter", () => ({
  authLimiter: (_req: any, _res: any, next: any) => next(),
  registerLimiter: (_req: any, _res: any, next: any) => next(),
  apiLimiter: (_req: any, _res: any, next: any) => next(),
}));

const app = createApp();

// Years far from real data so the shared test database cannot collide.
const PAST_YEAR = 2001;
const PAST_YEAR_2 = 2002;
const FUTURE_YEAR = 2090;

describe("Games list limit/year filters (integration)", () => {
  let opponentTeamId: string;
  const suffix = Date.now();
  const gameIds: string[] = [];

  async function makeGame(
    isoDate: string,
    status: "COMPLETED" | "SCHEDULED" | "CANCELLED",
    n: number,
  ) {
    const date = new Date(isoDate);
    const game = await prisma.game.create({
      data: {
        opponentTeamId,
        date,
        endDate: new Date(date.getTime() + 90 * 60 * 1000),
        status,
        slug: `list-filters-${suffix}-${n}`,
        homeTeamScore: status === "COMPLETED" ? 2 : null,
        awayTeamScore: status === "COMPLETED" ? 1 : null,
      },
    });
    gameIds.push(game.id);
    return game;
  }

  const list = (qs: string) =>
    request(app).get(`/api/v1/games?opponentTeamId=${opponentTeamId}${qs}`);

  beforeAll(async () => {
    const team = await prisma.opponentTeam.create({
      data: { name: `List Filters FC ${suffix}` },
    });
    opponentTeamId = team.id;

    // 3 completed games in PAST_YEAR, 1 completed + 1 cancelled in PAST_YEAR_2,
    // 1 scheduled game in a far future year.
    await makeGame(`${PAST_YEAR}-03-10T15:00:00Z`, "COMPLETED", 1);
    await makeGame(`${PAST_YEAR}-06-10T15:00:00Z`, "COMPLETED", 2);
    await makeGame(`${PAST_YEAR}-12-31T12:00:00Z`, "COMPLETED", 3);
    await makeGame(`${PAST_YEAR_2}-01-05T15:00:00Z`, "COMPLETED", 4);
    await makeGame(`${PAST_YEAR_2}-02-05T15:00:00Z`, "CANCELLED", 5);
    await makeGame(`${FUTURE_YEAR}-05-05T15:00:00Z`, "SCHEDULED", 6);
  });

  afterAll(async () => {
    await prisma.game.deleteMany({ where: { id: { in: gameIds } } });
    await prisma.opponentTeam.delete({ where: { id: opponentTeamId } });
  });

  describe("limit", () => {
    it("caps the result at the given number, newest first", async () => {
      const res = await list("&limit=2");
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.meta.limit).toBe(2);
      const dates = res.body.data.map((g: any) => new Date(g.date).getTime());
      expect(dates).toEqual([...dates].sort((a, b) => b - a));
      expect(res.body.data[0].id).toBe(gameIds[5]); // the future game is newest
    });

    it("returns every matching game when limit is absent", async () => {
      const res = await list("");
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(6);
      expect(res.body.meta.limit).toBeNull();
      expect(res.body.meta.page).toBe(1);
      expect(res.body.meta.totalPages).toBe(1);
      expect(res.body.meta.total).toBe(6);
    });

    it("treats an empty limit like an absent one", async () => {
      const res = await list("&limit=");
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(6);
      expect(res.body.meta.limit).toBeNull();
    });

    it("does not clamp a limit above the old ceiling of 100", async () => {
      const res = await list("&limit=1000");
      expect(res.status).toBe(200);
      expect(res.body.meta.limit).toBe(1000);
      expect(res.body.data).toHaveLength(6);
    });

    it.each(["0", "-1", "abc", "1.5"])("rejects limit=%s with 400", async (value) => {
      const res = await list(`&limit=${value}`);
      expect(res.status).toBe(400);
      expect(res.body.statusCode).toBe(400);
    });

    it("keeps page working together with limit", async () => {
      const first = await list("&limit=2&page=1");
      const second = await list("&limit=2&page=2");
      expect(second.status).toBe(200);
      expect(second.body.meta.page).toBe(2);
      const firstIds = first.body.data.map((g: any) => g.id);
      const secondIds = second.body.data.map((g: any) => g.id);
      expect(secondIds).toHaveLength(2);
      expect(secondIds.filter((id: string) => firstIds.includes(id))).toHaveLength(0);
    });

    it("filters by result first, then caps", async () => {
      const res = await list("&result=WIN&limit=1");
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].status).toBe("COMPLETED");
    });
  });

  describe("year", () => {
    it("returns only games dated in that UTC calendar year", async () => {
      const res = await list(`&year=${PAST_YEAR}`);
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(3);
      for (const g of res.body.data) {
        const d = new Date(g.date);
        expect(d >= new Date(`${PAST_YEAR}-01-01T00:00:00Z`)).toBe(true);
        expect(d < new Date(`${PAST_YEAR + 1}-01-01T00:00:00Z`)).toBe(true);
      }
    });

    it("treats an empty year as no restriction", async () => {
      const res = await list("&year=");
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(6);
    });

    it.each(["banana", "1800", "2101"])("rejects year=%s with 400", async (value) => {
      const res = await list(`&year=${value}`);
      expect(res.status).toBe(400);
      expect(res.body.statusCode).toBe(400);
    });

    it("intersects with status", async () => {
      const res = await list(`&year=${PAST_YEAR_2}&status=COMPLETED`);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].status).toBe("COMPLETED");
    });

    it("intersects with dateFrom", async () => {
      const res = await list(`&year=${PAST_YEAR}&dateFrom=${PAST_YEAR}-06-01T00:00:00Z`);
      expect(res.body.data).toHaveLength(2);
    });

    it("combines with limit", async () => {
      const res = await list(`&year=${PAST_YEAR}&limit=1`);
      expect(res.body.data).toHaveLength(1);
    });
  });

  describe("GET /api/v1/games/years", () => {
    it("lists distinct years of every game, newest first, scheduled included", async () => {
      const res = await request(app).get("/api/v1/games/years");
      expect(res.status).toBe(200);
      const years: number[] = res.body.data;
      expect(years).toEqual([...new Set(years)].sort((a, b) => b - a));
      expect(years).toEqual(
        expect.arrayContaining([FUTURE_YEAR, PAST_YEAR_2, PAST_YEAR]),
      );
      expect(res.headers["cache-control"]).toContain("max-age=300");
    });

    it("is not captured by the /:id route", async () => {
      const res = await request(app).get("/api/v1/games/years");
      expect(res.status).not.toBe(400);
      expect(res.status).not.toBe(404);
    });

    it("keeps /statistics/years limited to completed games", async () => {
      const res = await request(app).get("/api/v1/statistics/years");
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual(expect.arrayContaining([PAST_YEAR]));
      expect(res.body.data).not.toContain(FUTURE_YEAR);
    });
  });
});
