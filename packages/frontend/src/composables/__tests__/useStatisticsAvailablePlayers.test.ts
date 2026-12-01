import { beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";
import { OPTION_FILTER_ALL, PlayerStatus } from "@ministrosfc/shared";

const api = vi.fn();
const asyncDataCalls: { key: unknown; fetcher: () => Promise<unknown> }[] = [];
const data = ref<unknown>(null);
const pending = ref(false);
const error = ref<unknown>(null);

vi.stubGlobal("computed", computed);
vi.stubGlobal("useNuxtApp", () => ({ $api: api }));
vi.stubGlobal(
  "useAsyncData",
  (key: unknown, fetcher: () => Promise<unknown>) => {
    asyncDataCalls.push({ key, fetcher });
    return { data, pending, error };
  },
);

import { useStatisticsAvailablePlayers } from "../useStatisticsAvailablePlayers";

function player(id: string, firstName: string, lastName: string, status: string | null) {
  return { id, firstName, lastName, nickname: null, status };
}
function page(rows: ReturnType<typeof player>[], pageNo: number, totalPages: number) {
  return { data: rows, meta: { total: rows.length, page: pageNo, limit: 500, totalPages } };
}

async function run(status?: unknown) {
  asyncDataCalls.length = 0;
  const result = useStatisticsAvailablePlayers(status as never);
  const result2 = await asyncDataCalls[0]!.fetcher();
  return { ...result, fetched: result2 };
}

describe("useStatisticsAvailablePlayers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    data.value = null;
    error.value = null;
  });

  it("requests every status in one query with the maximum page size", async () => {
    api.mockResolvedValueOnce(page([player("a", "Ana", "Paz", "ACTIVE")], 1, 1));
    await run(OPTION_FILTER_ALL);
    expect(api).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledWith(
      "/api/v1/players",
      expect.objectContaining({
        query: expect.objectContaining({ status: OPTION_FILTER_ALL, limit: 500, page: 1 }),
      }),
    );
  });

  it("follows totalPages and merges pages without duplicates", async () => {
    api
      .mockResolvedValueOnce(page([player("a", "Ana", "Paz", null), player("b", "Beto", "Ruiz", null)], 1, 2))
      .mockResolvedValueOnce(page([player("b", "Beto", "Ruiz", null), player("c", "Cora", "Sol", null)], 2, 2));
    const { fetched } = await run(OPTION_FILTER_ALL);
    expect(api).toHaveBeenCalledTimes(2);
    expect((fetched as { data: { id: string }[] }).data.map((p) => p.id)).toEqual(["a", "b", "c"]);
  });

  it("keeps requesting active players when no status is given", async () => {
    api.mockResolvedValueOnce(page([], 1, 1));
    await run(null);
    expect(api.mock.calls[0]![1].query.status).toBe(PlayerStatus.ACTIVE);
  });

  it("requests only inactive players when asked", async () => {
    api.mockResolvedValueOnce(page([], 1, 1));
    await run(PlayerStatus.INACTIVE);
    expect(api.mock.calls[0]![1].query.status).toBe(PlayerStatus.INACTIVE);
  });

  it("exposes name, id and status sorted by name", () => {
    asyncDataCalls.length = 0;
    data.value = {
      data: [player("b", "Zoe", "Lima", "INACTIVE"), player("a", "Ana", "Paz", null)],
    };
    const { availablePlayers } = useStatisticsAvailablePlayers(OPTION_FILTER_ALL as never);
    expect(availablePlayers.value).toEqual([
      { value: "a", label: "Ana Paz", status: null },
      { value: "b", label: "Zoe Lima", status: "INACTIVE" },
    ]);
  });

  it("exposes pending and error from the request", () => {
    pending.value = true;
    error.value = new Error("boom");
    const result = useStatisticsAvailablePlayers(OPTION_FILTER_ALL as never);
    expect(result.pending.value).toBe(true);
    expect(result.error.value).toBeInstanceOf(Error);
    pending.value = false;
  });

  it("propagates a failed request instead of returning a partial list", async () => {
    api
      .mockResolvedValueOnce(page([player("a", "Ana", "Paz", null)], 1, 2))
      .mockRejectedValueOnce(new Error("network"));
    await expect(run(OPTION_FILTER_ALL)).rejects.toThrow("network");
  });
});
