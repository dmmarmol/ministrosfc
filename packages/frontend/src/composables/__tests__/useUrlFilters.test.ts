import { beforeEach, describe, expect, it, vi } from "vitest";
import { useUrlFilters } from "../useUrlFilters";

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

const definitions = () => ({
  search: { kind: "text" as const },
  positionFilter: {
    kind: "enum" as const,
    allowed: ["DEF", "MID"] as const,
    allValue: "",
  },
  statusFilter: {
    kind: "enum" as const,
    allowed: ["ACTIVE", "INACTIVE", "ALL"] as const,
    allValue: "ALL",
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of Object.keys(url.query)) delete url.query[k];
});

describe("useUrlFilters", () => {
  it("exposes one binding per definition", () => {
    url.query = { search: "ana", positionFilter: "DEF" };
    const { filters } = useUrlFilters(definitions());
    expect(filters.search.value).toBe("ana");
    expect(filters.positionFilter.value).toBe("DEF");
    expect(filters.statusFilter.value).toBe("ALL");
  });

  it("query contains only non-default values", () => {
    url.query = { search: "ana", statusFilter: "INACTIVE" };
    const { query } = useUrlFilters(definitions());
    expect(query.value).toEqual({ search: "ana", statusFilter: "INACTIVE" });
  });

  it("query is empty when every filter is at its default", () => {
    const { query, activeCount } = useUrlFilters(definitions());
    expect(query.value).toEqual({});
    expect(activeCount.value).toBe(0);
  });

  it("activeCount counts non-default filters", () => {
    url.query = { search: "ana", positionFilter: "MID" };
    expect(useUrlFilters(definitions()).activeCount.value).toBe(2);
  });

  it("reset removes only owned keys in one navigation", async () => {
    url.query = { search: "ana", statusFilter: "INACTIVE", redirect: "/x" };
    const { reset } = useUrlFilters(definitions());
    await reset();
    expect(setManyMock).toHaveBeenCalledTimes(1);
    expect(setManyMock).toHaveBeenCalledWith(
      { search: "", positionFilter: "", statusFilter: "" },
      { replace: false },
    );
    expect(url.query).toEqual({ redirect: "/x" });
  });

  it("resetPage drops the named param on any owned change", async () => {
    url.query = { page: "4" };
    const { filters } = useUrlFilters(definitions(), { resetPage: "page" });
    filters.positionFilter.value = "DEF";
    await Promise.resolve();
    expect(setManyMock).toHaveBeenCalledWith(
      { positionFilter: "DEF", page: "" },
      { replace: false },
    );
  });

  it("reset also drops the page param when resetPage is set", async () => {
    url.query = { page: "4", search: "a" };
    const { reset } = useUrlFilters(definitions(), { resetPage: "page" });
    await reset();
    expect(setManyMock).toHaveBeenCalledWith(
      { search: "", positionFilter: "", statusFilter: "", page: "" },
      { replace: false },
    );
  });
});
