/**
 * Spec 028: the tournament and status filters of the top-scorers page show to
 * everyone while full statistics are available, and stay hidden otherwise.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { computed, defineComponent, h, ref, Suspense, watch, watchEffect } from "vue";

const canView = ref(true);

vi.mock("~/composables/useStatisticsAccess", () => ({
  useStatisticsAccess: () => ({ canViewFullStatistics: computed(() => canView.value) }),
}));
vi.mock("~/composables/useStatsFilters", () => ({
  useStatsFilters: () => ({
    playerStatus: ref("ACTIVE"),
    tournament: ref(""),
    year: ref(""),
  }),
}));

vi.stubGlobal("computed", computed);
vi.stubGlobal("ref", ref);
vi.stubGlobal("watch", watch);
vi.stubGlobal("watchEffect", watchEffect);
vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useHead", vi.fn());
vi.stubGlobal("useNuxtApp", () => ({ $api: vi.fn().mockResolvedValue({ data: [] }) }));
vi.stubGlobal("useAsyncData", async () => ({
  data: ref({ data: [] }),
  status: ref("success"),
  refresh: vi.fn(),
}));

import TopScorers from "../top-scorers.vue";

const wrappers: VueWrapper[] = [];

const StatsField = defineComponent({
  name: "StatsField",
  props: { label: { type: String, default: "" } },
  setup: (props, { slots }) => () => h("div", { "data-field": props.label }, slots.default?.()),
});
const Passthrough = (name: string) =>
  defineComponent({ name, setup: (_p, { slots }) => () => h("div", { "data-stub": name }, slots.default?.()) });

async function mountPage() {
  const wrapper = mount(
    defineComponent({ render: () => h(Suspense, null, { default: () => h(TopScorers) }) }),
    {
      global: {
        stubs: {
          StatsField,
          StatsFilterBar: Passthrough("StatsFilterBar"),
          StatsTitle: true,
          StatsRanked: true,
          YearSelect: true,
          TournamentSelect: true,
          UiPlayerStatusSelect: Passthrough("UiPlayerStatusSelect"),
        },
      },
    },
  );
  wrappers.push(wrapper);
  await flushPromises();
  return wrapper;
}

describe("top scorers page filters", () => {
  beforeEach(() => {
    canView.value = true;
  });
  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
  });

  it("shows the year, tournament and status filters to everyone while statistics are public", async () => {
    const wrapper = await mountPage();

    expect(wrapper.find('[data-field="Año"]').exists()).toBe(true);
    expect(wrapper.find('[data-field="Torneo"]').exists()).toBe(true);
    expect(wrapper.find('[data-field="Estado"]').exists()).toBe(true);
  });

  it("hides the tournament and status filters when statistics are restricted", async () => {
    canView.value = false;
    const wrapper = await mountPage();

    expect(wrapper.find('[data-field="Año"]').exists()).toBe(true);
    expect(wrapper.find('[data-field="Torneo"]').exists()).toBe(false);
    expect(wrapper.find('[data-field="Estado"]').exists()).toBe(false);
  });

  it("shows the active-player notice above the filters when the status filter is available", async () => {
    const wrapper = await mountPage();
    const html = wrapper.html();

    expect(wrapper.findAll('[data-testid="active-rule-notice"]')).toHaveLength(1);
    expect(html.indexOf("active-rule-notice")).toBeLessThan(html.indexOf('data-stub="StatsFilterBar"'));
  });

  it("shows no notice when the page has no status filter for the visitor", async () => {
    canView.value = false;
    const wrapper = await mountPage();

    expect(wrapper.find('[data-testid="active-rule-notice"]').exists()).toBe(false);
  });
});
