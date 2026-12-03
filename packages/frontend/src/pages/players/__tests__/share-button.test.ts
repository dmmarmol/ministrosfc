import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount, flushPromises, type VueWrapper } from "@vue/test-utils";
import { computed, defineComponent, h, onMounted, ref, Suspense, watch } from "vue";

const state = await vi.hoisted(async () => {
  const { ref } = await import("vue");
  return { player: ref<unknown>(null) };
});

vi.mock("~/composables/useGetPlayerById", async () => {
  const { ref } = await import("vue");
  return {
    useGetPlayerById: async () => ({
      player: state.player,
      pending: ref(false),
      error: ref(null),
      refresh: vi.fn(),
    }),
  };
});
vi.mock("~/composables/useGetPlayerStatsById", async () => {
  const { ref } = await import("vue");
  return {
    useGetPlayerStatsById: async () => ({
      stats: ref(null),
      availableYears: ref([]),
      error: ref(null),
      refresh: vi.fn(),
    }),
  };
});
vi.mock("~/composables/useGetPlayerPositionsById", async () => {
  const { ref } = await import("vue");
  return { useGetPlayerPositionsById: async () => ({ groups: ref([]), goalkeeper: ref(null) }) };
});
vi.mock("~/composables/useStatisticsAccess", async () => {
  const { ref } = await import("vue");
  return { useStatisticsAccess: () => ({ canViewFullStatistics: ref(true) }) };
});
vi.mock("~/composables/useUrlFilter", async () => {
  const { ref } = await import("vue");
  return { useUrlFilter: () => ref("") };
});

vi.stubGlobal("computed", computed);
vi.stubGlobal("watch", watch);
vi.stubGlobal("onMounted", onMounted);
vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useHead", vi.fn());
vi.stubGlobal("useSeoMeta", vi.fn());
vi.stubGlobal("useRoute", () => ({ params: { id: "p1" }, path: "/players/p1", query: {} }));
vi.stubGlobal("useRuntimeConfig", () => ({ public: { appUrl: "https://example.test" } }));

import Player from "../[id].vue";

const UiShareButton = defineComponent({
  name: "UiShareButton",
  props: { title: { type: [String, Function], default: "" } },
  setup: (props) => () => h("button", { "data-testid": "share", "data-title": String(props.title) }),
});

const wrappers: VueWrapper[] = [];
async function mountPage() {
  const w = mount(
    defineComponent({ render: () => h(Suspense, null, { default: () => h(Player) }) }),
    {
      global: {
        stubs: {
          PlayerFicha: true,
          PlayerStatsByRival: true,
          PlayerCareerStats: true,
          PlayerPositions: true,
          PlayerGoalkeeperStats: true,
          UiBackButton: true,
          UiShareButton,
        },
      },
    },
  );
  wrappers.push(w);
  await flushPromises();
  return w;
}

beforeEach(() => {
  state.player.value = { firstName: "Ana", lastName: "García", status: "ACTIVE" };
});
afterEach(() => wrappers.splice(0).forEach((w) => w.unmount()));

describe("player page share button (spec 037)", () => {
  it("shows a share button titled with the player's full name", async () => {
    const w = await mountPage();

    expect(w.get("[data-testid=share]").attributes("data-title")).toBe("Ana García");
  });

  it("shows no share button when the player is not found", async () => {
    state.player.value = null;
    const w = await mountPage();

    expect(w.find("[data-testid=share]").exists()).toBe(false);
  });
});
