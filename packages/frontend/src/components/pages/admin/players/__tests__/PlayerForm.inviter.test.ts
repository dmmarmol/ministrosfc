import { describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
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

// UiPlayerSelect is a Nuxt auto-import: stand in with the contract the form relies on.
const UiPlayerSelectStub = defineComponent({
  name: "UiPlayerSelect",
  props: ["modelValue", "items", "excludeIds", "placeholder"],
  emits: ["update:modelValue"],
  setup(p, { emit, attrs }) {
    return () =>
      h("button", {
        "data-testid": "inviter",
        "data-value": p.modelValue ?? "",
        "data-has-items": String(p.items !== undefined),
        "data-excluded": (p.excludeIds ?? []).join(","),
        "data-clear": String(attrs.clear !== undefined && attrs.clear !== false),
        onClick: () => emit("update:modelValue", "p-42"),
      });
  },
});

const stubs = {
  UInput: true,
  UButton: true,
  USelect: true,
  UiLoadingOverlay: true,
  UiPlayerStatusBadge: true,
  UiPlayerSelect: UiPlayerSelectStub,
};

describe("PlayerForm inviter select", () => {
  it("sends no inviter by default", async () => {
    const wrapper = mount(PlayerForm, { global: { stubs } });
    await wrapper.get("form").trigger("submit");
    const data = wrapper.emitted("submit")![0]![0] as unknown as FormData;
    expect(data.get("invitedById")).toBeNull();
  });

  it("sends the player id chosen in 'Invitado por'", async () => {
    const wrapper = mount(PlayerForm, { global: { stubs } });
    await wrapper.get('[data-testid="inviter"]').trigger("click");
    await wrapper.get("form").trigger("submit");
    const data = wrapper.emitted("submit")![0]![0] as unknown as FormData;
    expect(data.get("invitedById")).toBe("p-42");
  });

  it("lets the select load the players itself instead of passing a list", () => {
    const wrapper = mount(PlayerForm, { global: { stubs } });
    expect(wrapper.get('[data-testid="inviter"]').attributes("data-has-items")).toBe("false");
  });

  it("does not hide anyone when creating a player", () => {
    const wrapper = mount(PlayerForm, { global: { stubs } });
    expect(wrapper.get('[data-testid="inviter"]').attributes("data-excluded")).toBe("");
  });

  it("hides the player being edited, who cannot invite themself", () => {
    const wrapper = mount(PlayerForm, { props: { playerId: "p-7" }, global: { stubs } });
    expect(wrapper.get('[data-testid="inviter"]').attributes("data-excluded")).toBe("p-7");
  });

  it("lets the admin clear the inviter", () => {
    const wrapper = mount(PlayerForm, { global: { stubs } });
    expect(wrapper.get('[data-testid="inviter"]').attributes("data-clear")).toBe("true");
  });
});
