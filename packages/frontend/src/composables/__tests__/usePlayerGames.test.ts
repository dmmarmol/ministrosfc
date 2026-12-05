import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import { GamesSort, Position } from "@ministrosfc/shared";

const apiMock = vi.fn();
const limit = ref("50");
const sort = ref<GamesSort>(GamesSort.NEWEST);

vi.stubGlobal("useNuxtApp", () => ({ $api: apiMock }));
vi.stubGlobal(
  "useAsyncData",
  async (_key: string, fetcher: () => Promise<unknown>) => {
    const data = ref<unknown>(null);
    const pending = ref(false);
    const error = ref<unknown>(null);
    const refresh = async () => {
      pending.value = true;
      try {
        data.value = await fetcher();
        error.value = null;
      } catch (e) {
        error.value = e;
      } finally {
        pending.value = false;
      }
    };
    await refresh();
    return { data, pending, error, refresh };
  },
);
vi.mock("~/composables/useUrlFilters", () => ({
  useUrlFilters: () => ({ filters: { limit, sort } }),
}));

import { usePlayerGames } from "../usePlayerGames";

const row = (gameId: string, over: Record<string, unknown> = {}) => ({
  gameId,
  gameSlug: gameId,
  date: "2026-11-20T21:00:00.000Z",
  status: "COMPLETED",
  opponentName: "Rival",
  homeTeamScore: 3,
  awayTeamScore: 1,
  position: Position.CF,
  goalsScored: 1,
  assists: 0,
  yellowCards: 0,
  redCards: 0,
  ...over,
});

const respond = (rows: unknown[]) =>
  apiMock.mockResolvedValue({ data: rows, meta: { total: rows.length, limit: 50, sort: "desc" } });

beforeEach(() => {
  apiMock.mockReset();
  limit.value = "50";
  sort.value = GamesSort.NEWEST;
  respond([row("g1"), row("g2")]);
});

describe("usePlayerGames (fetch)", () => {
  it("calls the player's games endpoint with limit and sort", async () => {
    await usePlayerGames("p1");
    expect(apiMock).toHaveBeenCalledWith("/api/v1/players/p1/games", {
      query: { limit: "50", sort: "desc" },
    });
  });

  it("exposes rows, total, pending and error", async () => {
    const games = await usePlayerGames("p1");
    expect(games.rows.value.map((r) => r.gameId)).toEqual(["g1", "g2"]);
    expect(games.total.value).toBe(2);
    expect(games.pending.value).toBe(false);
    expect(games.error.value).toBeNull();
  });

  it("surfaces a request failure as error", async () => {
    apiMock.mockRejectedValue(new Error("boom"));
    const games = await usePlayerGames("p1");
    expect(games.error.value).toBeTruthy();
    expect(games.rows.value).toEqual([]);
  });

  it("refetches when limit or sort change and sends ALL as ALL", async () => {
    await usePlayerGames("p1");
    limit.value = "ALL";
    await nextTick();
    await vi.waitFor(() =>
      expect(apiMock).toHaveBeenLastCalledWith("/api/v1/players/p1/games", {
        query: { limit: "ALL", sort: "desc" },
      }),
    );
    sort.value = GamesSort.OLDEST;
    await nextTick();
    await vi.waitFor(() =>
      expect(apiMock).toHaveBeenLastCalledWith("/api/v1/players/p1/games", {
        query: { limit: "ALL", sort: "asc" },
      }),
    );
  });
});

describe("usePlayerGames (drafts)", () => {
  it("overlays a draft on the fetched row", async () => {
    const games = await usePlayerGames("p1");
    games.setDraft("g1", { goalsScored: 3 });
    expect(games.rowsWithDrafts.value[0]!.goalsScored).toBe(3);
    expect(games.rowsWithDrafts.value[1]!.goalsScored).toBe(1);
    expect(games.dirty.value).toBe(true);
  });

  it("drops a draft equal to the fetched value", async () => {
    const games = await usePlayerGames("p1");
    games.setDraft("g1", { goalsScored: 3 });
    games.setDraft("g1", { goalsScored: 1 });
    expect(games.dirty.value).toBe(false);
    expect(games.payload()).toBeUndefined();
  });

  it("keeps drafts through a limit or sort change and a refetch", async () => {
    const games = await usePlayerGames("p1");
    games.setDraft("g1", { assists: 2 });
    respond([row("g2")]); // g1 scrolls out of view
    limit.value = "25";
    await nextTick();
    await vi.waitFor(() => expect(games.rows.value.map((r) => r.gameId)).toEqual(["g2"]));
    expect(games.dirty.value).toBe(true);
    expect(games.payload()).toEqual([{ gameId: "g1", assists: 2 }]);
  });

  it("payload() has only changed rows and only changed fields, keeping null positions", async () => {
    const games = await usePlayerGames("p1");
    games.setDraft("g1", { position: null, redCards: 1 });
    games.setDraft("g2", { yellowCards: 0, position: Position.GK });
    expect(games.payload()).toEqual([
      { gameId: "g1", position: null, redCards: 1 },
      { gameId: "g2", position: Position.GK },
    ]);
  });

  it("discard() clears every draft", async () => {
    const games = await usePlayerGames("p1");
    games.setDraft("g1", { assists: 2 });
    games.discard();
    expect(games.dirty.value).toBe(false);
    expect(games.rowsWithDrafts.value[0]!.assists).toBe(0);
  });

  it.each([-1, 1.5, null, Number.NaN, 100])("hasInvalid is true for a stat of %s", async (value) => {
    const games = await usePlayerGames("p1");
    games.setDraft("g1", { goalsScored: value as never });
    expect(games.hasInvalid.value).toBe(true);
  });

  it("hasInvalid is false for valid drafts", async () => {
    const games = await usePlayerGames("p1");
    games.setDraft("g1", { goalsScored: 0, assists: 99 });
    expect(games.hasInvalid.value).toBe(false);
  });

  it("payload() is undefined when nothing is dirty", async () => {
    const games = await usePlayerGames("p1");
    expect(games.payload()).toBeUndefined();
  });
});
