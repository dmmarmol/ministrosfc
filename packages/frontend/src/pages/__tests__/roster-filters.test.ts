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

const { route, pushSpy, replaceSpy, auth, apiMock } = await vi.hoisted(async () => {
  const { reactive } = await import("vue");
  const route = reactive({ query: {} as Record<string, string> });
  return {
    route,
    pushSpy: vi.fn(),
    replaceSpy: vi.fn(),
    auth: { isAuthenticated: false },
    apiMock: vi.fn(),
  };
});

vi.mock("vue-router", () => ({
  useRoute: () => route,
  useRouter: () => ({
    push: async ({ query }: { query: Record<string, string> }) => {
      pushSpy(query);
      route.query = query;
    },
    replace: async ({ query }: { query: Record<string, string> }) => {
      replaceSpy(query);
      route.query = query;
    },
  }),
}));

vi.mock("~/stores/auth", () => ({ useAuthStore: () => auth }));

vi.stubGlobal("computed", computed);
vi.stubGlobal("watch", watch);
vi.stubGlobal("definePageMeta", vi.fn());
vi.stubGlobal("useHead", vi.fn());
vi.stubGlobal("useNuxtApp", () => ({ $api: apiMock }));
vi.stubGlobal(
  "useAsyncData",
  async (
    _key: string,
    fetcher: () => Promise<unknown>,
    opts?: { watch?: unknown[] },
  ) => {
    const data = ref<unknown>(null);
    const pending = ref(true);
    const run = async () => {
      pending.value = true;
      data.value = await fetcher();
      pending.value = false;
    };
    await run();
    if (opts?.watch) watch(opts.watch as never, run);
    return { data, pending };
  },
);

import Roster from "../roster.vue";
import RosterGroups from "~/components/pages/roster/RosterGroups.vue";

const players = [
  {
    id: "1",
    firstName: "Ana",
    lastName: "Active",
    nickname: null,
    position: "CF",
    jerseyNumber: 9,
    photoUrl: null,
    status: "ACTIVE",
    playerType: "REGISTERED",
  },
];

async function mountPage() {
  const wrapper = trackedMount(
    defineComponent({ render: () => h(Suspense, null, { default: () => h(Roster) }) }),
    { global: { stubs: { PlayerFicha: true } } },
  );
  await flushPromises();
  return wrapper;
}

const rosterCalls = () =>
  apiMock.mock.calls.filter(([url]) => url === "/api/v1/players");
const lastStatus = () => rosterCalls().at(-1)?.[1].query.status;

beforeEach(() => {
  vi.clearAllMocks();
  route.query = {};
  auth.isAuthenticated = false;
  apiMock.mockImplementation(async (url: string) =>
    url === "/api/v1/players" ? { data: players } : { data: [] },
  );
});

describe("roster page filters in the URL", () => {
  it("shows the status dropdown to signed-out visitors, defaulting to Activos", async () => {
    const w = await mountPage();
    const select = w.get("select#statusFilter");
    expect((select.element as HTMLSelectElement).value).toBe("ACTIVE");
    expect(lastStatus()).toBe("ACTIVE");
  });

  it("signed out: choosing Todos writes statusFilter=ALL and requests every status", async () => {
    const w = await mountPage();
    await w.get("select#statusFilter").setValue("ALL");
    await flushPromises();
    expect(route.query.statusFilter).toBe("ALL");
    expect(lastStatus()).toBe("ALL");
  });

  it("signed out: choosing Inactivos writes statusFilter=INACTIVE", async () => {
    const w = await mountPage();
    await w.get("select#statusFilter").setValue("INACTIVE");
    await flushPromises();
    expect(route.query.statusFilter).toBe("INACTIVE");
    expect(lastStatus()).toBe("INACTIVE");
  });

  it("signed in: no param shows Todos and requests every status", async () => {
    auth.isAuthenticated = true;
    const w = await mountPage();
    expect((w.get("select#statusFilter").element as HTMLSelectElement).value).toBe("ALL");
    expect(lastStatus()).toBe("ALL");
  });

  it("signed in: statusFilter=ALL is cleaned from the URL", async () => {
    auth.isAuthenticated = true;
    route.query = { statusFilter: "ALL" };
    await mountPage();
    expect(route.query.statusFilter).toBeUndefined();
    expect(replaceSpy).toHaveBeenCalled();
  });

  it("signed in: Activos is written and Todos removes it again", async () => {
    auth.isAuthenticated = true;
    const w = await mountPage();
    await w.get("select#statusFilter").setValue("ACTIVE");
    await flushPromises();
    expect(route.query.statusFilter).toBe("ACTIVE");
    await w.get("select#statusFilter").setValue("ALL");
    await flushPromises();
    expect(route.query.statusFilter).toBeUndefined();
  });

  it("populates the status control from statusFilter=INACTIVE", async () => {
    route.query = { statusFilter: "INACTIVE" };
    const w = await mountPage();
    expect((w.get("select#statusFilter").element as HTMLSelectElement).value).toBe("INACTIVE");
    expect(lastStatus()).toBe("INACTIVE");
  });

  it("falls back and cleans an invalid statusFilter", async () => {
    route.query = { statusFilter: "banana" };
    await mountPage();
    expect(route.query.statusFilter).toBeUndefined();
    expect(lastStatus()).toBe("ACTIVE");
  });

  it("populates search and position from the URL", async () => {
    route.query = { search: "gom", positionFilter: "CF" };
    const w = await mountPage();
    expect((w.get("input#search").element as HTMLInputElement).value).toBe("gom");
    expect((w.get("select#positionFilter").element as HTMLSelectElement).value).toBe("CF");
  });

  it("cleans an invalid positionFilter", async () => {
    route.query = { positionFilter: "banana" };
    const w = await mountPage();
    expect(route.query.positionFilter).toBeUndefined();
    expect((w.get("select#positionFilter").element as HTMLSelectElement).value).toBe("");
  });

  it("searching looks across every status without writing statusFilter", async () => {
    route.query = { search: "ana" };
    await mountPage();
    expect(lastStatus()).toBe("ALL");
    expect(route.query.statusFilter).toBeUndefined();
  });

  it("uses the control id as the DOM id of every filter", async () => {
    const w = await mountPage();
    for (const id of ["search", "positionFilter", "statusFilter"]) {
      expect(w.find(`#${id}`).exists()).toBe(true);
    }
  });
});

describe("roster sections use the current position", () => {
  const mk = (id: string, position: string, currentPosition: string) => ({
    ...players[0],
    id,
    firstName: id,
    position,
    currentPosition,
    jerseyNumber: null,
  });

  it("places players by current position and wing-backs under midfield", async () => {
    apiMock.mockImplementation(async (url: string) =>
      url === "/api/v1/players"
        ? {
            data: [
              mk("keeper-now-forward", "GK", "CF"),
              mk("wingback", "CB", "RWB"),
              mk("fullback", "CF", "LB"),
            ],
          }
        : { data: [] },
    );
    const w = await mountPage();
    const groups = w.findComponent(RosterGroups).props("groups") as {
      title: string;
      items: { id: string }[];
    }[];
    const where = (id: string) =>
      groups.find((g) => g.items.some((i) => i.id === id))?.title;

    expect(where("keeper-now-forward")).toBe("Ataque");
    expect(where("wingback")).toBe("Mediocampo");
    expect(where("fullback")).toBe("Defensa");
  });
});
