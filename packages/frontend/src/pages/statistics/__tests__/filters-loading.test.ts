/**
 * SC-002 for private statistics pages: they fetch on the client, so a filtered
 * link must send the URL filters in the very first request and show the
 * loading state meanwhile, never unfiltered rows.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount, flushPromises, type VueWrapper } from "@vue/test-utils";
import { computed, defineComponent, h, ref, Suspense, watch } from "vue";

const { route, apiMock, gate } = await vi.hoisted(async () => {
  const { reactive } = await import("vue");
  return {
    route: reactive({ query: {} as Record<string, string> }),
    apiMock: vi.fn(),
    gate: { release: () => {} },
  };
});

vi.mock("vue-router", () => ({
  useRoute: () => route,
  useRouter: () => ({
    push: async ({ query }: { query: Record<string, string> }) => {
      route.query = query;
    },
    replace: async ({ query }: { query: Record<string, string> }) => {
      route.query = query;
    },
  }),
}));

vi.stubGlobal("computed", computed);
vi.stubGlobal("watch", watch);
vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useHead", vi.fn());
vi.stubGlobal("useRoute", () => route);
vi.stubGlobal("useNuxtApp", () => ({ $api: apiMock }));
// Client-only fetch (`server: false`): setup completes while the request is pending.
vi.stubGlobal(
  "useAsyncData",
  async (_key: string, fetcher: () => Promise<unknown>) => {
    const data = ref<unknown>(null);
    const pending = ref(true);
    const refresh = async () => {
      pending.value = true;
      data.value = await fetcher();
      pending.value = false;
    };
    void refresh();
    return { data, pending, refresh };
  },
);

import Years from "../years.vue";

const wrappers: VueWrapper[] = [];
const seen: { loading: boolean; rows: unknown[] }[] = [];
const StatsTableByYear = defineComponent({
  props: { rows: { type: Array, default: () => [] }, loading: Boolean },
  setup(props) {
    return () => {
      seen.push({ loading: props.loading, rows: props.rows as unknown[] });
      return h("div");
    };
  },
});

async function mountPage() {
  const w = mount(
    defineComponent({ render: () => h(Suspense, null, { default: () => h(Years) }) }),
    {
      global: {
        stubs: {
          StatsTableByYear,
          StatsTitle: true,
          StatsFilterBar: true,
          StatsField: true,
          YearSelect: true,
        },
      },
    },
  );
  wrappers.push(w);
  await flushPromises();
  return w;
}

beforeEach(() => {
  vi.clearAllMocks();
  seen.length = 0;
  route.query = {};
  apiMock.mockImplementation(
    () =>
      new Promise((resolve) => {
        gate.release = () => resolve({ data: [{ period: "2025" }] });
      }),
  );
});
afterEach(() => wrappers.splice(0).forEach((w) => w.unmount()));

describe("statistics page opened from a filtered link", () => {
  it("sends the URL filters in the first request", async () => {
    route.query = { year: "2025", tournament: "Copa" };
    await mountPage();
    expect(apiMock).toHaveBeenCalledTimes(1);
    expect(apiMock.mock.calls[0]![1].query).toEqual({
      year: "2025",
      tournamentName: "Copa",
    });
  });

  it("shows the loading state and no rows until the filtered request returns", async () => {
    route.query = { year: "2025" };
    await mountPage();
    expect(seen.every((s) => s.loading && s.rows.length === 0)).toBe(true);
    gate.release();
    await flushPromises();
    const last = seen.at(-1)!;
    expect(last.loading).toBe(false);
    expect(last.rows).toHaveLength(1);
  });

  it("does not refetch when an unrelated param changes", async () => {
    await mountPage();
    gate.release();
    await flushPromises();
    route.query = { redirect: "/x" };
    await flushPromises();
    expect(apiMock).toHaveBeenCalledTimes(1);
  });

  it("refetches when a filter param changes", async () => {
    await mountPage();
    gate.release();
    await flushPromises();
    route.query = { year: "2024" };
    await flushPromises();
    expect(apiMock).toHaveBeenCalledTimes(2);
    expect(apiMock.mock.calls[1]![1].query).toEqual({ year: "2024" });
  });
});
