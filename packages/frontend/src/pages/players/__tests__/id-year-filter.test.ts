import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount, flushPromises, type VueWrapper } from "@vue/test-utils";
import { computed, defineComponent, h, onMounted, ref, Suspense, watch } from "vue";

const { route, replaceSpy, statsSpy, positionsState, access, session } = await vi.hoisted(async () => {
  const { reactive, ref } = await import("vue");
  return {
    access: ref(true),
    session: { isAuthenticated: true, status: "ACTIVE" },
    route: reactive({ query: {} as Record<string, string>, params: { id: "p1" } }),
    replaceSpy: vi.fn(),
    statsSpy: vi.fn(),
    positionsState: { groups: ref<unknown[]>([]), goalkeeper: ref<unknown>(null) },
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
  useGetPlayerById: async () => ({ player: ref({ firstName: "Ana", lastName: "G", status: session.status }), pending: ref(false), error: ref(null), refresh: vi.fn() }),
}));
vi.mock("~/composables/useGetPlayerStatsById", () => ({
  useGetPlayerStatsById: async (_id: string, opts: { year: { value: string | undefined } }) => {
    statsSpy(() => opts.year.value);
    return { stats: ref(null), availableYears: ref([2024, 2025]), error: ref(null), refresh: vi.fn() };
  },
}));
vi.mock("~/composables/useGetPlayerPositionsById", () => ({
  useGetPlayerPositionsById: async () => ({
    groups: positionsState.groups,
    goalkeeper: positionsState.goalkeeper,
  }),
}));
vi.mock("~/stores/auth", () => ({ useAuthStore: () => ({ get isAuthenticated() { return session.isAuthenticated; } }) }));
vi.mock("~/composables/useStatisticsAccess", () => ({
  useStatisticsAccess: () => ({ canViewFullStatistics: access }),
}));

vi.stubGlobal("computed", computed);
vi.stubGlobal("watch", watch);
vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useHead", vi.fn());
vi.stubGlobal("useSeoMeta", vi.fn());
vi.stubGlobal("useRuntimeConfig", () => ({ public: { appUrl: "https://example.test" } }));
vi.stubGlobal("onMounted", onMounted);
const navigateToSpy = vi.fn();
vi.stubGlobal("navigateTo", navigateToSpy);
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
  positionsState.groups.value = [];
  positionsState.goalkeeper.value = null;
  access.value = true;
  session.isAuthenticated = true;
  session.status = "ACTIVE";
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

describe("player page positions (spec 026)", () => {
  it("shows no positions or goalkeeper block when the player has no history", async () => {
    const w = await mountPage();
    expect(w.text()).not.toContain("Posiciones jugadas");
    expect(w.text()).not.toContain("Como arquero");
  });

  it("shows the grouped positions played", async () => {
    positionsState.groups.value = [
      { group: "DEFENDER", appearances: 3, positions: [{ position: "CB", appearances: 3 }] },
    ];
    const w = await mountPage();
    expect(w.text()).toContain("Posiciones jugadas");
    expect(w.text()).toContain("Defensor");
    expect(w.text()).not.toContain("Como arquero");
  });

  it("shows the goalkeeper record for a player who kept goal", async () => {
    positionsState.goalkeeper.value = { games: 3, goalsConceded: 3, cleanSheets: 1 };
    const w = await mountPage();
    expect(w.text()).toContain("Como arquero");
    expect(w.text()).toContain("Vallas invictas");
  });
});

describe("player page rival statistics (spec 028)", () => {
  it("shows the per-rival statistics block whenever full statistics are available", async () => {
    access.value = true;
    const w = await mountPage();
    expect(w.html()).toContain("player-stats-by-rival-stub");
  });

  it("hides the per-rival statistics block when statistics are restricted", async () => {
    access.value = false;
    const w = await mountPage();
    expect(w.html()).not.toContain("player-stats-by-rival-stub");
  });
});

describe("player page visibility", () => {
  it.each(["ACTIVE", "INACTIVE"])(
    "keeps a signed-out visitor on the page of a %s player",
    async (status) => {
      session.isAuthenticated = false;
      session.status = status;
      await mountPage();
      expect(navigateToSpy).not.toHaveBeenCalled();
    },
  );
});
