/**
 * Integration test (spec 025, US2): PATCH /api/v1/players/:id/status with
 * statusMode AUTO | MANUAL, plus "a pinned player survives a completed game".
 * Requires: TEST_DATABASE_URL pointing at a test PostgreSQL database
 */
import request from "supertest";
import jwt from "jsonwebtoken";
import { createApp } from "../../src/config/server";
import { prisma } from "../../src/config/database";
import { PlayerStatusService } from "../../src/services/PlayerStatusService";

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
const DAY = 86_400_000;
const BASE = Date.UTC(2035, 0, 1, 15);
const UNKNOWN = "11111111-1111-4111-8111-111111111111";
let seq = 0;
let opponentId: string;

async function reset() {
  await prisma.gameParticipant.deleteMany();
  await prisma.game.deleteMany();
  await prisma.player.deleteMany();
  await prisma.opponentTeam.deleteMany();
  await prisma.appSetting.deleteMany();
}

async function player(data: {
  status?: "ACTIVE" | "INACTIVE";
  statusMode?: "AUTO" | "MANUAL";
  playerType?: "REGISTERED" | "GUEST";
}) {
  return prisma.player.create({
    data: {
      firstName: "P",
      lastName: `S${seq++}`,
      status: data.status ?? "ACTIVE",
      statusMode: data.statusMode ?? "AUTO",
      playerType: data.playerType ?? "REGISTERED",
    },
  });
}

async function game(week: number, status = "COMPLETED") {
  const date = new Date(BASE + week * 7 * DAY);
  return prisma.game.create({
    data: {
      opponentTeamId: opponentId,
      date,
      endDate: new Date(date.getTime() + 3_600_000),
      slug: `pse-${week}-${seq++}`,
      status: status as never,
    },
  });
}

const play = (gameId: string, playerId: string) =>
  prisma.gameParticipant.create({
    data: { gameId, playerId, confirmationStatus: "CONFIRMED" },
  });

const patchStatus = (id: string, body: object, role = "ADMIN") =>
  request(app)
    .patch(`/api/v1/players/${id}/status`)
    .set("Authorization", `Bearer ${token(role)}`)
    .send(body);

const row = (id: string) => prisma.player.findUniqueOrThrow({ where: { id } });

