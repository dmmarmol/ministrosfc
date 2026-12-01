/**
 * Integration test (spec 025): every player-creation site sets statusMode from
 * playerType (registered = AUTO, guest = MANUAL) and AppSetting stores JSON.
 * Requires: TEST_DATABASE_URL pointing at a test PostgreSQL database
 */
import request from "supertest";
import jwt from "jsonwebtoken";
import { createApp } from "../../src/config/server";
import { prisma } from "../../src/config/database";
import { GameParticipantModel } from "../../src/models/GameParticipant";
import { ParticipationService } from "../../src/services/ParticipationService";

jest.mock("../../src/middleware/rate-limiter", () => ({
  authLimiter: (_req: any, _res: any, next: any) => next(),
  registerLimiter: (_req: any, _res: any, next: any) => next(),
  apiLimiter: (_req: any, _res: any, next: any) => next(),
}));

const SECRET =
  "test-secret-key-at-least-64-chars-long-for-test-suite-only-do-not-use";
const adminToken = jwt.sign(
  { userId: "00000000-0000-4000-8000-000000000001", role: "ADMIN" },
  SECRET,
  { expiresIn: "1h" },
);

const app = createApp();

describe("statusMode at every player-creation site (integration)", () => {
  afterAll(async () => {
    await prisma.appSetting.deleteMany();
  });

  it("admin creates a registered player => statusMode AUTO", async () => {
    const res = await request(app)
      .post("/api/v1/players")
      .set("Authorization", `Bearer ${adminToken}`)
      .field("firstName", "Auto")
      .field("lastName", `Registrado${Date.now()}`);
    expect(res.status).toBe(201);
    const row = await prisma.player.findUnique({ where: { id: res.body.data.id } });
    expect(row?.statusMode).toBe("AUTO");
  });

  it("admin creates a guest player => statusMode MANUAL", async () => {
    const res = await request(app)
      .post("/api/v1/players")
      .set("Authorization", `Bearer ${adminToken}`)
      .field("firstName", "Manual")
      .field("lastName", `Invitado${Date.now()}`)
      .field("playerType", "GUEST");
    expect(res.status).toBe(201);
    const row = await prisma.player.findUnique({ where: { id: res.body.data.id } });
    expect(row?.statusMode).toBe("MANUAL");
  });

  it("GameParticipantModel.createGuestPlayer => statusMode MANUAL", async () => {
    const host = await prisma.player.create({
      data: { firstName: "Anfitrion", lastName: `Modelo${Date.now()}` },
    });
    const guest = await GameParticipantModel.createGuestPlayer("Amigo de Anfitrion", host.id);
    expect(guest.statusMode).toBe("MANUAL");
  });

  it("guest signup through ParticipationService => statusMode MANUAL", async () => {
    const host = await prisma.player.create({
      data: { firstName: "Anfitrion", lastName: `Signup${Date.now()}` },
    });
    const user = await prisma.user.create({
      data: {
        email: `host-${Date.now()}@example.test`,
        passwordHash: "x",
        firstName: "Host",
        lastName: "User",
        role: "PLAYER",
        playerId: host.id,
      },
    });
    const opponent = await prisma.opponentTeam.create({ data: { name: `Rival ${Date.now()}` } });
    const date = new Date(Date.UTC(2032, 0, 1, 15));
    const game = await prisma.game.create({
      data: {
        opponentTeamId: opponent.id,
        date,
        endDate: new Date(date.getTime() + 3_600_000),
        slug: `status-mode-${Date.now()}`,
        status: "SCHEDULED",
      },
    });

    const { entry } = await ParticipationService.signupParticipant(game.id, user.id, {
      mode: "guest",
      firstName: "Amigo",
      lastName: "Nuevo",
    } as any);

    const guest = await prisma.player.findFirst({
      where: { invitedById: host.id, playerType: "GUEST" },
    });
    expect(entry).toBeDefined();
    expect(guest?.statusMode).toBe("MANUAL");
  });

  it("AppSetting round-trips a JSON value", async () => {
    await prisma.appSetting.create({ data: { key: "test.json", value: { a: [1, 2] } } });
    const row = await prisma.appSetting.findUnique({ where: { key: "test.json" } });
    expect(row?.value).toEqual({ a: [1, 2] });
  });
});
