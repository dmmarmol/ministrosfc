import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount, flushPromises, type VueWrapper } from "@vue/test-utils";

const wrappers: VueWrapper[] = [];
const trackedMount = ((...args: Parameters<typeof mount>) => {
  const w = mount(...args);
  wrappers.push(w);
  return w;
}) as typeof mount;

afterEach(() => {
  wrappers.splice(0).forEach((w) => w.unmount());
});
import { computed, defineComponent, h, ref, Suspense, watch } from "vue";

const { route, replaceSpy, apiMock } = await vi.hoisted(async () => {
  const { reactive } = await import("vue");
  return {
    route: reactive({ query: {} as Record<string, string> }),
    replaceSpy: vi.fn(),
    apiMock: vi.fn(),
  };
});

vi.mock("vue-router", () => ({
  useRoute: () => route,
  useRouter: () => ({
    push: async ({ query }: { query: Record<string, string> }) => {
      route.query = query;
    },
    replace: async ({ query }: { query: Record<string, string> }) => {
      replaceSpy(query);
      route.query = query;
    },
  }),
}));

vi.stubGlobal("computed", computed);
vi.stubGlobal("ref", ref);
vi.stubGlobal("watch", watch);
vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useHead", vi.fn());
vi.stubGlobal("useNuxtApp", () => ({ $api: apiMock }));
vi.stubGlobal(
  "useAsyncData",
  async (_key: string, fetcher: () => Promise<unknown>) => {
    const data = ref<unknown>(null);
    const pending = ref(false);
    const error = ref(null);
    const refresh = async () => {
      pending.value = true;
      data.value = await fetcher();
      pending.value = false;
    };
    await refresh();
    return { data, pending, error, refresh };
  },
);

async function mountPage(page: unknown) {
  const wrapper = trackedMount(
    defineComponent({ render: () => h(Suspense, null, { default: () => h(page as never) }) }),
    { global: { stubs: { GameLine: true, TournamentLine: true } } },
  );
  await flushPromises();
  return wrapper;
}

import Schedule from "../schedule.vue";

const teams = [
  { id: "t1", name: "Rival Uno" },
  { id: "t2", name: "Rival Dos" },
];

const gameCalls = () => apiMock.mock.calls.filter(([url]) => url === "/api/v1/games");
const lastGameQuery = () => gameCalls().at(-1)?.[1].query;

beforeEach(() => {
  vi.clearAllMocks();
  route.query = {};
  apiMock.mockImplementation(async (url: string) => {
    if (url === "/api/v1/opponent-teams") return { data: teams };
    if (url === "/api/v1/games/years") return { data: [2026, 2025] };
    return { data: [] };
  });
});

describe("schedule page filters in the URL", () => {
  it("defaults to the all view with no opponent", async () => {
    const w = await mountPage(Schedule);
    expect(w.find("#sec-upcoming").exists()).toBe(true);
    expect(w.find("#sec-past").exists()).toBe(true);
    expect((w.get("select#opponentFilter").element as HTMLSelectElement).value).toBe("");
    expect(lastGameQuery().opponentTeamId).toBeUndefined();
  });

  it("populates the view from the URL", async () => {
    route.query = { view: "past" };
    const w = await mountPage(Schedule);
    expect(w.find("#sec-upcoming").exists()).toBe(false);
    expect(w.find("#sec-past").exists()).toBe(true);
  });

  it("writes the view when a tab is chosen and omits the default", async () => {
    const w = await mountPage(Schedule);
    const buttons = w.get("#view").findAll("button");
    await buttons[1]!.trigger("click");
    await flushPromises();
    expect(route.query.view).toBe("upcoming");
    await buttons[0]!.trigger("click");
    await flushPromises();
    expect(route.query.view).toBeUndefined();
  });

  it("populates the opponent filter and fetches filtered games on first load", async () => {
    route.query = { opponentFilter: "t2" };
    const w = await mountPage(Schedule);
    expect((w.get("select#opponentFilter").element as HTMLSelectElement).value).toBe("t2");
    expect(lastGameQuery().opponentTeamId).toBe("t2");
  });

  it("writes the opponent and removes it on Todos", async () => {
    const w = await mountPage(Schedule);
    await w.get("select#opponentFilter").setValue("t1");
    await flushPromises();
    expect(route.query.opponentFilter).toBe("t1");
    await w.get("select#opponentFilter").setValue("");
    await flushPromises();
    expect(route.query.opponentFilter).toBeUndefined();
  });

  it("falls back to all and cleans the URL for an unknown opponent", async () => {
    route.query = { opponentFilter: "gone" };
    await mountPage(Schedule);
    expect(route.query.opponentFilter).toBeUndefined();
    expect(lastGameQuery().opponentTeamId).toBeUndefined();
  });

  it("cleans an invalid view", async () => {
    route.query = { view: "banana" };
    await mountPage(Schedule);
    expect(route.query.view).toBeUndefined();
  });
});

const select = (w: VueWrapper, id: string) => w.get(`select#${id}`);
const selectValue = (w: VueWrapper, id: string) =>
  (select(w, id).element as HTMLSelectElement).value;
const optionTexts = (w: VueWrapper, id: string) =>
  select(w, id).findAll("option").map((o) => o.text());
const allGameQueries = () => gameCalls().map(([, options]) => options.query);

