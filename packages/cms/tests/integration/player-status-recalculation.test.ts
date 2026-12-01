/**
 * Integration test (spec 025, US1): a game turning COMPLETED recalculates the
 * status of every AUTO registered player.
 * Requires: TEST_DATABASE_URL pointing at a test PostgreSQL database
 */
import request from "supertest";
import jwt from "jsonwebtoken";
import { createApp } from "../../src/config/server";
import { prisma } from "../../src/config/database";
import { runGameStatusTransitions } from "../../src/jobs/GameStatusTransitionJob";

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
const DAY = 86_400_000;
const BASE = Date.UTC(2034, 0, 1, 15);
let seq = 0;
let opponentId: string;

async function reset() {
  await prisma.gameParticipant.deleteMany();
  await prisma.game.deleteMany();
  await prisma.player.deleteMany();
  await prisma.opponentTeam.deleteMany();
  await prisma.appSetting.deleteMany();
}

async function game(week: number, status: string) {
  const date = new Date(BASE + week * 7 * DAY);
  return prisma.game.create({
    data: {
      opponentTeamId: opponentId,
      date,
      endDate: new Date(date.getTime() + 3_600_000),
      slug: `psr-${week}-${seq++}`,
      status: status as never,
    },
  });
}

async function player(status: "ACTIVE" | "INACTIVE") {
  return prisma.player.create({
    data: { firstName: "P", lastName: `R${seq++}`, status, statusMode: "AUTO" },
  });
}

const play = (gameId: string, playerId: string) =>
  prisma.gameParticipant.create({
    data: { gameId, playerId, confirmationStatus: "CONFIRMED" },
  });

const statusOf = async (id: string) =>
  (await prisma.player.findUniqueOrThrow({ where: { id } })).status;

const complete = (id: string, body: object = { status: "COMPLETED" }) =>
  request(app)
    .patch(`/api/v1/games/${id}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send(body);

describe("Player status recalculation on game completion (integration)", () => {
  beforeEach(async () => {
    await reset();
    opponentId = (await prisma.opponentTeam.create({ data: { name: `Rival ${Date.now()}` } })).id;
  });
  afterAll(reset);

  it("completing a game applies the rule (2 of 4 => ACTIVE, 1 of 4 => INACTIVE)", async () => {
    const two = await player("INACTIVE");
    const one = await player("ACTIVE");
    const g1 = await game(1, "COMPLETED");
    const g2 = await game(2, "COMPLETED");
    const g3 = await game(3, "COMPLETED");
    const g4 = await game(4, "IN_PROGRESS");
    await play(g1.id, two.id);
    await play(g2.id, one.id);
    await play(g4.id, two.id);
    void g3;

    const res = await complete(g4.id); // no scores sent

    expect(res.status).toBe(200);
    expect(await statusOf(two.id)).toBe("ACTIVE");
    expect(await statusOf(one.id)).toBe("INACTIVE");
  });

  it("a player who just reached the minimum with the new game becomes ACTIVE", async () => {
    const p = await player("INACTIVE");
    const g1 = await game(1, "COMPLETED");
    const g2 = await game(2, "SCHEDULED");
    await play(g1.id, p.id);
    await play(g2.id, p.id);

    await complete(g2.id);

    expect(await statusOf(p.id)).toBe("ACTIVE");
  });

  it.each(["SCHEDULED", "IN_PROGRESS", "CANCELLED"])(
    "moving a game to %s does not recalculate",
    async (status) => {
      const p = await player("ACTIVE"); // would become INACTIVE if recalculated
      const g = await game(1, status === "SCHEDULED" ? "IN_PROGRESS" : "SCHEDULED");

      const res = await complete(g.id, { status });

      expect(res.status).toBe(200);
      expect(await statusOf(p.id)).toBe("ACTIVE");
    },
  );

  it("running the recalculation twice changes nothing the second time", async () => {
    const p = await player("INACTIVE");
    const g1 = await game(1, "COMPLETED");
    const g2 = await game(2, "IN_PROGRESS");
    await play(g1.id, p.id);
    await play(g2.id, p.id);
    await complete(g2.id);
    const before = (await prisma.player.findUniqueOrThrow({ where: { id: p.id } })).updatedAt;

    await complete(g2.id); // already completed: no trigger
    const after = (await prisma.player.findUniqueOrThrow({ where: { id: p.id } })).updatedAt;

    expect(after.getTime()).toBe(before.getTime());
  });

  it("the scheduled job recalculates once after the games it completes", async () => {
    const p = await player("INACTIVE");
    const g1 = await game(1, "COMPLETED");
    const past = new Date(Date.now() - 2 * 3_600_000);
    const g2 = await prisma.game.create({
      data: {
        opponentTeamId: opponentId,
        date: new Date(past.getTime() - 3_600_000),
        endDate: past,
        slug: `psr-job-${seq++}`,
        status: "IN_PROGRESS",
      },
    });
    await play(g1.id, p.id);
    await play(g2.id, p.id);

    await runGameStatusTransitions();

    expect((await prisma.game.findUniqueOrThrow({ where: { id: g2.id } })).status).toBe("COMPLETED");
    expect(await statusOf(p.id)).toBe("ACTIVE");
  });
});
