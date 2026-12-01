/**
 * Spec 025: PlayerStatusService.recalculate against the test database.
 * Requires: TEST_DATABASE_URL pointing at a test PostgreSQL database
 */
import { prisma } from "../../src/config/database";
import { PlayerStatusService } from "../../src/services/PlayerStatusService";
import { AppSettingKey } from "@ministrosfc/shared";

const DAY = 86_400_000;
const BASE = Date.UTC(2033, 0, 1, 15);

async function reset() {
  await prisma.gameParticipant.deleteMany();
  await prisma.game.deleteMany();
  await prisma.player.deleteMany();
  await prisma.opponentTeam.deleteMany();
  await prisma.appSetting.deleteMany();
}

let opponentId: string;
let seq = 0;

async function game(weekOffset: number, status = "COMPLETED") {
  const date = new Date(BASE + weekOffset * 7 * DAY);
  return prisma.game.create({
    data: {
      opponentTeamId: opponentId,
      date,
      endDate: new Date(date.getTime() + 3_600_000),
      slug: `pss-${weekOffset}-${status}-${seq++}`,
      status: status as never,
    },
  });
}

async function player(
  opts: {
    status?: "ACTIVE" | "INACTIVE";
    statusMode?: "AUTO" | "MANUAL";
    playerType?: "REGISTERED" | "GUEST";
  } = {},
) {
  return prisma.player.create({
    data: {
      firstName: "P",
      lastName: `N${seq++}`,
      status: opts.status ?? "ACTIVE",
      statusMode: opts.statusMode ?? "AUTO",
      playerType: opts.playerType ?? "REGISTERED",
    },
  });
}

async function play(gameId: string, playerId: string | null, confirmationStatus = "CONFIRMED") {
  return prisma.gameParticipant.create({
    data: { gameId, playerId, confirmationStatus: confirmationStatus as never },
  });
}

const statusOf = async (id: string) =>
  (await prisma.player.findUniqueOrThrow({ where: { id } })).status;

describe("PlayerStatusService.recalculate (spec 025)", () => {
  beforeEach(async () => {
    await reset();
    opponentId = (await prisma.opponentTeam.create({ data: { name: `Rival ${Date.now()}` } })).id;
  });
  afterAll(reset);

  it("a player with no history becomes INACTIVE", async () => {
    const p = await player({ status: "ACTIVE" });
    await PlayerStatusService.recalculate("test");
    expect(await statusOf(p.id)).toBe("INACTIVE");
  });

  it("leaves MANUAL players and guests untouched", async () => {
    const pinned = await player({ status: "ACTIVE", statusMode: "MANUAL" });
    const pinnedInactive = await player({ status: "INACTIVE", statusMode: "MANUAL" });
    const guest = await player({ status: "ACTIVE", playerType: "GUEST" });
    const g1 = await game(1);
    const g2 = await game(2);
    await play(g1.id, pinnedInactive.id);
    await play(g2.id, pinnedInactive.id);

    await PlayerStatusService.recalculate("test");

    expect(await statusOf(pinned.id)).toBe("ACTIVE");
    expect(await statusOf(pinnedInactive.id)).toBe("INACTIVE");
    expect(await statusOf(guest.id)).toBe("ACTIVE");
  });

  it("applies the rule over the games that exist when there are fewer than four", async () => {
    const both = await player({ status: "INACTIVE" });
    const one = await player({ status: "ACTIVE" });
    const g1 = await game(1);
    const g2 = await game(2);
    await play(g1.id, both.id);
    await play(g2.id, both.id);
    await play(g1.id, one.id);

    await PlayerStatusService.recalculate("test");

    expect(await statusOf(both.id)).toBe("ACTIVE");
    expect(await statusOf(one.id)).toBe("INACTIVE");
  });

  it("only counts the four most recent completed games", async () => {
    const recent = await player({ status: "INACTIVE" });
    const old = await player({ status: "ACTIVE" });
    const games = [];
    for (let i = 1; i <= 5; i++) games.push(await game(i));
    // games[0] is the oldest (outside the window); games[1..4] are the window
    await play(games[0]!.id, old.id);
    await play(games[1]!.id, old.id); // only one appearance inside the window
    await play(games[3]!.id, recent.id);
    await play(games[4]!.id, recent.id);

    await PlayerStatusService.recalculate("test");

    expect(await statusOf(recent.id)).toBe("ACTIVE");
    expect(await statusOf(old.id)).toBe("INACTIVE");
  });

  it("ignores non-completed games and non-confirmed participations", async () => {
    const p = await player({ status: "INACTIVE" });
    const done = await game(1);
    const scheduled = await game(2, "SCHEDULED");
    const cancelled = await game(3, "CANCELLED");
    await play(done.id, p.id);
    await play(scheduled.id, p.id);
    await play(cancelled.id, p.id);
    const declined = await game(4);
    await play(declined.id, p.id, "DECLINED");

    await PlayerStatusService.recalculate("test");

    expect(await statusOf(p.id)).toBe("INACTIVE");
  });

  it("ignores participant rows whose player was deleted or merged (null playerId)", async () => {
    const p = await player({ status: "ACTIVE" });
    const g1 = await game(1);
    await play(g1.id, null);
    await expect(PlayerStatusService.recalculate("test")).resolves.toBeDefined();
    expect(await statusOf(p.id)).toBe("INACTIVE");
  });

  it("is idempotent: a second run changes nothing", async () => {
    const p = await player({ status: "INACTIVE" });
    const g1 = await game(1);
    const g2 = await game(2);
    await play(g1.id, p.id);
    await play(g2.id, p.id);

    const first = await PlayerStatusService.recalculate("test");
    const second = await PlayerStatusService.recalculate("test");

    expect(first).toEqual({ toActive: 1, toInactive: 0 });
    expect(second).toEqual({ toActive: 0, toInactive: 0 });
  });

  it("reads the stored minimum when the run starts", async () => {
    const p = await player({ status: "INACTIVE" });
    const g1 = await game(1);
    const g2 = await game(2);
    await play(g1.id, p.id);
    await play(g2.id, p.id);

    await PlayerStatusService.recalculate("test");
    expect(await statusOf(p.id)).toBe("ACTIVE");

    await prisma.appSetting.create({
      data: { key: AppSettingKey.PLAYERS_MIN_ACTIVE_GAMES, value: 3 },
    });
    await PlayerStatusService.recalculate("test");
    expect(await statusOf(p.id)).toBe("INACTIVE");
  });

  it("rolls back with the surrounding transaction", async () => {
    const p = await player({ status: "ACTIVE" });

    await expect(
      prisma.$transaction(async (tx) => {
        await PlayerStatusService.recalculate("test", tx);
        throw new Error("rollback");
      }),
    ).rejects.toThrow("rollback");

    expect(await statusOf(p.id)).toBe("ACTIVE");
  });

  it("recalculateSafely never throws and reports null on failure", async () => {
    const spy = jest
      .spyOn(prisma, "$transaction")
      .mockRejectedValueOnce(new Error("db down") as never);
    await expect(PlayerStatusService.recalculateSafely("test")).resolves.toBeNull();
    spy.mockRestore();
  });
});