describe("PATCH /players/:id/status (integration)", () => {
  beforeEach(async () => {
    await reset();
    opponentId = (await prisma.opponentTeam.create({ data: { name: `Rival ${Date.now()}` } })).id;
  });
  afterAll(reset);

  it.each(["ADMIN", "EDITOR"])("%s pins ACTIVE and INACTIVE (MANUAL)", async (role) => {
    const p = await player({ statusMode: "AUTO" });

    const inactive = await patchStatus(p.id, { statusMode: "MANUAL", status: "INACTIVE" }, role);
    expect(inactive.status).toBe(200);
    expect(inactive.body.data).toMatchObject({ status: "INACTIVE", statusMode: "MANUAL" });

    const active = await patchStatus(p.id, { statusMode: "MANUAL", status: "ACTIVE" }, role);
    expect(active.body.data).toMatchObject({ status: "ACTIVE", statusMode: "MANUAL" });
    expect(await row(p.id)).toMatchObject({ status: "ACTIVE", statusMode: "MANUAL" });
  });

  it("AUTO recalculates immediately and returns the resulting status", async () => {
    const p = await player({ status: "INACTIVE", statusMode: "MANUAL" });
    await play((await game(1)).id, p.id);
    await play((await game(2)).id, p.id);

    const res = await patchStatus(p.id, { statusMode: "AUTO" });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: "ACTIVE", statusMode: "AUTO" });
  });

  it("AUTO without enough history leaves the player INACTIVE", async () => {
    const p = await player({ status: "ACTIVE", statusMode: "MANUAL" });
    const res = await patchStatus(p.id, { statusMode: "AUTO" });
    expect(res.body.data).toMatchObject({ status: "INACTIVE", statusMode: "AUTO" });
  });

  it("legacy { status } body is treated as MANUAL", async () => {
    const p = await player({ statusMode: "AUTO" });
    const res = await patchStatus(p.id, { status: "INACTIVE" });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: "INACTIVE", statusMode: "MANUAL" });
  });

  it("MANUAL without status is 400", async () => {
    const p = await player({});
    expect((await patchStatus(p.id, { statusMode: "MANUAL" })).status).toBe(400);
  });

  it("AUTO together with a status is 400", async () => {
    const p = await player({});
    expect((await patchStatus(p.id, { statusMode: "AUTO", status: "ACTIVE" })).status).toBe(400);
  });

  it("an empty body is 400", async () => {
    const p = await player({});
    expect((await patchStatus(p.id, {})).status).toBe(400);
  });

  it("AUTO for a guest is 422 PLAYER_STATUS_AUTO_NOT_ALLOWED and changes nothing", async () => {
    const g = await player({ playerType: "GUEST", statusMode: "MANUAL" });
    const res = await patchStatus(g.id, { statusMode: "AUTO" });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("PLAYER_STATUS_AUTO_NOT_ALLOWED");
    expect(await row(g.id)).toMatchObject({ statusMode: "MANUAL", status: "ACTIVE" });
  });

  it("DT can pin a guest but not a registered player, and never AUTO", async () => {
    const guest = await player({ playerType: "GUEST", statusMode: "MANUAL" });
    const registered = await player({});

    const ok = await patchStatus(guest.id, { statusMode: "MANUAL", status: "INACTIVE" }, "DT");
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe("INACTIVE");

    expect((await patchStatus(registered.id, { statusMode: "MANUAL", status: "INACTIVE" }, "DT")).status).toBe(403);
    expect((await patchStatus(guest.id, { statusMode: "AUTO" }, "DT")).status).toBe(422);
  });

  it("is 404 for an unknown player", async () => {
    expect((await patchStatus(UNKNOWN, { statusMode: "AUTO" })).status).toBe(404);
  });

  it("is 401 without a token and 403 for a PLAYER", async () => {
    const p = await player({});
    expect((await request(app).patch(`/api/v1/players/${p.id}/status`).send({ statusMode: "AUTO" })).status).toBe(401);
    expect((await patchStatus(p.id, { statusMode: "AUTO" }, "PLAYER")).status).toBe(403);
  });

  it("a failed recalculation returns 500 and leaves the mode unchanged", async () => {
    const p = await player({ status: "ACTIVE", statusMode: "MANUAL" });
    const spy = jest
      .spyOn(PlayerStatusService, "recalculate")
      .mockRejectedValueOnce(new Error("db down"));

    const res = await patchStatus(p.id, { statusMode: "AUTO" });
    spy.mockRestore();

    expect(res.status).toBe(500);
    expect(await row(p.id)).toMatchObject({ statusMode: "MANUAL", status: "ACTIVE" });
  });
});

describe("A pinned player survives a completed game (FR-007, SC-003)", () => {
  beforeEach(async () => {
    await reset();
    opponentId = (await prisma.opponentTeam.create({ data: { name: `Rival ${Date.now()}` } })).id;
  });
  afterAll(reset);

  it("MANUAL keeps its status while an AUTO player with the same history changes", async () => {
    const auto = await player({ status: "ACTIVE", statusMode: "AUTO" });
    const pinned = await player({ status: "ACTIVE", statusMode: "MANUAL" });
    const running = await game(1, "IN_PROGRESS"); // nobody played: both fail the rule

    const res = await request(app)
      .patch(`/api/v1/games/${running.id}`)
      .set("Authorization", `Bearer ${token("ADMIN")}`)
      .send({ status: "COMPLETED" });

    expect(res.status).toBe(200);
    expect((await row(auto.id)).status).toBe("INACTIVE");
    expect((await row(pinned.id)).status).toBe("ACTIVE");
  });
});
