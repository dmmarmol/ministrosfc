/**
 * Integration test (spec 026): a player's current position is derived from
 * the latest played appearance, falling back to the default position.
 * Requires: TEST_DATABASE_URL pointing at a test PostgreSQL database
 */
import request from "supertest";
import { createApp } from "../../src/config/server";
import { prisma } from "../../src/config/database";
import { PlayerModel } from "../../src/models/Player";

jest.mock("../../src/middleware/rate-limiter", () => ({
  authLimiter: (_req: any, _res: any, next: any) => next(),
  registerLimiter: (_req: any, _res: any, next: any) => next(),
  apiLimiter: (_req: any, _res: any, next: any) => next(),
}));

const app = createApp();
const TAG = `Cpos${Date.now()}`;

type Status = "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
type Confirmation = "CONFIRMED" | "DECLINED" | "NOT_RESPONDED";

describe("Current position (integration)", () => {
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
      confirmation?: Confirmation;
      date?: Date;
      startTime?: string | null;
    },
  ) {
    const date = opts.date ?? new Date(Date.UTC(2030, 0, 1 + day++, 15, 0, 0));
    const game = await prisma.game.create({
      data: {
        opponentTeamId: opponentId,
        date,
        endDate: new Date(date.getTime() + 3_600_000),
        slug: `cpos-${Math.random().toString(36).slice(2)}-${Date.now()}`,
        status: opts.status ?? "COMPLETED",
        startTime: opts.startTime ?? null,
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

  const current = async (id: string) => (await PlayerModel.currentPositions([id])).get(id) ?? null;

  beforeAll(async () => {
    const opponent = await prisma.opponentTeam.create({ data: { name: `${TAG} Opp` } });
    opponentId = opponent.id;
  });

  describe("PlayerModel.currentPositions", () => {
    it("the latest played appearance wins over earlier ones and the default", async () => {
      const p = await player("Latest", "CB");
      await appearance(p.id, { position: "GK", date: new Date(Date.UTC(2029, 0, 1)) });
      await appearance(p.id, { position: "CF", date: new Date(Date.UTC(2029, 5, 1)) });
      expect(await current(p.id)).toBe("CF");
    });

    it("on the same date the later start time wins", async () => {
      const p = await player("Tie", "CB");
      const date = new Date(Date.UTC(2029, 2, 2, 0, 0, 0));
      await appearance(p.id, { position: "GK", date, startTime: "09:00" });
      await appearance(p.id, { position: "LWF", date, startTime: "18:00" });
      expect(await current(p.id)).toBe("LWF");
    });

    it.each(["SCHEDULED", "IN_PROGRESS", "CANCELLED"] as Status[])(
      "ignores appearances in %s games",
      async (status) => {
        const p = await player(`Ign${status}`, "CB");
        await appearance(p.id, { position: "GK", date: new Date(Date.UTC(2028, 0, 1)) });
        await appearance(p.id, { position: "CF", status, date: new Date(Date.UTC(2029, 0, 1)) });
        expect(await current(p.id)).toBe("GK");
      },
    );

    it.each(["DECLINED", "NOT_RESPONDED"] as Confirmation[])(
      "ignores %s appearances",
      async (confirmation) => {
        const p = await player(`Conf${confirmation}`, "CB");
        await appearance(p.id, { position: "GK", date: new Date(Date.UTC(2028, 0, 1)) });
        await appearance(p.id, { position: "CF", confirmation, date: new Date(Date.UTC(2029, 0, 1)) });
        expect(await current(p.id)).toBe("GK");
      },
    );

    it("skips a newer appearance that has no position", async () => {
      const p = await player("NullNewer", "CB");
      await appearance(p.id, { position: "GK", date: new Date(Date.UTC(2028, 0, 1)) });
      await appearance(p.id, { position: null, date: new Date(Date.UTC(2029, 0, 1)) });
      expect(await current(p.id)).toBe("GK");
    });

    it("falls back to the default position, then to null", async () => {
      const withDefault = await player("Default", "AMF");
      const without = await player("Nothing", null);
      expect(await current(withDefault.id)).toBe("AMF");
      expect(await current(without.id)).toBeNull();
    });

    it("resolves a whole page of players with one query", async () => {
      const a = await player("BatchA", "CB");
      const b = await player("BatchB", "RB");
      await appearance(a.id, { position: "CF" });
      const spy = jest.spyOn(prisma, "$queryRaw");
      const map = await PlayerModel.currentPositions([a.id, b.id]);
      expect(spy).toHaveBeenCalledTimes(1);
      spy.mockRestore();
      expect(map.get(a.id)).toBe("CF");
      expect(map.get(b.id)).toBe("RB");
    });
  });

  describe("GET /players", () => {
    let ids: string[];

    beforeAll(async () => {
      // Five players, all with default CB; three of them last played as CF.
      const created = await Promise.all(
        ["A", "B", "C", "D", "E"].map((n, i) => player(`List${n}`, "CB").then(async (p) => {
          await prisma.player.update({ where: { id: p.id }, data: { jerseyNumber: 60 + i } });
          return p;
        })),
      );
      ids = created.map((p) => p.id);
      for (const p of created.slice(0, 3)) {
        await appearance(p.id, { position: "CF", date: new Date(Date.UTC(2027, 0, 1)) });
      }
    });

    const list = (query: string) =>
      request(app).get(`/api/v1/players?search=${TAG}List&${query}`);

    it("returns currentPosition and keeps position as the default", async () => {
      const res = await list("limit=50");
      expect(res.status).toBe(200);
      const byId = new Map<string, any>(res.body.data.map((p: any) => [p.id, p]));
      expect(byId.get(ids[0]!).currentPosition).toBe("CF");
      expect(byId.get(ids[0]!).position).toBe("CB");
      expect(byId.get(ids[4]!).currentPosition).toBe("CB");
    });

    it("filters on the current position, not the default", async () => {
      const cf = await list("position=CF&limit=50");
      expect(cf.body.meta.total).toBe(3);
      const cb = await list("position=CB&limit=50");
      expect(cb.body.meta.total).toBe(2);
    });

    it("paginates the filtered set (total, totalPages, page contents)", async () => {
      const page1 = await list("position=CF&limit=2&page=1");
      const page2 = await list("position=CF&limit=2&page=2");
      expect(page1.body.data).toHaveLength(2);
      expect(page2.body.data).toHaveLength(1);
      expect(page1.body.meta).toMatchObject({ total: 3, totalPages: 2, page: 1, limit: 2 });
      expect(page2.body.meta).toMatchObject({ total: 3, totalPages: 2, page: 2 });
      const all = [...page1.body.data, ...page2.body.data].map((p: any) => p.id);
      expect(new Set(all).size).toBe(3);
    });

    it("orders the roster by the current position's group", async () => {
      const res = await list("limit=50");
      const groups = res.body.data.map((p: any) => p.currentPosition);
      const firstCb = groups.indexOf("CB");
      const lastCf = groups.lastIndexOf("CF");
      expect(lastCf).toBeGreaterThan(-1);
      expect(firstCb).toBeGreaterThan(-1);
      expect(firstCb).toBeLessThan(lastCf); // defenders (CB) come before forwards (CF)
    });
  });

  describe("GET /players/:id", () => {
    it("returns currentPosition", async () => {
      const p = await player("Detail", "CB");
      await appearance(p.id, { position: "GK" });
      const res = await request(app).get(`/api/v1/players/${p.id}`);
      expect(res.status).toBe(200);
      expect(res.body.data.currentPosition).toBe("GK");
      expect(res.body.data.position).toBe("CB");
    });
  });
});
