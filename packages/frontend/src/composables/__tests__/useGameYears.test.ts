import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";

const apiMock = vi.fn();
vi.stubGlobal("useNuxtApp", () => ({ $api: apiMock }));
vi.stubGlobal(
  "useAsyncData",
  async (_key: string, fetcher: () => Promise<unknown>) => {
    const data = ref<unknown>(null);
    data.value = await fetcher();
    return { data };
  },
);

import { useGameYears } from "../useGameYears";

describe("useGameYears", () => {
  beforeEach(() => {
    apiMock.mockReset();
  });

  it("loads the years of every game from the games endpoint", async () => {
    apiMock.mockResolvedValue({ data: [2027, 2026, 2025] });
    const { years, loaded } = await useGameYears();
    expect(apiMock).toHaveBeenCalledTimes(1);
    expect(apiMock).toHaveBeenCalledWith("/api/v1/games/years");
    expect(years.value).toEqual([2027, 2026, 2025]);
    expect(loaded.value).toBe(true);
  });

  it("never reads the statistics years endpoint", async () => {
    apiMock.mockResolvedValue({ data: [] });
    await useGameYears();
    expect(apiMock).not.toHaveBeenCalledWith(expect.stringContaining("statistics"));
  });

  it("falls back to no years, still loaded, when the request fails", async () => {
    apiMock.mockRejectedValue(new Error("boom"));
    const { years, loaded } = await useGameYears();
    expect(years.value).toEqual([]);
    expect(loaded.value).toBe(true);
  });

  it("returns no years when data is missing", async () => {
    apiMock.mockResolvedValue({});
    const { years } = await useGameYears();
    expect(years.value).toEqual([]);
  });
});
