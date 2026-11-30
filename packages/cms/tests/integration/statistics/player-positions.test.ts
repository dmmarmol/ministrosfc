/**
 * Integration test (spec 026): GET /api/v1/statistics/players/:id/positions
 * Requires: TEST_DATABASE_URL pointing at a test PostgreSQL database
 */
import request from "supertest";
import jwt from "jsonwebtoken";
import { createApp } from "../../../src/config/server";
import { prisma } from "../../../src/config/database";

jest.mock("../../../src/middleware/rate-limiter", () => ({
  authLimiter: (_req: any, _res: any, next: any) => next(),
  registerLimiter: (_req: any, _res: any, next: any) => next(),
  apiLimiter: (_req: any, _res: any, next: any) => next(),
}));

const SECRET =
  "test-secret-key-at-least-64-chars-long-for-test-suite-only-do-not-use";
const editorToken = jwt.sign(
  { userId: "00000000-0000-4000-8000-000000000001", role: "EDITOR" },
  SECRET,
  { expiresIn: "1h" },
);

const app = createApp();
const TAG = `Ppos${Date.now()}`;

type Status = "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

describe("GET /statistics/players/:id/positions (integration)", () => {
  let opponentId: string;
  let day = 0;

  async function player(name: string, position: string | null = null) {
    return prisma.player.create({
      data: { firstName: `${TAG}${name}`, lastName: "Test", position: position as never },
    });
  }

  async function appearance(
    playerId: string,
    opts: {
      position: string | null;
      status?: Status;
      confirmation?: "CONFIRMED" | "DECLINED";
      score?: [number, number] | null;
    },
  ) {
    const date = new Date(Date.UTC(2026, 0, 1 + day++, 15, 0, 0));
    const score = opts.score === undefined ? ([1, 1] as [number, number]) : opts.score;
    const game = await prisma.game.create({
      data: {
        opponentTeamId: opponentId,
        date,
        endDate: new Date(date.getTime() + 3_600_000),
        slug: `ppos-${Math.random().toString(36).slice(2)}-${Date.now()}`,
        status: opts.status ?? "COMPLETED",
        homeTeamScore: score ? score[0] : null,
        awayTeamScore: score ? score[1] : null,
      },
    });
    return prisma.gameParticipant.create({
      data: {
        gameId: game.id,
        playerId,
        position: opts.position as never,
        confirmationStatus: opts.confirmation ?? "CONFIRMED",
      },
    });
  }

  const get = (id: string) => request(app).get(`/api/v1/statistics/players/${id}/positions`);

  beforeAll(async () => {
    const opponent = await prisma.opponentTeam.create({ data: { name: `${TAG} Opp` } });
    opponentId = opponent.id;
  });

  describe("position history", () => {
    it("lists played groups most played first with the per-position detail", async () => {
      const p = await player("History", "CF");
      for (let i = 0; i < 3; i++) await appearance(p.id, { position: "GK" });
      await appearance(p.id, { position: "CB" });
      await appearance(p.id, { position: "RB" });
      await appearance(p.id, { position: "CF" });

      const res = await get(p.id);
      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toMatch(/max-age/);
      const data = res.body.data;
      expect(data.playerId).toBe(p.id);
      expect(data.currentPosition).toBe("CF");
      expect(data.groups.map((g: any) => [g.group, g.appearances])).toEqual([
        ["GOALKEEPER", 3],
        ["DEFENDER", 2],
        ["FORWARD", 1],
      ]);
      const defenders = data.groups.find((g: any) => g.group === "DEFENDER");
      expect(defenders.positions).toEqual([
        { position: "CB", appearances: 1 },
        { position: "RB", appearances: 1 },
      ]);
      for (const g of data.groups) {
        expect(g.positions.reduce((n: number, x: any) => n + x.appearances, 0)).toBe(g.appearances);
      }
    });

    it("counts only played appearances that have a position", async () => {
      const p = await player("Played", "CB");
      await appearance(p.id, { position: "CB" });
      await appearance(p.id, { position: "GK", status: "SCHEDULED" });
      await appearance(p.id, { position: "GK", status: "CANCELLED" });
      await appearance(p.id, { position: "GK", confirmation: "DECLINED" });
      await appearance(p.id, { position: null });

      const res = await get(p.id);
      expect(res.body.data.groups).toEqual([
        { group: "DEFENDER", appearances: 1, positions: [{ position: "CB", appearances: 1 }] },
      ]);
    });

    it("returns empty groups and no goalkeeper block for a player with no history", async () => {
      const p = await player("Empty", "AMF");
      const res = await get(p.id);
      expect(res.status).toBe(200);
      expect(res.body.data.groups).toEqual([]);
      expect(res.body.data.goalkeeper).toBeNull();
      expect(res.body.data.currentPosition).toBe("AMF");
    });

    it("404 for an unknown player and 400 for a malformed id", async () => {
      expect((await get("11111111-1111-4111-8111-111111111111")).status).toBe(404);
      expect((await get("not-a-uuid")).status).toBe(400);
    });
  });

  describe("goalkeeper record", () => {
    it("a current forward sees their goalkeeper games, goals conceded and clean sheets", async () => {
      const p = await player("Keeper", "CF");
      await appearance(p.id, { position: "GK", score: [3, 0] });
      await appearance(p.id, { position: "GK", score: [1, 2] });
      await appearance(p.id, { position: "GK", score: [2, 1] });
      await appearance(p.id, { position: "CF", score: [0, 5] }); // not as keeper: ignored

      const res = await get(p.id);
      expect(res.body.data.currentPosition).toBe("CF");
      expect(res.body.data.goalkeeper).toEqual({ games: 3, goalsConceded: 3, cleanSheets: 1 });
    });

    it("excludes games without a final score", async () => {
      const p = await player("NoScore", "CF");
      await appearance(p.id, { position: "GK", score: [2, 0] });
      await appearance(p.id, { position: "GK", score: null });
      const res = await get(p.id);
      expect(res.body.data.goalkeeper).toEqual({ games: 1, goalsConceded: 0, cleanSheets: 1 });
    });

    it("is null for a player who never kept goal", async () => {
      const p = await player("NeverKeeper", "CB");
      await appearance(p.id, { position: "CB" });
      expect((await get(p.id)).body.data.goalkeeper).toBeNull();
    });

    it("two keepers in the same game are both credited", async () => {
      const a = await player("TwoKeepersA", "GK");
      const b = await player("TwoKeepersB", "GK");
      const first = await appearance(a.id, { position: "GK", score: [0, 2] });
      await prisma.gameParticipant.create({
        data: { gameId: first.gameId, playerId: b.id, position: "GK", confirmationStatus: "CONFIRMED" },
      });
      expect((await get(a.id)).body.data.goalkeeper).toEqual({ games: 1, goalsConceded: 2, cleanSheets: 0 });
      expect((await get(b.id)).body.data.goalkeeper).toEqual({ games: 1, goalsConceded: 2, cleanSheets: 0 });
    });
  });

  // Redis is a stateless stub under Jest (every read is a miss), so these only prove that reads
  // after a PATCH are fresh. That the right Redis keys are cleared is covered by
  // tests/unit/StatisticsCacheInvalidation.test.ts.
  describe("reads after a position change", () => {
    it("the statistics tables show the new current position right after a PATCH", async () => {
      const p = await player("StatsCache", "CF");
      const gp = await appearance(p.id, { position: "GK", score: [1, 0] });
      const rowOf = async () =>
        (await request(app).get("/api/v1/statistics/players")).body.data.find(
          (r: any) => r.playerId === p.id,
        );

      expect((await rowOf()).position).toBe("GK"); // fills the cached all-players table

      const patch = await request(app)
        .patch(`/api/v1/games/${gp.gameId}/participants/${gp.id}/position`)
        .set("Authorization", `Bearer ${editorToken}`)
        .send({ position: "CB" });
      expect(patch.status).toBe(200);

      expect((await rowOf()).position).toBe("CB");
    });

    it("reflects a position change made through the PATCH endpoint right away", async () => {
      const p = await player("Cache", "CF");
      const gp = await appearance(p.id, { position: "GK", score: [1, 0] });

      const before = await get(p.id); // fills the Redis cache
      expect(before.body.data.groups[0].group).toBe("GOALKEEPER");
      expect(before.body.data.goalkeeper.games).toBe(1);

      const patch = await request(app)
        .patch(`/api/v1/games/${gp.gameId}/participants/${gp.id}/position`)
        .set("Authorization", `Bearer ${editorToken}`)
        .send({ position: "CB" });
      expect(patch.status).toBe(200);

      const after = await get(p.id);
      expect(after.body.data.groups[0].group).toBe("DEFENDER");
      expect(after.body.data.goalkeeper).toBeNull();
    });
  });
});
