import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { createPinia, setActivePinia } from "pinia";

const updateGameParticipantPosition = vi.fn();
vi.mock("~/composables/useGames", () => ({
  useGames: () => ({ updateGameParticipantPosition }),
}));

// A native select stands in for the Nuxt UI menu: the cell's behavior, not the widget, is under test.
vi.mock("~/components/ui/Position/Select.vue", () => ({
  default: defineComponent({
    name: "UiPositionSelect",
    props: ["modelValue", "includeAll", "placeholder"],
    emits: ["update:modelValue"],
    setup(props, { emit }) {
      return () =>
        h(
          "select",
          {
            "data-testid": "position-select",
            value: props.modelValue ?? "",
            onChange: (e: Event) =>
              emit("update:modelValue", (e.target as HTMLSelectElement).value),
          },
          ["GK", "CB", "CF"].map((p) => h("option", { value: p }, p)),
        );
    },
  }),
}));

const toastAdd = vi.fn();
vi.mock("@nuxt/ui/composables", () => ({
  useToast: () => ({ add: toastAdd }),
}));

import ParticipantPositionCell from "../ParticipantPositionCell.vue";
import { useAdminGamesStore } from "~/stores/admin-games";

function mountCell(position: string | null = "CF") {
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(ParticipantPositionCell, {
    props: { gameId: "g1", participantId: "gp1", position },
    global: { plugins: [pinia] },
  });
  return { wrapper, store: useAdminGamesStore() };
}

describe("ParticipantPositionCell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the position of the appearance", () => {
    const { wrapper } = mountCell("CB");
    expect((wrapper.get("select").element as HTMLSelectElement).value).toBe("CB");
  });

  it("fills the whole width of its table column", () => {
    const { wrapper } = mountCell("CF");
    expect(wrapper.get("select").classes()).toContain("w-full");
  });

  it("saves the chosen position once and shows the refreshed game's value", async () => {
    const refreshed = { id: "g1", participants: [{ id: "gp1", position: "GK" }] };
    updateGameParticipantPosition.mockResolvedValue(refreshed);
    const { wrapper, store } = mountCell("CF");

    await wrapper.get("select").setValue("GK");
    await flushPromises();

    expect(updateGameParticipantPosition).toHaveBeenCalledTimes(1);
    expect(updateGameParticipantPosition).toHaveBeenCalledWith("g1", "gp1", "GK");
    expect(store.selectedGame).toEqual(refreshed);
  });

  it("shows an error notification and restores the previous position when saving fails", async () => {
    updateGameParticipantPosition.mockRejectedValue(new Error("boom"));
    const { wrapper } = mountCell("CF");

    await wrapper.get("select").setValue("GK");
    await flushPromises();

    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        description: "No se pudo guardar la posición. Intentá de nuevo.",
        color: "error",
      }),
    );
    expect((wrapper.get("select").element as HTMLSelectElement).value).toBe("CF");
  });

  it("does not call the API when the position did not change", async () => {
    const { wrapper } = mountCell("CF");
    await wrapper.get("select").setValue("CF");
    await flushPromises();
    expect(updateGameParticipantPosition).not.toHaveBeenCalled();
  });
});
