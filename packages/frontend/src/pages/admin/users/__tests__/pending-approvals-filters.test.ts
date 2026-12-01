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

vi.mock("~/composables/admin/useGetOrphanPlayers", () => ({
  useGetOrphanPlayers: () => ({ fetchPendingUserOrphanPlayers: vi.fn(async () => []) }),
}));

vi.stubGlobal("computed", computed);
vi.stubGlobal("ref", ref);
vi.stubGlobal("watch", watch);
vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useNuxtApp", () => ({ $api: apiMock }));

import Pending from "../pending-approvals.vue";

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

async function mountPage() {
  const w = trackedMount(
    defineComponent({ render: () => h(Suspense, null, { default: () => h(Pending) }) }),
    {
      global: {
        stubs: { UInput, UiBackButton: true, PendingApprovalQueue: true, UserMergePanel: true },
      },
    },
  );
  await flushPromises();
  return w;
}

const lastUrl = () => String(apiMock.mock.calls.at(-1)?.[0]);

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  route.query = {};
  apiMock.mockResolvedValue({ data: [] });
});

describe("pending approvals filters in the URL", () => {
  it("requests page 1, limit 20 by default and keeps the URL clean", async () => {
    await mountPage();
    expect(lastUrl()).toContain("page=1");
    expect(lastUrl()).toContain("limit=20");
    expect(route.query).toEqual({});
  });

  it("restores search, page and limit from the URL", async () => {
    route.query = { search: "x", page: "2", limit: "50" };
    const w = await mountPage();
    expect((w.get("#search").element as HTMLInputElement).value).toBe("x");
    expect(lastUrl()).toContain("search=x");
    expect(lastUrl()).toContain("page=2");
    expect(lastUrl()).toContain("limit=50");
  });

  it("changing the search returns to page 1 and preserves other params", async () => {
    vi.useFakeTimers();
    route.query = { page: "2", limit: "50", redirect: "/x" };
    const w = await mountPage();
    await w.get("#search").setValue("ana");
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(route.query).toEqual({ limit: "50", redirect: "/x", search: "ana" });
    expect(lastUrl()).toContain("search=ana");
    expect(lastUrl()).toContain("page=1");
  });

  it("does not refetch on every keystroke, only after the URL changes", async () => {
    vi.useFakeTimers();
    const w = await mountPage();
    const before = apiMock.mock.calls.length;
    await w.get("#search").setValue("a");
    await w.get("#search").setValue("an");
    await w.get("#search").setValue("ana");
    await flushPromises();
    expect(apiMock.mock.calls.length).toBe(before);
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    expect(apiMock.mock.calls.length).toBe(before + 1);
  });
});
