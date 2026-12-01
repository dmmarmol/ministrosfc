/**
 * Integration test (spec 025, US5): statusMode never leaves the admin panel.
 * Anonymous and PLAYER/DT callers never see it; EDITOR and ADMIN do; status
 * filters work on the resulting status for both modes.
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
const token = (role: string) =>
  jwt.sign({ userId: "00000000-0000-4000-8000-000000000001", role }, SECRET, {
    expiresIn: "1h",
  });
const app = createApp();
let autoId: string;
let pinnedId: string;
let gameId: string;

const asRole = (path: string, role?: string) => {
  const req = request(app).get(path);
  return role ? req.set("Authorization", `Bearer ${token(role)}`) : req;
};
const leaks = (body: unknown) => JSON.stringify(body).includes("statusMode");

describe("statusMode visibility (integration)", () => {
  beforeAll(async () => {
    await prisma.gameParticipant.deleteMany();
    await prisma.game.deleteMany();
    await prisma.player.deleteMany();
    await prisma.opponentTeam.deleteMany();
    const auto = await prisma.player.create({
      data: { firstName: "Auto", lastName: "Visible", status: "INACTIVE", statusMode: "AUTO" },
    });
    const pinned = await prisma.player.create({
      data: { firstName: "Fijo", lastName: "Visible", status: "INACTIVE", statusMode: "MANUAL" },
    });
    autoId = auto.id;
    pinnedId = pinned.id;
    const opponent = await prisma.opponentTeam.create({ data: { name: `Rival ${Date.now()}` } });
    const date = new Date(Date.UTC(2037, 0, 1, 15));
    const game = await prisma.game.create({
      data: {
        opponentTeamId: opponent.id,
        date,
        endDate: new Date(date.getTime() + 3_600_000),
        slug: `vis-${Date.now()}`,
        status: "COMPLETED",
      },
    });
    gameId = game.id;
    await prisma.gameParticipant.create({
      data: { gameId, playerId: autoId, confirmationStatus: "CONFIRMED" },
    });
  });

  afterAll(async () => {
    await prisma.gameParticipant.deleteMany();
    await prisma.game.deleteMany();
    await prisma.player.deleteMany();
    await prisma.opponentTeam.deleteMany();
  });

  describe.each([[undefined], ["PLAYER"], ["DT"]])("as %s", (role) => {
    it("GET /players has no statusMode", async () => {
      const res = await asRole("/api/v1/players?status=ALL", role);
      expect(res.status).toBe(role === undefined ? 200 : 200);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(leaks(res.body)).toBe(false);
    });

    it("GET /players/:id has no statusMode", async () => {
      const res = await asRole(`/api/v1/players/${autoId}`, role);
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(autoId);
      expect(leaks(res.body)).toBe(false);
    });

    it("game detail and participants embed players without statusMode", async () => {
      const detail = await asRole(`/api/v1/games/${gameId}`, role);
      expect(detail.status).toBe(200);
      expect(JSON.stringify(detail.body)).toContain("Visible"); // players are embedded
      expect(leaks(detail.body)).toBe(false);

      const participants = await asRole(`/api/v1/games/${gameId}/participants`, role);
      expect(participants.status).toBe(200);
      expect(leaks(participants.body)).toBe(false);
    });
  });

  describe.each([["EDITOR"], ["ADMIN"]])("as %s", (role) => {
    it("GET /players/:id includes statusMode", async () => {
      const res = await asRole(`/api/v1/players/${autoId}`, role);
      expect(res.body.data.statusMode).toBe("AUTO");
    });

    it("GET /players includes statusMode", async () => {
      const res = await asRole("/api/v1/players?status=ALL", role);
      const modes = Object.fromEntries(res.body.data.map((p: any) => [p.id, p.statusMode]));
      expect(modes[autoId]).toBe("AUTO");
      expect(modes[pinnedId]).toBe("MANUAL");
    });
  });

  it("responses vary on Authorization so a shared cache cannot mix roles", async () => {
    const res = await asRole("/api/v1/players?status=ALL", "ADMIN");
    expect(res.headers.vary).toMatch(/Authorization/i);
  });

  it("filters by the resulting status for both modes", async () => {
    const res = await asRole("/api/v1/players?status=INACTIVE", "ADMIN");
    const ids = res.body.data.map((p: any) => p.id);
    expect(ids).toEqual(expect.arrayContaining([autoId, pinnedId]));
  });
});
