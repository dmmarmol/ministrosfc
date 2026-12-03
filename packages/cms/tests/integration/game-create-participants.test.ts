/**
 * Integration test (spec 029): a game is saved together with its lineup.
 *  - POST  /games   with `participants`
 *  - PATCH /games/:id with the full desired `participants`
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

const app = createApp();
const UNKNOWN = "11111111-1111-4111-8111-111111111111";

describe("Game with its lineup in one save (integration)", () => {
  let opponentTeamId: string;
  let forwardId: string; // default CF
  let keeperId: string; // default GK
  let noDefaultId: string;
  const createdGameIds: string[] = [];

  const post = (body: object, role = "EDITOR") =>
    request(app)
      .post("/api/v1/games")
      .set("Authorization", `Bearer ${sign(role)}`)
      .send({
        opponentTeamId,
        date: "2031-03-01T18:00:00-03:00",
        competitionType: "FRIENDLY",
        ...body,
      });

  const patch = (id: string, body: object, role = "EDITOR") =>
    request(app)
      .patch(`/api/v1/games/${id}`)
      .set("Authorization", `Bearer ${sign(role)}`)
      .send(body);

  const stored = (gameId: string) =>
    prisma.gameParticipant.findMany({ where: { gameId }, orderBy: { playerId: "asc" } });

  beforeAll(async () => {
    const opponent = await prisma.opponentTeam.create({
      data: { name: `Lineup Opponent ${Date.now()}` },
    });
    opponentTeamId = opponent.id;
    forwardId = (await prisma.player.create({ data: { firstName: "Del", lastName: "Antero", position: "CF" } })).id;
    keeperId = (await prisma.player.create({ data: { firstName: "Ar", lastName: "Quero", position: "GK" } })).id;
    noDefaultId = (await prisma.player.create({ data: { firstName: "Sin", lastName: "Posicion" } })).id;
  });

  afterAll(async () => {
    await prisma.gameParticipant.deleteMany({ where: { gameId: { in: createdGameIds } } });
    await prisma.game.deleteMany({ where: { id: { in: createdGameIds } } });
    await prisma.player.deleteMany({ where: { id: { in: [forwardId, keeperId, noDefaultId] } } });
    await prisma.opponentTeam.delete({ where: { id: opponentTeamId } }).catch(() => undefined);
  });

  describe("POST /games", () => {
    it("creates the game and its participants together (EDITOR), defaulting the position", async () => {
      const res = await post({
        participants: [
          { playerId: forwardId },
          { playerId: keeperId, position: "CB", goalsScored: 0, assists: 1 },
        ],
      });
      expect(res.status).toBe(201);
      createdGameIds.push(res.body.data.id);
      expect(res.body.data.participants).toHaveLength(2);

      const rows = await stored(res.body.data.id);
      const byPlayer = Object.fromEntries(rows.map((r) => [r.playerId, r]));
      expect(byPlayer[forwardId]).toMatchObject({ position: "CF", confirmationStatus: "CONFIRMED" });
      expect(byPlayer[keeperId]).toMatchObject({ position: "CB", assists: 1 });
    });

    it("creates a game without participants exactly as before", async () => {
      const res = await post({});
      expect(res.status).toBe(201);
      createdGameIds.push(res.body.data.id);
      expect(res.body.data.participants).toEqual([]);
    });

    it("stores nothing when a picked player does not exist", async () => {
      const before = await prisma.game.count({ where: { opponentTeamId } });
      const res = await post({ participants: [{ playerId: forwardId }, { playerId: UNKNOWN }] });
      expect(res.status).toBe(400);
      expect(await prisma.game.count({ where: { opponentTeamId } })).toBe(before);
    });

    it("rejects duplicate players, more players than the cap and bad stats with 400", async () => {
      expect((await post({ participants: [{ playerId: forwardId }, { playerId: forwardId }] })).status).toBe(400);
      expect(
        (await post({ maxPlayers: 1, participants: [{ playerId: forwardId }, { playerId: keeperId }] })).status,
      ).toBe(400);
      expect((await post({ participants: [{ playerId: forwardId, goalsScored: 1.5 }] })).status).toBe(400);
      expect((await post({ participants: [{ playerId: forwardId, assists: -1 }] })).status).toBe(400);
    });
  });

  describe("PATCH /games/:id", () => {
    let gameId: string;
    beforeAll(async () => {
      const res = await post({ participants: [{ playerId: forwardId }, { playerId: keeperId }] });
      gameId = res.body.data.id;
      createdGameIds.push(gameId);
    });

    it("makes the stored lineup exactly the one sent (add, remove, update) in one request (EDITOR)", async () => {
      const res = await patch(gameId, {
        participants: [
          { playerId: forwardId, position: "RB", goalsScored: 0, yellowCards: 1 },
          { playerId: noDefaultId },
        ],
      });
      expect(res.status).toBe(200);
      const rows = await stored(gameId);
      expect(rows.map((r) => r.playerId).sort()).toEqual([forwardId, noDefaultId].sort());
      const forward = rows.find((r) => r.playerId === forwardId)!;
      expect(forward).toMatchObject({ position: "RB", yellowCards: 1 });
      expect(rows.find((r) => r.playerId === noDefaultId)!.position).toBeNull();
    });

    it("leaves the lineup untouched when participants is absent", async () => {
      const res = await patch(gameId, { notes: "sin cambios en el plantel" });
      expect(res.status).toBe(200);
      expect(await stored(gameId)).toHaveLength(2);
    });

    it("removes everyone for an empty list", async () => {
      const res = await patch(gameId, { participants: [] });
      expect(res.status).toBe(200);
      expect(await stored(gameId)).toHaveLength(0);
    });

    it("rejects a lineup above the cap and keeps the stored one", async () => {
      // changing the cap itself is an admin field (existing rule)
      const first = await patch(gameId, { maxPlayers: 1, participants: [{ playerId: forwardId }] }, "ADMIN");
      expect(first.status).toBe(200);
      expect(first.body.data.maxPlayers).toBe(1);
      const res = await patch(gameId, { participants: [{ playerId: forwardId }, { playerId: keeperId }] });
      expect(res.status).toBe(400);
      expect(await stored(gameId)).toHaveLength(1);
    });
  });

  describe("scores (spec 029)", () => {
    it.each(["ADMIN", "EDITOR"])("lets %s create a game with both scores", async (role) => {
      const res = await post({ homeTeamScore: 3, awayTeamScore: 1 }, role);
      expect(res.status).toBe(201);
      createdGameIds.push(res.body.data.id);
      expect(res.body.data).toMatchObject({ homeTeamScore: 3, awayTeamScore: 1 });
    });

    it("rejects negative and non-integer scores with 400", async () => {
      expect((await post({ homeTeamScore: -1 })).status).toBe(400);
      expect((await post({ awayTeamScore: 1.5 })).status).toBe(400);
    });

    it("rejects player goals above the team score, and goals without a team score", async () => {
      expect(
        (await post({ homeTeamScore: 1, participants: [{ playerId: forwardId, goalsScored: 2 }] })).status,
      ).toBe(400);
      expect((await post({ participants: [{ playerId: forwardId, goalsScored: 1 }] })).status).toBe(400);
    });

    it("accepts fewer player goals than the team score (scorers unknown)", async () => {
      const res = await post({ homeTeamScore: 3, participants: [{ playerId: forwardId, goalsScored: 2 }] });
      expect(res.status).toBe(201);
      createdGameIds.push(res.body.data.id);
    });

    it("lets an EDITOR update and clear the score but not the status", async () => {
      const created = await post({ homeTeamScore: 2 });
      const id = created.body.data.id;
      createdGameIds.push(id);
      expect((await patch(id, { homeTeamScore: 4, awayTeamScore: 0 })).status).toBe(200);
      expect((await patch(id, { homeTeamScore: null, awayTeamScore: null })).body.data.homeTeamScore).toBeNull();
      expect((await patch(id, { status: "COMPLETED" })).status).toBe(403);
    });

    it("checks a lineup-only update against the stored team score", async () => {
      const created = await post({ homeTeamScore: 1, participants: [{ playerId: forwardId, goalsScored: 1 }] });
      const id = created.body.data.id;
      createdGameIds.push(id);
      const tooMany = await patch(id, { participants: [{ playerId: forwardId, goalsScored: 2 }] });
      expect(tooMany.status).toBe(400);
      expect((await stored(id))[0]!.goalsScored).toBe(1);
    });
  });
});
