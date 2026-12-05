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

vi.mock("~/composables/usePlayers", () => ({
  usePlayers: () => ({ updatePlayerStatusSelection: vi.fn() }),
}));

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
    const refresh = async () => {
      data.value = await fetcher();
    };
    await refresh();
    return { data, pending, refresh };
  },
);

import Players from "../index.vue";

const select = (name: string) =>
  defineComponent({
    name,
    inheritAttrs: false,
    props: { modelValue: { type: String, default: "" } },
    emits: ["update:modelValue"],
    setup(props, { emit, attrs }) {
      return () =>
        h("select", {
          ...attrs,
          value: props.modelValue,
          onChange: (e: Event) =>
            emit("update:modelValue", (e.target as HTMLSelectElement).value),
        }, [
          h("option", { value: "ALL" }, "ALL"),
          h("option", { value: "ACTIVE" }, "ACTIVE"),
          h("option", { value: "INACTIVE" }, "INACTIVE"),
          h("option", { value: "CF" }, "CF"),
        ]);
    },
  });

const UInput = defineComponent({
  inheritAttrs: false,
  props: { modelValue: { type: String, default: "" } },
  emits: ["update:modelValue"],
  setup(props, { emit, attrs }) {
    return () =>
      h("input", {
        ...attrs,
        value: props.modelValue,
        onInput: (e: Event) => emit("update:modelValue", (e.target as HTMLInputElement).value),
      });
  },
});

let shown: unknown[] = [];
const PlayersTable = defineComponent({
  props: { players: { type: Array, default: () => [] } },
  setup(props) {
    return () => {
      shown = props.players as unknown[];
      return h("div");
    };
  },
});

const rows = [
  { id: "1", firstName: "Ana", lastName: "Gomez", position: "CF", status: "ACTIVE" },
  { id: "2", firstName: "Bob", lastName: "Ruiz", position: "GK", status: "INACTIVE" },
];

async function mountPage() {
  const w = trackedMount(
    defineComponent({ render: () => h(Suspense, null, { default: () => h(Players) }) }),
    {
      global: {
        stubs: {
          UInput,
          UButton: true,
          UiPlayerStatusSelect: select("UiPlayerStatusSelect"),
          UiPositionSelect: select("UiPositionSelect"),
          PlayersTable,
          PlayerDeleteModal: true,
          ConfirmationModal: true,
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
  vi.useRealTimers();
  route.query = {};
  shown = [];
  apiMock.mockResolvedValue({ data: rows });
});

describe("admin players filters in the URL", () => {
  it("shows every player with no params, from one public request for all statuses", async () => {
    await mountPage();
    expect(shown).toHaveLength(2);
    const query = lastQuery();
    expect(query.status).toBe("ALL");
    // `extend` needs the token, which the server render lacks
    expect(query.extend).toBeUndefined();
  });

  it("resolves the inviter name from the same list", async () => {
    apiMock.mockResolvedValue({
      data: [
        { ...rows[0], id: "1", invitedById: "2" },
        { ...rows[1], id: "2", invitedById: null },
        { ...rows[1], id: "3", invitedById: "unknown" },
      ],
    });
    await mountPage();
    const byId = Object.fromEntries((shown as any[]).map((p) => [p.id, p.invitedByName]));
    expect(byId).toEqual({ "1": "Bob Ruiz", "2": null, "3": null });
  });

  it("populates all three controls and filters the list from the URL", async () => {
    route.query = { statusFilter: "INACTIVE", search: "bob", posFilter: "GK" };
    const w = await mountPage();
    expect((w.get("#search").element as HTMLInputElement).value).toBe("bob");
    expect((w.get("#statusFilter").element as HTMLSelectElement).value).toBe("INACTIVE");
    expect(shown).toHaveLength(1);
    expect(lastQuery().status).toBe("ALL");
  });

  it("filters by status without another request, and Todos brings everyone back", async () => {
    const w = await mountPage();
    apiMock.mockClear();
    await w.get("#statusFilter").setValue("ACTIVE");
    await flushPromises();
    expect(route.query.statusFilter).toBe("ACTIVE");
    expect((shown as any[]).map((p) => p.id)).toEqual(["1"]);
    await w.get("#statusFilter").setValue("INACTIVE");
    await flushPromises();
    expect((shown as any[]).map((p) => p.id)).toEqual(["2"]);
    await w.get("#statusFilter").setValue("ALL");
    await flushPromises();
    expect(route.query.statusFilter).toBeUndefined();
    expect(shown).toHaveLength(2);
    expect(apiMock).not.toHaveBeenCalled();
  });

  it("writes the position and filters the list", async () => {
    const w = await mountPage();
    await w.get("#posFilter").setValue("CF");
    await flushPromises();
    expect(route.query.posFilter).toBe("CF");
    expect(shown).toHaveLength(1);
  });

  it("writes the search after the debounce, with a replace", async () => {
    vi.useFakeTimers();
    const w = await mountPage();
    await w.get("#search").setValue("ana");
    await vi.advanceTimersByTimeAsync(300);
    expect(route.query.search).toBe("ana");
    expect(replaceSpy).toHaveBeenCalled();
  });

  it("cleans invalid values", async () => {
    route.query = { statusFilter: "banana", posFilter: "nope" };
    await mountPage();
    expect(route.query.statusFilter).toBeUndefined();
    expect(route.query.posFilter).toBeUndefined();
  });
});
