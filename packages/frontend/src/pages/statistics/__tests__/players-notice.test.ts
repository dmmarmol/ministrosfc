/** Spec 028: the statistics players list explains "active" above its status filter. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { computed, defineComponent, h, ref, Suspense, watch } from "vue";

vi.mock("~/composables/useStatsFilters", () => ({
  useStatsFilters: () => ({
    year: ref(""),
    playerId: ref(""),
    playerStatus: ref("ACTIVE"),
    filters: ref({}),
  }),
}));
vi.mock("~/composables/useStatisticsAvailablePlayers", () => ({
  useStatisticsAvailablePlayers: () => ({ availablePlayers: ref([]) }),
}));

vi.stubGlobal("computed", computed);
vi.stubGlobal("watch", watch);
vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useHead", vi.fn());
vi.stubGlobal("useNuxtApp", () => ({ $api: vi.fn().mockResolvedValue({ data: [] }) }));
vi.stubGlobal("useAsyncData", async () => ({
  data: ref({ data: [] }),
  pending: ref(false),
  refresh: vi.fn(),
}));

import StatisticsPlayers from "../players/index.vue";

const wrappers: VueWrapper[] = [];
const Passthrough = (name: string) =>
  defineComponent({ name, setup: (_p, { slots }) => () => h("div", { "data-stub": name }, slots.default?.()) });

afterEach(() => wrappers.splice(0).forEach((w) => w.unmount()));

describe("statistics players list", () => {
  it("shows the notice once, above the filter bar", async () => {
    const wrapper = mount(
      defineComponent({ render: () => h(Suspense, null, { default: () => h(StatisticsPlayers) }) }),
      {
        global: {
          stubs: {
            StatsTitle: true,
            StatsFilterBar: Passthrough("StatsFilterBar"),
            StatsField: Passthrough("StatsField"),
            YearSelect: true,
            PlayerSelect: true,
            StatsTableByPlayer: true,
            UiPlayerStatusSelect: true,
          },
        },
      },
    );
    wrappers.push(wrapper);
    await flushPromises();
    const html = wrapper.html();

    expect(wrapper.findAll('[data-testid="active-rule-notice"]')).toHaveLength(1);
    expect(html.indexOf("active-rule-notice")).toBeLessThan(html.indexOf('data-stub="StatsFilterBar"'));
  });
});
