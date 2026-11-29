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
import { computed, defineComponent, h, nextTick, ref, Suspense, watch } from "vue";

const { route, apiMock } = await vi.hoisted(async () => {
  const { reactive } = await import("vue");
  return {
    route: reactive({ query: {} as Record<string, string> }),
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
      route.query = query;
    },
  }),
}));

vi.mock("nuxt/app", () => ({
  useNuxtApp: () => ({ $api: apiMock }),
  useHead: vi.fn(),
  useAsyncData: async (_key: string, fetcher: () => Promise<unknown>) => {
    const data = ref<unknown>(null);
    const refresh = async () => {
      data.value = await fetcher();
    };
    await refresh();
    return { data, pending: ref(false), refresh };
  },
}));

vi.stubGlobal("computed", computed);
vi.stubGlobal("ref", ref);
vi.stubGlobal("watch", watch);
vi.stubGlobal("nextTick", nextTick);
vi.stubGlobal("definePageMeta", vi.fn());

import Games from "../index.vue";

const select = (name: string) =>
  defineComponent({
    name,
    inheritAttrs: false,
    props: { modelValue: { type: String, default: "" } },
    emits: ["update:modelValue"],
    setup(props, { emit, attrs }) {
      return () =>
        h(
          "select",
          {
            ...attrs,
            value: props.modelValue,
            onChange: (e: Event) =>
              emit("update:modelValue", (e.target as HTMLSelectElement).value),
          },
          ["ALL", "COMPLETED", "SCHEDULED", "WIN", "LOSS", "team-1"].map((v) =>
            h("option", { value: v }, v),
          ),
        );
    },
  });

async function mountPage() {
  const w = trackedMount(
    defineComponent({ render: () => h(Suspense, null, { default: () => h(Games) }) }),
    {
      global: {
        stubs: {
          UButton: true,
          ConfirmationModal: true,
          GameStatusBadge: true,
          GameResultSelect: select("GameResultSelect"),
          GameStatusSelect: select("GameStatusSelect"),
          UiTeamSelect: select("UiTeamSelect"),
        },
      },
    },
  );
  await flushPromises();
  return w;
}

const lastQuery = () => apiMock.mock.calls.at(-1)?.[1].query;

beforeEach(() => {
  vi.clearAllMocks();
  route.query = {};
  apiMock.mockResolvedValue({ data: [] });
});

describe("admin games filters in the URL", () => {
  it("requests everything with no params", async () => {
    await mountPage();
    expect(lastQuery()).toEqual({ limit: 100 });
  });

  it("keeps old shared links working: status, result and opponentTeamId populate controls and request", async () => {
    route.query = { status: "COMPLETED", result: "WIN", opponentTeamId: "team-1" };
    const w = await mountPage();
    expect((w.get("#status").element as HTMLSelectElement).value).toBe("COMPLETED");
    expect((w.get("#result").element as HTMLSelectElement).value).toBe("WIN");
    expect((w.get("#opponentTeamId").element as HTMLSelectElement).value).toBe("team-1");
    expect(lastQuery()).toEqual({
      status: "COMPLETED",
      result: "WIN",
      opponentTeamId: "team-1",
      limit: 100,
    });
  });

  it("writes changes back to the URL (it did not before)", async () => {
    const w = await mountPage();
    await w.get("#status").setValue("SCHEDULED");
    await flushPromises();
    expect(route.query.status).toBe("SCHEDULED");
    await w.get("#result").setValue("LOSS");
    await flushPromises();
    expect(route.query).toEqual({ status: "SCHEDULED", result: "LOSS" });
  });

  it("removes opponentTeamId when Todos is chosen", async () => {
    route.query = { opponentTeamId: "team-1" };
    const w = await mountPage();
    await w.get("#opponentTeamId").setValue("ALL");
    await flushPromises();
    expect(route.query.opponentTeamId).toBeUndefined();
    expect(lastQuery().opponentTeamId).toBeUndefined();
  });

  it("falls back to all for an invalid status and cleans the URL", async () => {
    route.query = { status: "banana" };
    await mountPage();
    expect(route.query.status).toBeUndefined();
    expect(lastQuery().status).toBeUndefined();
  });

  it("refetches when a filter changes", async () => {
    const w = await mountPage();
    const before = apiMock.mock.calls.length;
    await w.get("#status").setValue("COMPLETED");
    await flushPromises();
    expect(apiMock.mock.calls.length).toBeGreaterThan(before);
    expect(lastQuery().status).toBe("COMPLETED");
  });
});
