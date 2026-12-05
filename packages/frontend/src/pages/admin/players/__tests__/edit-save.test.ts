import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, Suspense } from "vue";

const mocks = vi.hoisted(() => ({
  api: vi.fn(),
  push: vi.fn(),
  auth: { isAdmin: true },
  returnUrl: "",
  payload: vi.fn(),
  hasInvalid: { value: false },
}));

vi.mock("nuxt/app", async () => {
  const { ref } = await import("vue");
  return {
    useNuxtApp: () => ({ $api: mocks.api }),
    useHead: vi.fn(),
    useAsyncData: async (_key: string, fetcher: () => Promise<unknown>) => ({
      data: ref(await fetcher()),
      pending: ref(false),
    }),
  };
});
vi.mock("vue-router", () => ({
  useRoute: () => ({ params: { id: "p1" } }),
  useRouter: () => ({ push: mocks.push }),
  onBeforeRouteLeave: vi.fn(),
}));
vi.mock("~/stores/auth", () => ({ useAuthStore: () => mocks.auth }));
vi.mock("~/composables/useQueryParams", () => ({
  useQueryParams: () => ({ get: () => mocks.returnUrl }),
}));
vi.mock("~/composables/usePlayerGames", async () => {
  const { ref } = await import("vue");
  return {
    usePlayerGames: async () => ({
      limit: ref("50"),
      sort: ref("desc"),
      rowsWithDrafts: ref([]),
      pending: ref(false),
      error: ref(null),
      setDraft: vi.fn(),
      hasInvalid: mocks.hasInvalid,
      payload: mocks.payload,
    }),
  };
});
vi.mock("~/components/pages/admin/players/PlayerForm.vue", async () => {
  const { defineComponent, h } = await import("vue");
  return {
    default: defineComponent({
      name: "PlayerForm",
      props: { formId: String, hideSubmit: Boolean },
      emits: ["submit"],
      setup(props, { emit, slots }) {
        return () =>
          h("form", {
            id: props.formId,
            onSubmit: (e: Event) => {
              e.preventDefault();
              const data = new FormData();
              data.append("firstName", "Ana");
              emit("submit", data);
            },
          }, [slots.buttons?.()]);
      },
    }),
  };
});
vi.mock("~/components/pages/admin/players/PlayerGamesPanel.vue", async () => {
  const { defineComponent, h } = await import("vue");
  return { default: defineComponent({ name: "PlayerGamesPanel", setup: () => () => h("section", { "data-testid": "panel" }) }) };
});

const UButton = defineComponent({
  inheritAttrs: false,
  props: { to: { type: String, default: "" }, type: { type: String, default: "button" }, form: { type: String, default: "" } },
  setup(props, { slots, attrs }) {
    return () =>
      props.to
        ? h("a", { href: props.to }, slots.default?.())
        : h("button", { type: props.type, form: props.form || undefined, disabled: (attrs as any).disabled, onClick: (attrs as any).onClick }, slots.default?.());
  },
});

import Edit from "../[id]/edit.vue";

const player = { id: "p1", firstName: "Ana", lastName: "Gomez", status: "ACTIVE", statusMode: "AUTO" };

async function mountPage() {
  vi.stubGlobal("definePageMeta", vi.fn());
  const w = mount(
    defineComponent({
      render: () => h(Suspense, null, { default: () => h(Edit) }),
    }),
    {
      attachTo: document.body,
      global: {
        stubs: { UButton, UiUnsavedChangesModal: true, UiBackButton: true, UiLoadingOverlay: true, PlayerDeleteModal: true, NuxtLink: true },
      },
    },
  );
  await flushPromises();
  return w;
}

const saveButton = (w: ReturnType<typeof mount>) =>
  w.findAll("button").find((b) => b.attributes("type") === "submit")!;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.isAdmin = true;
  mocks.returnUrl = "";
  mocks.hasInvalid.value = false;
  mocks.payload.mockReturnValue(undefined);
  mocks.api.mockImplementation(async (url: string, opts?: { method?: string }) =>
    opts?.method === "PATCH" ? { data: player } : { data: player },
  );
});

