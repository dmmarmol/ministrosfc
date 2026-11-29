import { beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { useUrlSort } from "../useUrlSort";

const { url, setMock, setManyMock } = vi.hoisted(() => ({
  url: { query: {} as Record<string, string> },
  setMock: vi.fn(),
  setManyMock: vi.fn(),
}));

vi.mock("~/composables/useQueryParams", async () => {
  const { reactive } = await import("vue");
  const state = reactive(url);
  return {
    useQueryParams: () => ({
      get: (key: string) => state.query[key] ?? "",
      set: async (key: string, value: string, opts?: unknown) => {
        setMock(key, value, opts);
        if (value) state.query[key] = value;
        else delete state.query[key];
      },
      setMany: async (patch: Record<string, string | undefined>, opts?: unknown) => {
        setManyMock(patch, opts);
        for (const [k, v] of Object.entries(patch)) {
          if (v) state.query[k] = v;
          else delete state.query[k];
        }
      },
      remove: vi.fn(),
      reset: vi.fn(),
    }),
  };
});

const COLUMNS = ["name", "startDate", "competitionType"] as const;
const DEFAULT = { id: "startDate", desc: true } as const;

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of Object.keys(url.query)) delete url.query[k];
});

describe("useUrlSort", () => {
  it("returns the default sort when the URL has no sort params", () => {
    const sorting = useUrlSort(COLUMNS, DEFAULT);
    expect(sorting.value).toEqual([{ id: "startDate", desc: true }]);
  });

  it("reads sort and order from the URL", () => {
    url.query = { sort: "name", order: "asc" };
    expect(useUrlSort(COLUMNS, DEFAULT).value).toEqual([{ id: "name", desc: false }]);
  });

  it("keeps the default direction when only the column is in the URL", () => {
    url.query = { sort: "name" };
    expect(useUrlSort(COLUMNS, DEFAULT).value).toEqual([{ id: "name", desc: true }]);
  });

  it("writes both params in one navigation", async () => {
    const sorting = useUrlSort(COLUMNS, DEFAULT);
    sorting.value = [{ id: "name", desc: false }];
    await nextTick();
    expect(setManyMock).toHaveBeenCalledTimes(1);
    expect(setManyMock).toHaveBeenCalledWith({ sort: "name", order: "asc" }, { replace: false });
  });

  it("omits the default column and the default direction", async () => {
    url.query = { sort: "name", order: "asc" };
    const sorting = useUrlSort(COLUMNS, DEFAULT);
    sorting.value = [{ id: "startDate", desc: true }];
    await nextTick();
    expect(setManyMock).toHaveBeenCalledWith({ sort: "", order: "" }, { replace: false });
  });

  it("writes only the order when the column is the default one", async () => {
    const sorting = useUrlSort(COLUMNS, DEFAULT);
    sorting.value = [{ id: "startDate", desc: false }];
    await nextTick();
    expect(setManyMock).toHaveBeenCalledWith({ sort: "", order: "asc" }, { replace: false });
  });

  it("clearing the sort goes back to the default", async () => {
    url.query = { sort: "name", order: "asc" };
    const sorting = useUrlSort(COLUMNS, DEFAULT);
    sorting.value = [];
    await nextTick();
    expect(setManyMock).toHaveBeenCalledWith({ sort: "", order: "" }, { replace: false });
  });

  it("falls back to the default and cleans an unknown column or direction", async () => {
    url.query = { sort: "banana", order: "sideways" };
    const sorting = useUrlSort(COLUMNS, DEFAULT);
    await nextTick();
    expect(sorting.value).toEqual([{ id: "startDate", desc: true }]);
    expect(setMock).toHaveBeenCalledWith("sort", "", { replace: true });
    expect(setMock).toHaveBeenCalledWith("order", "", { replace: true });
  });

  it("supports an ascending default sort", async () => {
    const sorting = useUrlSort(COLUMNS, { id: "name", desc: false });
    expect(sorting.value).toEqual([{ id: "name", desc: false }]);
    sorting.value = [{ id: "name", desc: true }];
    await nextTick();
    expect(setManyMock).toHaveBeenCalledWith({ sort: "", order: "desc" }, { replace: false });
  });
});
