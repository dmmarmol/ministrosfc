import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { defineComponent, h, ref, unref } from "vue";
import { OPTION_FILTER_ALL, PlayerStatus } from "@ministrosfc/shared";

vi.mock("../Status/Badge.vue", async () => {
  const { defineComponent, h } = await import("vue");
  return {
    default: defineComponent({
      name: "UiPlayerStatusBadge",
      props: { status: { type: String, default: null } },
      setup: (p) => () => h("span", { class: "status-badge" }, p.status),
    }),
  };
});

const useAvailable = vi.fn();
vi.mock("~/composables/useStatisticsAvailablePlayers", () => ({
  useStatisticsAvailablePlayers: (...args: unknown[]) => useAvailable(...args),
}));

import PlayerSelect from "../Select.vue";

type Item = { value: string; label: string; status?: string | null };

// Renders the slots the real USelectMenu would, so the option markup can be asserted.
const USelectMenuStub = defineComponent({
  name: "USelectMenu",
  inheritAttrs: false,
  props: {
    modelValue: { type: [String, Object], default: undefined },
    items: { type: Array, default: () => [] },
    loading: Boolean,
    disabled: Boolean,
    searchInput: { type: [Boolean, Object], default: true },
    ui: { type: Object, default: () => ({}) },
    placeholder: String,
  },
  emits: ["update:modelValue"],
  setup(props, { slots, emit, attrs }) {
    return () =>
      h("div", { "data-testid": "menu", ...attrs, "data-loading": String(props.loading), "data-disabled": String(props.disabled), "data-search": String(!!props.searchInput), "data-content-class": (props.ui as { content?: string }).content, "data-item-class": (props.ui as { item?: string }).item, "data-base-class": (props.ui as { base?: string }).base, "data-placeholder": props.placeholder }, [
        h("div", { "data-testid": "leading" }, slots.default?.({ modelValue: props.modelValue })),
        ...(props.items as Item[]).map((item) =>
          h("div", { class: "option", "data-value": item.value, onClick: () => emit("update:modelValue", item.value) }, [
            h("span", { class: "lead" }, slots["item-leading"]?.({ item })),
            h("span", { class: "text" }, slots["item-label"]?.({ item })),
          ]),
        ),
        (props.items as Item[]).length === 0 ? h("div", { "data-testid": "empty" }, slots.empty?.()) : null,
        h("button", { "data-testid": "clear", onClick: () => emit("update:modelValue", undefined) }),
      ]);
  },
});

const items: Item[] = [
  { value: "a", label: "Ana Paz", status: "ACTIVE" },
  { value: "b", label: "Beto Ruiz", status: null },
  { value: "c", label: "Ana Paz", status: "INACTIVE" },
];

const remote = (pending = false, error: unknown = null) => ({
  availablePlayers: ref<Item[]>([
    { value: "r1", label: "Remoto Uno", status: "ACTIVE" },
    { value: "r2", label: "Remoto Dos", status: "INACTIVE" },
  ]),
  pending: ref(pending),
  error: ref(error),
});

beforeEach(() => {
  vi.clearAllMocks();
  useAvailable.mockReturnValue(remote());
});

function mountIt(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
  return mount(PlayerSelect, {
    props: { items, ...props } as never,
    attrs,
    global: { stubs: { USelectMenu: USelectMenuStub } },
  });
}

