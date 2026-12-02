/**
 * Spec 028: the statistics overview shows the summary header to everyone while
 * statistics are public, and the sign-in prompt only when they are not.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { computed, defineComponent, h, ref, Suspense, watch } from "vue";

const canView = ref(true);
const apiMock = vi.fn();

vi.mock("~/composables/useStatisticsAccess", () => ({
  useStatisticsAccess: () => ({ canViewFullStatistics: computed(() => canView.value) }),
}));

vi.stubGlobal("computed", computed);
vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useHead", vi.fn());
vi.stubGlobal("useNuxtApp", () => ({ $api: apiMock }));
vi.stubGlobal(
  "useAsyncData",
  async (_key: string, fetcher: () => Promise<unknown>, options?: { watch?: unknown[] }) => {
    const data = ref<unknown>(null);
    const run = async () => {
      data.value = await fetcher();
    };
    // Registered before the first await so it is bound to (and stopped with) the component
    if (options?.watch) watch(options.watch as never, run);
    await run();
    return { data };
  },
);

import StatisticsIndex from "../index.vue";

const StatsHeader = defineComponent({
  name: "StatsHeader",
  props: { summary: { type: Object, default: null } },
  setup: (props) => () => h("div", { "data-testid": "stats-header" }, String((props.summary as { totalGames?: number } | null)?.totalGames ?? "")),
});

const wrappers: VueWrapper[] = [];

async function mountPage() {
  const wrapper = mount(
    defineComponent({ render: () => h(Suspense, null, { default: () => h(StatisticsIndex) }) }),
    {
      global: {
        stubs: { StatsHeader, StatsTitle: true, NuxtLink: { template: "<a><slot /></a>" } },
      },
    },
  );
  wrappers.push(wrapper);
  await flushPromises();
  return wrapper;
}

describe("statistics overview access", () => {
  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
  });

  beforeEach(() => {
    apiMock.mockReset();
    apiMock.mockResolvedValue({ data: { totalGames: 12 } });
    canView.value = true;
  });

  it("shows the summary header and loads the summary when full statistics are available", async () => {
    const wrapper = await mountPage();

    expect(apiMock).toHaveBeenCalledWith("/api/v1/statistics/team/summary");
    expect(wrapper.get('[data-testid="stats-header"]').text()).toBe("12");
    expect(wrapper.text()).not.toContain("Iniciá sesión");
  });

  it("shows the sign-in prompt and requests nothing when statistics are restricted", async () => {
    canView.value = false;
    const wrapper = await mountPage();

    expect(apiMock).not.toHaveBeenCalled();
    expect(wrapper.find('[data-testid="stats-header"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("Iniciá sesión");
  });

  it("loads the summary when access opens after the first render", async () => {
    canView.value = false;
    const wrapper = await mountPage();
    expect(apiMock).not.toHaveBeenCalled();

    canView.value = true;
    await flushPromises();

    expect(apiMock).toHaveBeenCalledWith("/api/v1/statistics/team/summary");
    expect(wrapper.find('[data-testid="stats-header"]').exists()).toBe(true);
  });
});