describe("schedule count filter (spec 030)", () => {
  it("defaults to 50 and requests 50 games per section", async () => {
    const w = await mountPage(Schedule);
    expect(selectValue(w, "limit")).toBe("50");
    expect(optionTexts(w, "limit")).toEqual(["25", "50", "100", "Todos"]);
    expect(allGameQueries()).toHaveLength(3);
    for (const query of allGameQueries()) expect(query.limit).toBe(50);
  });

  it("sends the chosen number and refreshes every section", async () => {
    const w = await mountPage(Schedule);
    apiMock.mockClear();
    await select(w, "limit").setValue("25");
    await flushPromises();
    expect(allGameQueries()).toHaveLength(3);
    for (const query of allGameQueries()) expect(query.limit).toBe(25);
  });

  it("sends no limit at all for Todos", async () => {
    const w = await mountPage(Schedule);
    apiMock.mockClear();
    await select(w, "limit").setValue("ALL");
    await flushPromises();
    expect(allGameQueries()).toHaveLength(3);
    for (const query of allGameQueries()) expect(query).not.toHaveProperty("limit");
  });

  it("keeps the count when the rival or the view changes", async () => {
    route.query = { limit: "100" };
    const w = await mountPage(Schedule);
    await select(w, "opponentFilter").setValue("t1");
    await flushPromises();
    expect(lastGameQuery().limit).toBe(100);
    expect(lastGameQuery().opponentTeamId).toBe("t1");
    await w.get("#view").findAll("button")[1]!.trigger("click");
    await flushPromises();
    expect(selectValue(w, "limit")).toBe("100");
  });
});

describe("schedule year filter (spec 030)", () => {
  it("offers Todos then the years of every game", async () => {
    const w = await mountPage(Schedule);
    expect(apiMock).toHaveBeenCalledWith("/api/v1/games/years");
    expect(apiMock).not.toHaveBeenCalledWith(expect.stringContaining("statistics"));
    expect(optionTexts(w, "year")).toEqual(["Todos", "2026", "2025"]);
    expect(selectValue(w, "year")).toBe("");
  });

  it("sends no year by default", async () => {
    await mountPage(Schedule);
    for (const query of allGameQueries()) expect(query).not.toHaveProperty("year");
  });

  it("sends the chosen year to every section and refreshes", async () => {
    const w = await mountPage(Schedule);
    apiMock.mockClear();
    await select(w, "year").setValue("2025");
    await flushPromises();
    expect(allGameQueries()).toHaveLength(3);
    for (const query of allGameQueries()) expect(query.year).toBe(2025);
  });

  it("drops the year again for Todos", async () => {
    route.query = { year: "2025" };
    const w = await mountPage(Schedule);
    apiMock.mockClear();
    await select(w, "year").setValue("");
    await flushPromises();
    for (const query of allGameQueries()) expect(query).not.toHaveProperty("year");
  });

  it("combines the year with the rival and the count", async () => {
    const w = await mountPage(Schedule);
    await select(w, "opponentFilter").setValue("t2");
    await select(w, "year").setValue("2026");
    await select(w, "limit").setValue("25");
    await flushPromises();
    expect(lastGameQuery()).toMatchObject({ opponentTeamId: "t2", year: 2026, limit: 25 });
  });
});

describe("schedule count and year in the URL (spec 030)", () => {
  it("populates both controls and the first request from the URL", async () => {
    route.query = { limit: "100", year: "2025" };
    const w = await mountPage(Schedule);
    expect(selectValue(w, "limit")).toBe("100");
    expect(selectValue(w, "year")).toBe("2025");
    expect(allGameQueries()[0]).toMatchObject({ limit: 100, year: 2025 });
  });

  it("shows Todos for limit=ALL and sends no limit", async () => {
    route.query = { limit: "ALL" };
    const w = await mountPage(Schedule);
    expect(selectValue(w, "limit")).toBe("ALL");
    for (const query of allGameQueries()) expect(query).not.toHaveProperty("limit");
  });

  it("omits the default count from the URL and writes the others", async () => {
    const w = await mountPage(Schedule);
    await select(w, "limit").setValue("25");
    await flushPromises();
    expect(route.query.limit).toBe("25");
    await select(w, "limit").setValue("ALL");
    await flushPromises();
    expect(route.query.limit).toBe("ALL");
    await select(w, "limit").setValue("50");
    await flushPromises();
    expect(route.query.limit).toBeUndefined();
  });

  it("writes the year and removes it for Todos", async () => {
    const w = await mountPage(Schedule);
    await select(w, "year").setValue("2026");
    await flushPromises();
    expect(route.query.year).toBe("2026");
    await select(w, "year").setValue("");
    await flushPromises();
    expect(route.query.year).toBeUndefined();
  });

  it("falls back to 50 and cleans the URL for an unknown count", async () => {
    route.query = { limit: "7" };
    const w = await mountPage(Schedule);
    expect(selectValue(w, "limit")).toBe("50");
    expect(route.query.limit).toBeUndefined();
    expect(lastGameQuery().limit).toBe(50);
  });

  it.each(["banana", "1999"])("drops year=%s that is not an available year", async (bad) => {
    route.query = { year: bad };
    const w = await mountPage(Schedule);
    expect(selectValue(w, "year")).toBe("");
    expect(route.query.year).toBeUndefined();
    for (const query of allGameQueries()) expect(query).not.toHaveProperty("year");
  });

  it("leaves the rival and the view alone when the new filters change", async () => {
    route.query = { view: "past", opponentFilter: "t1" };
    const w = await mountPage(Schedule);
    await select(w, "year").setValue("2025");
    await select(w, "limit").setValue("100");
    await flushPromises();
    expect(route.query).toMatchObject({
      view: "past",
      opponentFilter: "t1",
      year: "2025",
      limit: "100",
    });
  });
});
