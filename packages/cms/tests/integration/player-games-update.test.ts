/**
 * Integration test (spec 039): PATCH /api/v1/players/:id with the `games` field.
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
jest.mock("../../src/utils/object-storage", () => ({
  validatePhotoFile: jest.fn(),
  uploadPlayerPhoto: jest.fn().mockResolvedValue("https://img.test/p.jpg"),
  deletePlayerPhoto: jest.fn().mockResolvedValue(undefined),
}));

const SECRET =
  "test-secret-key-at-least-64-chars-long-for-test-suite-only-do-not-use";
const sign = (role: string) =>
  jwt.sign({ userId: "00000000-0000-4000-8000-000000000001", role }, SECRET, {
    expiresIn: "1h",
  });
const UNKNOWN = "11111111-1111-4111-8111-111111111111";

const app = createApp();

describe("PATCH /players/:id with games (integration)", () => {
  let playerId: string;
  let scheduledId: string; // team score 3, confirmed
  let completedId: string; // team score 3, confirmed
  let declinedGameId: string;
  let scheduledParticipantId: string;

  const patch = (body: Record<string, unknown>, token?: string, id = playerId) => {
    let req = request(app).patch(`/api/v1/players/${id}`);
    if (token) req = req.set("Authorization", `Bearer ${token}`);
    for (const [key, value] of Object.entries(body)) req = req.field(key, String(value));
    return req;
  };
  const games = (rows: unknown[]) => JSON.stringify(rows);
  const stored = (participantId: string) =>
    prisma.gameParticipant.findUnique({ where: { id: participantId } });

  beforeAll(async () => {
    const opponent = await prisma.opponentTeam.create({
      data: { name: `Games Update Opponent ${Date.now()}` },
    });
    const player = await prisma.player.create({
      data: { firstName: "Edita", lastName: "Partidos", position: "CF" },
    });
    playerId = player.id;

    const mk = async (i: number, status: string, confirmation: string) => {
      const date = new Date(Date.UTC(2033, 0, i, 15, 0, 0));
      const game = await prisma.game.create({
        data: {
          opponentTeamId: opponent.id,
          date,
          endDate: new Date(date.getTime() + 3_600_000),
          slug: `games-update-${i}-${Date.now()}`,
          status: status as never,
          homeTeamScore: 3,
          awayTeamScore: 0,
        },
      });
      const participant = await prisma.gameParticipant.create({
        data: { gameId: game.id, playerId, confirmationStatus: confirmation as never },
      });
      return { game, participant };
    };
    const a = await mk(1, "SCHEDULED", "CONFIRMED");
    scheduledId = a.game.id;
    scheduledParticipantId = a.participant.id;
    completedId = (await mk(2, "COMPLETED", "CONFIRMED")).game.id;
    declinedGameId = (await mk(3, "SCHEDULED", "DECLINED")).game.id;
  });

  it("ADMIN stores player fields and games together", async () => {
    const res = await patch(
      {
        nickname: "Goleador",
        games: games([{ gameId: scheduledId, goalsScored: 2, assists: 1, position: "GK" }]),
      },
      sign("ADMIN"),
    );
    expect(res.status).toBe(200);
    expect(res.body.data.nickname).toBe("Goleador");
    const row = await stored(scheduledParticipantId);
    expect(row).toMatchObject({ goalsScored: 2, assists: 1, position: "GK" });
  });

  it("ADMIN can change a COMPLETED game", async () => {
    const res = await patch({ games: games([{ gameId: completedId, yellowCards: 2 }]) }, sign("ADMIN"));
    expect(res.status).toBe(200);
  });

  it("EDITOR with only games succeeds on a SCHEDULED game", async () => {
    const res = await patch({ games: games([{ gameId: scheduledId, redCards: 1 }]) }, sign("EDITOR"));
    expect(res.status).toBe(200);
    expect((await stored(scheduledParticipantId))?.redCards).toBe(1);
  });

  it("EDITOR gets 403 on a COMPLETED game, like the game page", async () => {
    const res = await patch({ games: games([{ gameId: completedId, yellowCards: 5 }]) }, sign("EDITOR"));
    expect(res.status).toBe(403);
  });

  it("EDITOR sending a player field gets 403 and nothing is written", async () => {
    const res = await patch(
      { nickname: "Hack", games: games([{ gameId: scheduledId, assists: 9 }]) },
      sign("EDITOR"),
    );
    expect(res.status).toBe(403);
    expect((await stored(scheduledParticipantId))?.assists).toBe(1);
    const player = await prisma.player.findUnique({ where: { id: playerId } });
    expect(player?.nickname).toBe("Goleador");
  });

  it("EDITOR sending a photo gets 403", async () => {
    const res = await request(app)
      .patch(`/api/v1/players/${playerId}`)
      .set("Authorization", `Bearer ${sign("EDITOR")}`)
      .attach("photo", Buffer.from("x"), { filename: "a.png", contentType: "image/png" });
    expect(res.status).toBe(403);
  });

  it("a role below EDITOR gets 403", async () => {
    expect((await patch({ games: games([]) }, sign("PLAYER"))).status).toBe(403);
  });

  it("400 for invalid JSON, an invalid row and a duplicate gameId", async () => {
    expect((await patch({ games: "{nope" }, sign("ADMIN"))).status).toBe(400);
    expect(
      (await patch({ games: games([{ gameId: scheduledId, assists: -1 }]) }, sign("ADMIN"))).status,
    ).toBe(400);
    expect(
      (
        await patch(
          { games: games([{ gameId: scheduledId }, { gameId: scheduledId }]) },
          sign("ADMIN"),
        )
      ).status,
    ).toBe(400);
  });

  it("400 and nothing stored when goals exceed the team score", async () => {
    const res = await patch(
      { nickname: "NoGuardar", games: games([{ gameId: scheduledId, goalsScored: 4 }]) },
      sign("ADMIN"),
    );
    expect(res.status).toBe(400);
    expect(res.body.message).toContain("Los goles de los jugadores superan los goles de Ministros.");
    expect((await stored(scheduledParticipantId))?.goalsScored).toBe(2);
    expect((await prisma.player.findUnique({ where: { id: playerId } }))?.nickname).toBe("Goleador");
  });

  it("404 for an unknown game and for a game the player did not confirm", async () => {
    expect((await patch({ games: games([{ gameId: UNKNOWN }]) }, sign("ADMIN"))).status).toBe(404);
    expect(
      (await patch({ games: games([{ gameId: declinedGameId, assists: 1 }]) }, sign("ADMIN"))).status,
    ).toBe(404);
  });

  it("the stored values show on the game itself", async () => {
    const res = await request(app).get(`/api/v1/games/${scheduledId}`);
    expect(res.status).toBe(200);
    const participant = res.body.data.participants.find(
      (p: { playerId: string }) => p.playerId === playerId,
    );
    expect(participant).toMatchObject({ goalsScored: 2, assists: 1, position: "GK" });
  });
});
