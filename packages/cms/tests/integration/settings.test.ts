/**
 * Integration test (spec 025, US3): /api/v1/settings (Admin only).
 * Requires: TEST_DATABASE_URL pointing at a test PostgreSQL database
 */
import request from "supertest";
import jwt from "jsonwebtoken";
import { createApp } from "../../src/config/server";
import { prisma } from "../../src/config/database";
import { PlayerStatusService } from "../../src/services/PlayerStatusService";
import { AppSettingKey } from "@ministrosfc/shared";

jest.mock("../../src/middleware/rate-limiter", () => ({
  authLimiter: (_req: any, _res: any, next: any) => next(),
  registerLimiter: (_req: any, _res: any, next: any) => next(),
  apiLimiter: (_req: any, _res: any, next: any) => next(),
}));

const SECRET =
  "test-secret-key-at-least-64-chars-long-for-test-suite-only-do-not-use";
const KEY = AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES;
const DAY = 86_400_000;
const BASE = Date.UTC(2036, 0, 1, 15);
const MESSAGE =
  "La cantidad mínima de partidos debe ser un número entero entre 1 y 4.";
const app = createApp();
let adminId: string;
let seq = 0;
let opponentId: string;

const token = (role: string, userId = adminId) =>
  jwt.sign({ userId, role }, SECRET, { expiresIn: "1h" });

async function reset() {
  await prisma.appSetting.deleteMany();
  await prisma.gameParticipant.deleteMany();
  await prisma.game.deleteMany();
  await prisma.player.deleteMany();
  await prisma.opponentTeam.deleteMany();
}

const get = (role?: string) => {
  const req = request(app).get("/api/v1/settings");
  return role ? req.set("Authorization", `Bearer ${token(role)}`) : req;
};
const patch = (key: string, body: object, role = "ADMIN") =>
  request(app)
    .patch(`/api/v1/settings/${key}`)
    .set("Authorization", `Bearer ${token(role)}`)
    .send(body);

describe("Settings (integration)", () => {
  beforeAll(async () => {
    const admin = await prisma.user.create({
      data: {
        email: `settings-admin-${Date.now()}@example.test`,
        passwordHash: "x",
        firstName: "Admin",
        lastName: "Settings",
        role: "ADMIN",
      },
    });
    adminId = admin.id;
  });

  beforeEach(async () => {
    await reset();
    opponentId = (await prisma.opponentTeam.create({ data: { name: `Rival ${Date.now()}` } })).id;
  });

  afterAll(async () => {
    await reset();
    await prisma.user.deleteMany({ where: { id: adminId } });
  });

  describe("access", () => {
    it("is 401 without a token", async () => {
      expect((await get()).status).toBe(401);
    });

    it.each(["EDITOR", "DT", "PLAYER"])("is 403 for %s on GET and PATCH", async (role) => {
      expect((await get(role)).status).toBe(403);
      expect((await patch(KEY, { value: 3 }, role)).status).toBe(403);
    });
  });

  describe("GET /settings", () => {
    it("lists the registry with the default when nothing is stored", async () => {
      const res = await get("ADMIN");
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([
        expect.objectContaining({
          key: KEY,
          type: "integer",
          value: 2,
          default: 2,
          min: 1,
          max: 4,
          isDefault: true,
          updatedAt: null,
        }),
      ]);
    });

    it("returns the stored value after a save", async () => {
      await patch(KEY, { value: 3 });
      const res = await get("ADMIN");
      expect(res.body.data[0]).toMatchObject({ value: 3, isDefault: false });
      expect(res.body.data[0].updatedAt).not.toBeNull();
    });
  });

  describe("PATCH /settings/:key", () => {
    it("stores the value, recalculates AUTO players and leaves pinned ones alone", async () => {
      const auto = await prisma.player.create({
        data: { firstName: "A", lastName: `Auto${seq++}`, status: "ACTIVE", statusMode: "AUTO" },
      });
      const pinned = await prisma.player.create({
        data: { firstName: "P", lastName: `Pin${seq++}`, status: "ACTIVE", statusMode: "MANUAL" },
      });
      for (const week of [1, 2]) {
        const date = new Date(BASE + week * 7 * DAY);
        const g = await prisma.game.create({
          data: {
            opponentTeamId: opponentId,
            date,
            endDate: new Date(date.getTime() + 3_600_000),
            slug: `set-${week}-${seq++}`,
            status: "COMPLETED",
          },
        });
        await prisma.gameParticipant.create({
          data: { gameId: g.id, playerId: auto.id, confirmationStatus: "CONFIRMED" },
        });
      }

      const res = await patch(KEY, { value: 3 }); // 2 appearances no longer enough

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ key: KEY, value: 3, isDefault: false });
      expect(res.body.recalculated).toEqual({ toActive: 0, toInactive: 1 });
      expect((await prisma.player.findUniqueOrThrow({ where: { id: auto.id } })).status).toBe("INACTIVE");
      expect((await prisma.player.findUniqueOrThrow({ where: { id: pinned.id } })).status).toBe("ACTIVE");
      expect((await prisma.appSetting.findUniqueOrThrow({ where: { key: KEY } })).updatedById).toBe(adminId);
    });

    it.each([[0], [5], [2.5], ["a"], [null], [-1]])("rejects %p with the Spanish message", async (value) => {
      const res = await patch(KEY, { value });
      expect(res.status).toBe(400);
      expect(res.body.message).toBe(MESSAGE);
      expect(await prisma.appSetting.count()).toBe(0);
    });

    it("rejects a missing value", async () => {
      const res = await patch(KEY, {});
      expect(res.status).toBe(400);
      expect(await prisma.appSetting.count()).toBe(0);
    });

    it("is 404 for an unknown key", async () => {
      const res = await patch("nope.unknown", { value: 2 });
      expect(res.status).toBe(404);
      expect(res.body.code).toBe("SETTING_NOT_FOUND");
    });

    it("rolls the stored value back when the recalculation fails", async () => {
      await patch(KEY, { value: 3 });
      const spy = jest
        .spyOn(PlayerStatusService, "recalculate")
        .mockRejectedValueOnce(new Error("db down"));

      const res = await patch(KEY, { value: 4 });
      spy.mockRestore();

      expect(res.status).toBe(500);
      expect((await prisma.appSetting.findUniqueOrThrow({ where: { key: KEY } })).value).toBe(3);
    });

    it("keeps the last write when two saves follow each other", async () => {
      await patch(KEY, { value: 1 });
      await patch(KEY, { value: 4 });
      expect((await get("ADMIN")).body.data[0].value).toBe(4);
    });
  });
});
