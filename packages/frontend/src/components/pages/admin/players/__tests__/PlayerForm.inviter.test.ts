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
  props: ["modelValue", "items", "placeholder"],
  emits: ["update:modelValue"],
  setup(p, { emit }) {
    return () =>
      h("button", {
        "data-testid": "inviter",
        "data-value": p.modelValue ?? "",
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
});
