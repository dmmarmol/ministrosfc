/**
 * Integration test (spec 026): per-game participant position.
 *  - PATCH /games/:gameId/participants/:participantId/position (editor guard)
 *  - POST  /games/:gameId/participants/:participantId (optional position)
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
const sign = (role: string, expiresIn: any = "1h") =>
  jwt.sign({ userId: "00000000-0000-4000-8000-000000000001", role }, SECRET, {
    expiresIn,
  });

const app = createApp();
const STATUSES = ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;
const UNKNOWN = "11111111-1111-4111-8111-111111111111";

describe("Participant position (integration)", () => {
  let opponentTeamId: string;
  let forwardId: string; // default CF
  let noDefaultId: string;
  const games: Record<string, { id: string; participantId: string }> = {};
  let otherGameId: string;

  const patch = (gameId: string, participantId: string, body: unknown, token?: string) => {
    const req = request(app)
      .patch(`/api/v1/games/${gameId}/participants/${participantId}/position`)
      .send(body as object);
    return token ? req.set("Authorization", `Bearer ${token}`) : req;
  };

  const storedPosition = async (participantId: string) =>
    (await prisma.gameParticipant.findUnique({ where: { id: participantId } }))?.position;

  beforeAll(async () => {
    const opponent = await prisma.opponentTeam.create({
      data: { name: `Position Opponent ${Date.now()}` },
    });
    opponentTeamId = opponent.id;

    const forward = await prisma.player.create({
      data: { firstName: "Del", lastName: "Antero", position: "CF" },
    });
    forwardId = forward.id;
    const noDefault = await prisma.player.create({
      data: { firstName: "Sin", lastName: "Posicion" },
    });
    noDefaultId = noDefault.id;

    let day = 1;
    for (const status of STATUSES) {
      const date = new Date(Date.UTC(2031, 0, day++, 15, 0, 0));
      const game = await prisma.game.create({
        data: {
          opponentTeamId,
          date,
          endDate: new Date(date.getTime() + 3_600_000),
          slug: `pos-${status.toLowerCase()}-${Date.now()}`,
          status,
        },
      });
      const participant = await prisma.gameParticipant.create({
        data: { gameId: game.id, playerId: forwardId, position: "CF", confirmationStatus: "CONFIRMED" },
      });
      games[status] = { id: game.id, participantId: participant.id };
    }
    const otherDate = new Date(Date.UTC(2031, 1, 1, 15, 0, 0));
    const other = await prisma.game.create({
      data: {
        opponentTeamId,
        date: otherDate,
        endDate: new Date(otherDate.getTime() + 3_600_000),
        slug: `pos-other-${Date.now()}`,
      },
    });
    otherGameId = other.id;
  });

  describe("PATCH …/position", () => {
    it.each(STATUSES)("lets an EDITOR change the position in a %s game", async (status) => {
      const { id, participantId } = games[status]!;
      const res = await patch(id, participantId, { position: "GK" }, sign("EDITOR"));
      expect(res.status).toBe(200);
      expect(await storedPosition(participantId)).toBe("GK");
    });

    it("lets an ADMIN change the position and leaves other games untouched", async () => {
      const { id, participantId } = games.SCHEDULED!;
      const res = await patch(id, participantId, { position: "CB" }, sign("ADMIN"));
      expect(res.status).toBe(200);
      expect(await storedPosition(participantId)).toBe("CB");
      expect(await storedPosition(games.COMPLETED!.participantId)).toBe("GK");
    });

    it("clears the position with null", async () => {
      const { id, participantId } = games.IN_PROGRESS!;
      const res = await patch(id, participantId, { position: null }, sign("EDITOR"));
      expect(res.status).toBe(200);
      expect(await storedPosition(participantId)).toBeNull();
    });

    describe("token security", () => {
      // Fixtures are created in beforeAll, so resolve them lazily.
      let id = "";
      let participantId = "";
      let before: unknown;
      beforeEach(async () => {
        id = games.COMPLETED!.id;
        participantId = games.COMPLETED!.participantId;
        before = await storedPosition(participantId);
      });
      afterEach(async () => {
        expect(await storedPosition(participantId)).toBe(before);
      });

      it("401 without a token", async () => {
        expect((await patch(id, participantId, { position: "LB" })).status).toBe(401);
      });
      it("401 with a malformed token", async () => {
        expect((await patch(id, participantId, { position: "LB" }, "not-a-jwt")).status).toBe(401);
      });
      it("401 with a token signed by another secret", async () => {
        const forged = jwt.sign({ userId: "x", role: "ADMIN" }, "another-secret");
        expect((await patch(id, participantId, { position: "LB" }, forged)).status).toBe(401);
      });
      it("401 with an expired token", async () => {
        expect((await patch(id, participantId, { position: "LB" }, sign("ADMIN", -10))).status).toBe(401);
      });
      it("403 with a PLAYER token", async () => {
        expect((await patch(id, participantId, { position: "LB" }, sign("PLAYER"))).status).toBe(403);
      });
      it("403 with a DT token", async () => {
        expect((await patch(id, participantId, { position: "LB" }, sign("DT"))).status).toBe(403);
      });
    });

    it("400 for a value outside the Position enum", async () => {
      const { id, participantId } = games.SCHEDULED!;
      const res = await patch(id, participantId, { position: "STRIKER" }, sign("EDITOR"));
      expect(res.status).toBe(400);
      expect(await storedPosition(participantId)).toBe("CB");
    });

    it("400 when the body has no position", async () => {
      const { id, participantId } = games.SCHEDULED!;
      expect((await patch(id, participantId, {}, sign("EDITOR"))).status).toBe(400);
    });

    it("400 for an invalid participant id", async () => {
      const res = await patch(games.SCHEDULED!.id, "not-a-uuid", { position: "GK" }, sign("EDITOR"));
      expect(res.status).toBe(400);
    });

    it("404 for a participant that belongs to another game", async () => {
      const res = await patch(otherGameId, games.SCHEDULED!.participantId, { position: "GK" }, sign("EDITOR"));
      expect(res.status).toBe(404);
      expect(await storedPosition(games.SCHEDULED!.participantId)).toBe("CB");
    });

    it("404 for an unknown participant", async () => {
      const res = await patch(games.SCHEDULED!.id, UNKNOWN, { position: "GK" }, sign("EDITOR"));
      expect(res.status).toBe(404);
    });
  });

  describe("POST …/participants/:participantId (add with optional position)", () => {
    const add = (gameId: string, playerId: string, body?: unknown, token = sign("EDITOR")) => {
      const req = request(app)
        .post(`/api/v1/games/${gameId}/participants/${playerId}`)
        .set("Authorization", `Bearer ${token}`);
      return body === undefined ? req : req.send(body as object);
    };
    const appearance = (gameId: string, playerId: string) =>
      prisma.gameParticipant.findFirst({ where: { gameId, playerId } });

    it("seeds the player's default position when no body is sent", async () => {
      const g = await newGame();
      expect((await add(g, forwardId)).status).toBe(201);
      expect((await appearance(g, forwardId))?.position).toBe("CF");
    });

    it("uses the chosen position", async () => {
      const g = await newGame();
      expect((await add(g, forwardId, { position: "GK" })).status).toBe(201);
      expect((await appearance(g, forwardId))?.position).toBe("GK");
    });

    it("falls back to the default when position is null", async () => {
      const g = await newGame();
      expect((await add(g, forwardId, { position: null })).status).toBe(201);
      expect((await appearance(g, forwardId))?.position).toBe("CF");
    });

    it("stores no position for a player without default", async () => {
      const g = await newGame();
      expect((await add(g, noDefaultId)).status).toBe(201);
      expect((await appearance(g, noDefaultId))?.position).toBeNull();
    });

    it("400 for an invalid position and creates nothing", async () => {
      const g = await newGame();
      expect((await add(g, forwardId, { position: "STRIKER" })).status).toBe(400);
      expect(await appearance(g, forwardId)).toBeNull();
    });

    it("401 without a token and 403 with a PLAYER token", async () => {
      const g = await newGame();
      const anon = await request(app).post(`/api/v1/games/${g}/participants/${forwardId}`);
      expect(anon.status).toBe(401);
      expect((await add(g, forwardId, undefined, sign("PLAYER"))).status).toBe(403);
      expect(await appearance(g, forwardId)).toBeNull();
    });
  });

  let gameCounter = 0;
  async function newGame(): Promise<string> {
    const date = new Date(Date.UTC(2032, 0, 1 + gameCounter++, 15, 0, 0));
    const game = await prisma.game.create({
      data: {
        opponentTeamId,
        date,
        endDate: new Date(date.getTime() + 3_600_000),
        slug: `pos-add-${gameCounter}-${Date.now()}`,
      },
    });
    return game.id;
  }
});
