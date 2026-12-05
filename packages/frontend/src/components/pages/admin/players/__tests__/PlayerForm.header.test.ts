import { describe, expect, it, vi } from "vitest";
import { defineComponent } from "vue";
import { mount } from "@vue/test-utils";

vi.mock("~/composables/useCmsCapabilities", async () => {
  const { ref } = await import("vue");
  return {
    useCmsCapabilities: () => ({
      photoUploadsEnabled: ref(false),
      loaded: ref(true),
      load: vi.fn().mockResolvedValue(undefined),
    }),
  };
});
vi.mock("~/composables/useJerseyAvailability", () => ({
  useJerseyAvailability: () => ({
    taken: { value: [] },
    loading: { value: false },
    fetch: vi.fn().mockResolvedValue(undefined),
  }),
}));
vi.mock("nuxt/app", () => ({
  useNuxtApp: () => ({ $api: vi.fn().mockResolvedValue({ data: [] }) }),
}));
vi.mock("~/components/ui/Position/Select.vue", () => ({
  default: defineComponent({ template: "<div />" }),
}));
vi.mock("~/components/ui/JerseyNumberInput.vue", () => ({
  default: defineComponent({ template: "<div />" }),
}));

import PlayerForm from "../PlayerForm.vue";

const stubs = {
  UInput: true,
  UButton: true,
  USelect: true,
  UiLoadingOverlay: true,
  UiPlayerStatusBadge: true,
  UiPlayerSelect: true,
};

const submitButtons = (w: ReturnType<typeof mount>) =>
  w.findAll("u-button-stub").filter((b) => b.attributes("type") === "submit");

describe("PlayerForm header buttons (spec 039)", () => {
  it("takes the id and hides Cancelar and the submit button with hideSubmit", () => {
    const w = mount(PlayerForm, {
      props: { formId: "player-form", hideSubmit: true },
      global: { stubs },
    });
    expect(w.get("form").attributes("id")).toBe("player-form");
    expect(submitButtons(w)).toHaveLength(0);
    expect(w.text()).not.toContain("Cancelar");
  });

  it("still renders its own submit button on the create page", () => {
    const w = mount(PlayerForm, { global: { stubs } });
    expect(w.get("form").attributes("id")).toBeUndefined();
    expect(submitButtons(w)).toHaveLength(1);
  });

  it("keeps the buttons slot (Eliminar) when the submit is hidden", () => {
    const w = mount(PlayerForm, {
      props: { hideSubmit: true },
      slots: { buttons: '<span data-testid="eliminar">Eliminar</span>' },
      global: { stubs },
    });
    expect(w.get("[data-testid=eliminar]").exists()).toBe(true);
  });
});
