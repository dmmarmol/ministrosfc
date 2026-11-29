import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount, flushPromises, type VueWrapper } from "@vue/test-utils";
import { computed, defineComponent, h, ref, Suspense, watch } from "vue";

const { route, replaceSpy, statsSpy } = await vi.hoisted(async () => {
  const { reactive } = await import("vue");
  return {
    route: reactive({ query: {} as Record<string, string>, params: { id: "p1" } }),
    replaceSpy: vi.fn(),
    statsSpy: vi.fn(),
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
vi.mock("~/composables/useGetPlayerById", () => ({
  useGetPlayerById: async () => ({ player: ref({ firstName: "Ana", lastName: "G", status: "ACTIVE" }), pending: ref(false) }),
}));
vi.mock("~/composables/useGetPlayerStatsById", () => ({
  useGetPlayerStatsById: async (_id: string, opts: { year: { value: string | undefined } }) => {
    statsSpy(() => opts.year.value);
    return { stats: ref(null), availableYears: ref([2024, 2025]) };
  },
}));
vi.mock("~/stores/auth", () => ({ useAuthStore: () => ({ isAuthenticated: true }) }));

vi.stubGlobal("computed", computed);
vi.stubGlobal("watch", watch);
vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useHead", vi.fn());
vi.stubGlobal("navigateTo", vi.fn());
vi.stubGlobal("useRoute", () => route);

import Player from "../[id].vue";

const wrappers: VueWrapper[] = [];
const PlayerCareerStats = defineComponent({
  props: { year: { type: String, default: undefined } },
  emits: ["year-change"],
  setup(props, { emit }) {
    return () =>
      h("button", { id: "ychange", "data-year": props.year ?? "", onClick: () => emit("year-change", "2025") });
  },
});

async function mountPage() {
  const w = mount(
    defineComponent({ render: () => h(Suspense, null, { default: () => h(Player) }) }),
    { global: { stubs: { PlayerFicha: true, PlayerStatsByRival: true, PlayerCareerStats, UiBackButton: true } } },
  );
  wrappers.push(w);
  await flushPromises();
  return w;
}

beforeEach(() => {
  vi.clearAllMocks();
  route.query = {};
});
afterEach(() => wrappers.splice(0).forEach((w) => w.unmount()));

describe("player page year filter", () => {
  it("populates the year from the URL", async () => {
    route.query = { year: "2024" };
    const w = await mountPage();
    expect(w.get("#ychange").attributes("data-year")).toBe("2024");
    expect(statsSpy.mock.calls[0]![0]()).toBe("2024");
  });

  it("writes the year when it changes", async () => {
    const w = await mountPage();
    await w.get("#ychange").trigger("click");
    await flushPromises();
    expect(route.query.year).toBe("2025");
  });

  it("has no year by default", async () => {
    await mountPage();
    expect(statsSpy.mock.calls[0]![0]()).toBeUndefined();
  });
});