describe("UiPlayerSelect", () => {
  it("shows the name on the left and the player's status badge at the far right", () => {
    const row = mountIt().findAll(".option")[0]!.get(".text > div");
    expect(row.classes()).toEqual(expect.arrayContaining(["flex", "w-full", "justify-between"]));
    const children = row.element.children;
    expect(children[0]!.textContent).toBe("Ana Paz");
    expect(children[1]!.className).toContain("status-badge");
    expect(children[1]!.textContent).toBe("ACTIVE");
  });

  it("shows only the name when the player has no status", () => {
    const row = mountIt().findAll(".option")[1]!;
    expect(row.find(".status-badge").exists()).toBe(false);
    expect(row.find(".text").text()).toBe("Beto Ruiz");
  });

  it("tells apart two players with the same name by their status badge", () => {
    const badges = mountIt().findAll(".option").filter((o) => o.find(".text").text().startsWith("Ana Paz")).map((o) => o.find(".status-badge").text());
    expect(badges).toEqual(["ACTIVE", "INACTIVE"]);
  });

  it("never renders a position label", () => {
    const w = mountIt({ modelValue: "a", items: items.map((i) => ({ ...i, position: "GK" })) });
    expect(w.find(".pos-label").exists()).toBe(false);
    expect(w.find(".sheet-pos").exists()).toBe(false);
    expect(w.findAll(".option .lead").every((l) => l.text() === "")).toBe(true);
  });

  it("places the menu content in the sheet palette scope, since it renders outside the page", () => {
    expect(mountIt().get('[data-testid="menu"]').attributes("data-content-class")).toContain("sheet-portal");
  });

  it("centers the name and the status badge vertically in every option", () => {
    const w = mountIt({ modelValue: "a" });
    expect(w.get('[data-testid="menu"]').attributes("data-item-class")).toContain("items-center");
    expect(w.get(".option .text > div").classes()).toContain("items-center");
    expect(w.get(".option .text > div").classes()).not.toContain("py-1");
  });

  it("enables name search", () => {
    expect(mountIt().get('[data-testid="menu"]').attributes("data-search")).toBe("true");
  });

  it("shows only the selected player's name in the closed field", () => {
    const w = mountIt({ modelValue: "c" });
    expect(w.get('[data-testid="leading"]').text()).toBe("Ana Paz");
    expect(w.get('[data-testid="leading"]').find(".status-badge").exists()).toBe(false);
  });

  it("emits the chosen player id", async () => {
    const w = mountIt();
    await w.findAll(".option")[1]!.trigger("click");
    expect(w.emitted("update:modelValue")![0]).toEqual(["b"]);
  });

  it("emits an empty value when cleared", async () => {
    const w = mountIt({ modelValue: "a" });
    await w.get('[data-testid="clear"]').trigger("click");
    expect(w.emitted("update:modelValue")![0]).toEqual([""]);
  });

  it("explains there are no players when the list is empty", () => {
    const w = mountIt({ items: [] });
    expect(w.get('[data-testid="empty"]').text()).toBe("No hay jugadores disponibles");
  });

  it("shows a loading state while players load", () => {
    const w = mountIt({ items: [], loading: true });
    expect(w.get('[data-testid="menu"]').attributes("data-loading")).toBe("true");
    expect(w.get('[data-testid="empty"]').text()).toBe("Cargando jugadores…");
  });

  it("shows an error message and no options when loading failed", () => {
    const w = mountIt({ error: true });
    expect(w.findAll(".option")).toHaveLength(0);
    expect(w.get('[data-testid="empty"]').text()).toBe("No se pudieron cargar los jugadores");
  });

  it("uses the Spanish default placeholder and accepts a custom one", () => {
    expect(mountIt().get('[data-testid="menu"]').attributes("data-placeholder")).toBe("Elegí un jugador");
    expect(mountIt({ placeholder: "Invitado" }).get('[data-testid="menu"]').attributes("data-placeholder")).toBe("Invitado");
  });

  it("passes disabled and fallthrough attributes to the menu", () => {
    const w = mountIt({ disabled: true }, { id: "player-select", title: "Elegí" });
    const menu = w.get('[data-testid="menu"]');
    expect(menu.attributes("data-disabled")).toBe("true");
    expect(menu.attributes("id")).toBe("player-select");
    expect(menu.attributes("title")).toBe("Elegí");
  });
});

describe("UiPlayerSelect loading its own players", () => {
  const mountBare = (props: Record<string, unknown> = {}) =>
    mount(PlayerSelect, {
      props: props as never,
      global: { stubs: { USelectMenu: USelectMenuStub } },
    });
  const names = (w: ReturnType<typeof mountBare>) => w.findAll(".option .text").map((o) => o.text().replace(/ACTIVE|INACTIVE/g, ""));

  it("lists every player when no items are given", () => {
    expect(names(mountBare())).toEqual(["Remoto Uno", "Remoto Dos"]);
    expect(unref(useAvailable.mock.calls[0]![0])).toBe(OPTION_FILTER_ALL);
    expect(unref(useAvailable.mock.calls[0]![1])).toBe(true);
  });

  it("can be limited to one status", () => {
    mountBare({ status: PlayerStatus.ACTIVE });
    expect(unref(useAvailable.mock.calls[0]![0])).toBe(PlayerStatus.ACTIVE);
  });

  it("does not fetch when the items are provided", () => {
    mountBare({ items });
    expect(unref(useAvailable.mock.calls[0]![1])).toBe(false);
  });

  it("hides the excluded players, whether loaded or provided", () => {
    expect(names(mountBare({ excludeIds: ["r1"] }))).toEqual(["Remoto Dos"]);
    expect(names(mountBare({ items, excludeIds: ["a", "c"] }))).toEqual(["Beto Ruiz"]);
  });

  it("shows the loading state while its own request is pending", () => {
    useAvailable.mockReturnValue({ ...remote(true), availablePlayers: ref([]) });
    const w = mountBare();
    expect(w.get('[data-testid="menu"]').attributes("data-loading")).toBe("true");
    expect(w.get('[data-testid="empty"]').text()).toBe("Cargando jugadores…");
  });

  it("shows the error message when its own request fails", () => {
    useAvailable.mockReturnValue(remote(false, new Error("x")));
    const w = mountBare();
    expect(w.findAll(".option")).toHaveLength(0);
    expect(w.get('[data-testid="empty"]').text()).toBe("No se pudieron cargar los jugadores");
  });

  it("is a normal bordered input by default", () => {
    expect(mountIt().get('[data-testid="menu"]').attributes("data-base-class")).not.toContain("ring-transparent");
  });

  it("hides its border until interacted with when borderless", () => {
    const base = mountIt({ borderless: true }).get('[data-testid="menu"]').attributes("data-base-class");
    expect(base).toContain("ring-transparent");
    expect(base).toContain("hover:ring-accented");
  });
});
