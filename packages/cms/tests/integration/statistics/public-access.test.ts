/**
 * Integration test (spec 028): the six team/rival statistics endpoints follow
 * the `features.statisticsPublic` flag (default on), and no mutating route
 * becomes public. Requires TEST_DATABASE_URL pointing at a test PostgreSQL database.
 */
import request from "supertest";
import jwt from "jsonwebtoken";
import { createApp } from "../../../src/config/server";
import { prisma } from "../../../src/config/database";
import { AppSettingKey } from "@ministrosfc/shared";

jest.mock("../../../src/middleware/rate-limiter", () => ({
  authLimiter: (_req: any, _res: any, next: any) => next(),
  registerLimiter: (_req: any, _res: any, next: any) => next(),
  apiLimiter: (_req: any, _res: any, next: any) => next(),
}));

const SECRET =
  "test-secret-key-at-least-64-chars-long-for-test-suite-only-do-not-use";
const FLAG = AppSettingKey.FEATURE_STATISTICS_PUBLIC;
const app = createApp();
const PRIVATE_FIELDS = ["email", "userId", "phone", "passwordHash"];

let rivalId: string;
let playerId: string;
let userToken: string;

const endpoints = () => [
  "/api/v1/statistics/team/summary",
  "/api/v1/statistics/team/by-year",
  "/api/v1/statistics/team/by-tournament",
  "/api/v1/statistics/team/by-rival",
  `/api/v1/statistics/team/rivals/${rivalId}`,
  `/api/v1/statistics/players/${playerId}/rivals`,
];

async function setFlag(value: boolean | null) {
  await prisma.appSetting.deleteMany({ where: { key: FLAG } });
  if (value !== null) {
    await prisma.appSetting.create({ data: { key: FLAG, value } });
  }
}

describe("Statistics access follows the feature flag (integration)", () => {
  beforeAll(async () => {
    const rival = await prisma.opponentTeam.create({
      data: { name: `Rival access ${Date.now()}` },
    });
    rivalId = rival.id;
    const player = await prisma.player.create({
      data: { firstName: "Access", lastName: `Player${Date.now()}`, status: "ACTIVE" },
    });
    playerId = player.id;
    userToken = jwt.sign({ userId: player.id, role: "PLAYER" }, SECRET, {
      expiresIn: "1h",
    });
  });

  afterEach(async () => {
    await setFlag(null);
  });

  afterAll(async () => {
    await prisma.appSetting.deleteMany({ where: { key: FLAG } });
    await prisma.player.deleteMany({ where: { id: playerId } });
    await prisma.opponentTeam.deleteMany({ where: { id: rivalId } });
  });

  describe.each([
    ["no stored row (default on)", null],
    ["stored true", true],
  ])("flag on: %s", (_label, stored) => {
    beforeEach(async () => setFlag(stored as boolean | null));

    it("serves every endpoint to an anonymous caller", async () => {
      for (const url of endpoints()) {
        const res = await request(app).get(url);
        expect({ url, status: res.status }).toEqual({ url, status: 200 });
      }
    });

    it("caches the anonymous responses publicly for 5 minutes", async () => {
      for (const url of endpoints()) {
        const res = await request(app).get(url);
        expect(res.headers["cache-control"]).toBe("public, max-age=300");
      }
    });

    it("still serves an authenticated caller", async () => {
      for (const url of endpoints()) {
        const res = await request(app)
          .get(url)
          .set("Authorization", `Bearer ${userToken}`);
        expect({ url, status: res.status }).toEqual({ url, status: 200 });
      }
    });

    it("exposes no private profile fields", async () => {
      for (const url of endpoints()) {
        const body = JSON.stringify((await request(app).get(url)).body);
        for (const field of PRIVATE_FIELDS) {
          expect({ url, field, leaked: body.includes(`"${field}"`) }).toEqual({
            url,
            field,
            leaked: false,
          });
        }
      }
    });
  });

  describe("flag off: stored false", () => {
    beforeEach(async () => setFlag(false));

    it("refuses an anonymous caller with 401 on every endpoint", async () => {
      for (const url of endpoints()) {
        const res = await request(app).get(url);
        expect({ url, status: res.status }).toEqual({ url, status: 401 });
      }
    });

    it("still serves an authenticated caller, cached privately", async () => {
      for (const url of endpoints()) {
        const res = await request(app)
          .get(url)
          .set("Authorization", `Bearer ${userToken}`);
        expect({ url, status: res.status }).toEqual({ url, status: 200 });
        expect(res.headers["cache-control"]).toBe("private, max-age=300");
      }
    });

    it("reopens as soon as an admin turns the flag back on", async () => {
      await setFlag(true);
      expect((await request(app).get(endpoints()[0]!)).status).toBe(200);
    });
  });

  describe("endpoints that were already public are unaffected by the flag", () => {
    it.each([null, false])("serves /players, /top-scorers and /years anonymously with flag %p", async (stored) => {
      await setFlag(stored);
      for (const url of [
        "/api/v1/statistics/players",
        "/api/v1/statistics/top-scorers",
        "/api/v1/statistics/years",
      ]) {
        expect((await request(app).get(url)).status).toBe(200);
      }
    });
  });

  describe("mutating routes stay protected (flag on)", () => {
    beforeEach(async () => setFlag(true));
    const id = "00000000-0000-4000-8000-000000000000";

    it.each([
      ["post", "/api/v1/players"],
      ["patch", `/api/v1/players/${id}`],
      ["delete", `/api/v1/players/${id}`],
      ["post", "/api/v1/games"],
      ["patch", `/api/v1/games/${id}`],
      ["delete", `/api/v1/games/${id}`],
      ["post", "/api/v1/tournaments"],
      ["patch", `/api/v1/tournaments/${id}`],
      ["delete", `/api/v1/tournaments/${id}`],
      ["patch", `/api/v1/settings/${FLAG}`],
    ] as const)("anonymous %s %s is refused", async (method, url) => {
      const res = await request(app)[method](url).send({});
      expect({ method, url, status: res.status }).toEqual({ method, url, status: 401 });
    });

    it("a non-admin cannot change the flag", async () => {
      const res = await request(app)
        .patch(`/api/v1/settings/${FLAG}`)
        .set("Authorization", `Bearer ${userToken}`)
        .send({ value: false });
      expect(res.status).toBe(403);
    });

    it("statistics routes accept no write methods at all", async () => {
      for (const method of ["post", "put", "patch", "delete"] as const) {
        const res = await request(app)[method](endpoints()[0]!).send({});
        expect([401, 404, 405]).toContain(res.status);
      }
    });
  });
});
