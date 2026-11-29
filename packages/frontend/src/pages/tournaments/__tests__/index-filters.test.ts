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

import Tournaments from "../index.vue";

const lastQuery = () => apiMock.mock.calls.at(-1)?.[1].query;

beforeEach(() => {
  vi.clearAllMocks();
  route.query = {};
  apiMock.mockResolvedValue({ data: [] });
});

describe("tournaments page filters in the URL", () => {
  it("defaults to all formats", async () => {
    await mountPage(Tournaments);
    expect(lastQuery()).toEqual({});
  });

  it("populates the format from the URL and fetches filtered data", async () => {
    route.query = { formatFilter: "LEAGUE" };
    const w = await mountPage(Tournaments);
    expect(lastQuery()).toEqual({ competitionType: "LEAGUE" });
    const pressed = w.get("#formatFilter").findAll("button[aria-pressed='true']");
    expect(pressed).toHaveLength(1);
  });

  it("writes the format on click and removes it on Todos", async () => {
    const w = await mountPage(Tournaments);
    const buttons = w.get("#formatFilter").findAll("button");
    await buttons[1]!.trigger("click");
    await flushPromises();
    expect(route.query.formatFilter).toBeTruthy();
    await buttons[0]!.trigger("click");
    await flushPromises();
    expect(route.query.formatFilter).toBeUndefined();
  });

  it("cleans an invalid format", async () => {
    route.query = { formatFilter: "banana" };
    await mountPage(Tournaments);
    expect(route.query.formatFilter).toBeUndefined();
    expect(lastQuery()).toEqual({});
  });
});
