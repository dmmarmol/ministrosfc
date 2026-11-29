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
  apiMock.mockImplementation(async (url: string) =>
    url === "/api/v1/opponent-teams" ? { data: teams } : { data: [] },
  );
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