describe("admin player edit: one save at the top right", () => {
  it("shows the title, Cancelar and Guardá los cambios in the header, none at the form bottom", async () => {
    const w = await mountPage();
    const header = w.get("[data-testid=game-form-header]");
    expect(header.text()).toContain("Editar Jugador");
    expect(header.text()).toContain("Cancelar");
    const save = saveButton(w);
    expect(save.text()).toContain("Guardá los cambios");
    expect(save.attributes("form")).toBe("player-form");
    expect(w.get("form").attributes("id")).toBe("player-form");
    expect(header.get("a").attributes("href")).toBe("/admin/players");
  });

  it("shows Eliminar for admins and hides it for non-admins", async () => {
    expect((await mountPage()).get("form").text()).toContain("Eliminar");
    mocks.auth.isAdmin = false;
    expect((await mountPage()).get("form").text()).not.toContain("Eliminar");
  });

  it("sends one PATCH with the form data and only the changed games, then goes back", async () => {
    mocks.payload.mockReturnValue([{ gameId: "g1", assists: 2 }]);
    mocks.returnUrl = "/admin/players?search=ana";
    const w = await mountPage();
    await w.get("form").trigger("submit");
    await flushPromises();
    const patches = mocks.api.mock.calls.filter(([, o]) => o?.method === "PATCH");
    expect(patches).toHaveLength(1);
    const body = patches[0]![1].body as FormData;
    expect(body.get("firstName")).toBe("Ana");
    expect(JSON.parse(body.get("games") as string)).toEqual([{ gameId: "g1", assists: 2 }]);
    expect(mocks.push).toHaveBeenCalledWith("/admin/players?search=ana");
  });

  it("sends no games field when nothing changed", async () => {
    const w = await mountPage();
    await w.get("form").trigger("submit");
    await flushPromises();
    const patch = mocks.api.mock.calls.find(([, o]) => o?.method === "PATCH")!;
    expect((patch[1].body as FormData).has("games")).toBe(false);
  });

  it("keeps the edits and does not navigate when the save fails", async () => {
    mocks.payload.mockReturnValue([{ gameId: "g1", assists: 2 }]);
    mocks.api.mockImplementation(async (_u: string, opts?: { method?: string }) => {
      if (opts?.method === "PATCH") throw new Error("Los goles de los jugadores superan los goles de Ministros.");
      return { data: player };
    });
    const w = await mountPage();
    await w.get("form").trigger("submit");
    await flushPromises();
    expect(w.text()).toContain("Los goles de los jugadores superan");
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.payload).toHaveBeenCalled(); // drafts untouched: nothing was discarded
  });

  it("does not save while a stat is invalid", async () => {
    mocks.hasInvalid.value = true;
    const w = await mountPage();
    await w.get("form").trigger("submit");
    await flushPromises();
    expect(mocks.api.mock.calls.some(([, o]) => o?.method === "PATCH")).toBe(false);
    expect(w.text()).toContain("número entero");
  });

  it("an editor sends only the games, and nothing when there are none", async () => {
    mocks.auth.isAdmin = false;
    mocks.payload.mockReturnValue([{ gameId: "g1", redCards: 1 }]);
    const w = await mountPage();
    await w.get("form").trigger("submit");
    await flushPromises();
    const patch = mocks.api.mock.calls.find(([, o]) => o?.method === "PATCH")!;
    const body = patch[1].body as FormData;
    expect([...body.keys()]).toEqual(["games"]);

    mocks.api.mockClear();
    mocks.payload.mockReturnValue(undefined);
    const w2 = await mountPage();
    await w2.get("form").trigger("submit");
    await flushPromises();
    expect(mocks.api.mock.calls.some(([, o]) => o?.method === "PATCH")).toBe(false);
  });

  it("Cancelar is a link: leaving sends no request", async () => {
    const w = await mountPage();
    const cancel = w.get("[data-testid=game-form-header] a");
    expect(cancel.element.tagName).toBe("A");
    expect(mocks.api.mock.calls.every(([, o]) => !o?.method)).toBe(true);
  });
});
